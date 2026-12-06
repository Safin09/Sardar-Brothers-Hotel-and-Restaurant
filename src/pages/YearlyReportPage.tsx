import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Download,
  Printer,
  Banknote,
  Factory,
  TrendingUp,
  TrendingDown,
  Wallet,
  Award,
} from "lucide-react";
import type { YearlyReportResponse } from "@shared/types";
import { apiRequest, downloadFileFromApi } from "@/lib/api";
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  getDhakaYearMonthClient,
  getMonthLabel,
  getTodayDhakaClient,
} from "@/lib/format";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { MetricCard } from "@/components/MetricCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function YearlyReportPage() {
  const { t, language } = useTranslation();
  const { settings } = useSettings();
  const sym = settings.currencySymbol || "৳";
  const currentYM = getDhakaYearMonthClient();

  const [year, setYear] = useState<number>(currentYM.year);
  const [report, setReport] = useState<YearlyReportResponse | null>(null);
  const [, setLoading] = useState(true);

  const yearOptions = Array.from(
    { length: 7 },
    (_, i) => currentYM.year - 4 + i
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<YearlyReportResponse>(
        `/api/reports/yearly?year=${year}`
      );
      setReport(res);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setLoading(false);
    }
  }, [year, t]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    try {
      await downloadFileFromApi(
        `/api/reports/yearly/csv?year=${year}`,
        `yearly-report-${year}.csv`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    }
  };

  const totals = report?.totals;
  const netProfit = totals?.netProfit ?? 0;
  const chartData = (report?.months ?? []).map((m) => ({
    ...m,
    label: getMonthLabel(m.month, language, true),
  }));

  return (
    <div className="space-y-6">
      {/* Print Header */}
      <div className="print-only border-b pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{settings.restaurantName}</h1>
            {settings.address && (
              <p className="text-xs text-slate-600">{settings.address}</p>
            )}
            {settings.contactNumber && (
              <p className="text-xs text-slate-600">{settings.contactNumber}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-base font-semibold">
              {t("reports.yearlyTitle")} — {year}
            </p>
            <p className="text-xs text-slate-500">
              {t("reports.generatedOn")}:{" "}
              {formatDisplayDate(
                getTodayDhakaClient(),
                settings.dateFormat,
                language
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between no-print">
        <div>
          <h2 className="text-[20px] sm:text-[24px] font-bold tracking-tight">
            {t("reports.yearlyTitle")}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            {t("reports.yearlySubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={String(year)}
            onValueChange={(v) => setYear(Number(v))}
          >
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            {t("common.exportCsv")}
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            {t("common.printReport")}
          </Button>
        </div>
      </div>

      {/* Annual Summary KPIs */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title={t("reports.cards.totalRevenue")}
          value={formatCurrency(totals?.totalRevenue ?? 0, sym)}
          subtext={`${t("reports.cards.totalSoldQty")}: ${formatNumber(totals?.totalSoldQuantity ?? 0)}`}
          icon={Banknote}
          tone="blue"
        />
        <MetricCard
          title={t("reports.cards.totalProductionCost")}
          value={formatCurrency(totals?.totalProductionCost ?? 0, sym)}
          subtext={`${t("reports.cards.costOfSoldItems")}: ${formatCurrency(totals?.totalCostOfSoldItems ?? 0, sym)}`}
          icon={Factory}
          tone="amber"
        />
        <MetricCard
          title={t("reports.cards.additionalExpenses")}
          value={formatCurrency(totals?.additionalExpenses ?? 0, sym)}
          subtext={`${t("reports.cards.grossProfit")}: ${formatCurrency(totals?.grossProfit ?? 0, sym)}`}
          icon={Wallet}
          tone="rose"
        />
        <MetricCard
          title={t("reports.cards.netProfit")}
          value={`${netProfit > 0 ? "+" : ""}${formatCurrency(netProfit, sym)}`}
          statusIndicator={
            <Badge
              variant={
                netProfit < 0
                  ? "destructive"
                  : netProfit > 0
                    ? "success"
                    : "secondary"
              }
            >
              {netProfit < 0 ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5" />
              )}
              <span>
                {netProfit < 0
                  ? t("common.lossStatus")
                  : t("common.profitStatus")}
              </span>
            </Badge>
          }
          icon={Award}
          tone={netProfit < 0 ? "rose" : "emerald"}
          valueClassName={
            netProfit < 0
              ? "text-rose-600 dark:text-rose-400"
              : "text-emerald-600 dark:text-emerald-400"
          }
        />
      </div>

      {/* Interactive Charts */}
      <div className="grid gap-6 lg:grid-cols-2 no-print">
        <Card>
          <CardHeader>
            <CardTitle>{t("reports.yearlyChartsTitle")}</CardTitle>
            <CardDescription>{year}</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={52} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, sym)}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid hsl(var(--border))",
                    background: "hsl(var(--card))",
                    color: "hsl(var(--foreground))",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="revenue"
                  name={t("dashboard.charts.revenue")}
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name={t("dashboard.charts.expenses")}
                  fill="#e11d48"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="netProfit"
                  name={t("dashboard.charts.netProfit")}
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {t("dashboard.charts.grossProfit")} vs{" "}
              {t("dashboard.charts.netProfit")}
            </CardTitle>
            <CardDescription>{year}</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={52} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, sym)}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid hsl(var(--border))",
                    background: "hsl(var(--card))",
                    color: "hsl(var(--foreground))",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name={t("dashboard.charts.revenue")}
                  stroke="#0284c7"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="grossProfit"
                  name={t("dashboard.charts.grossProfit")}
                  stroke="#059669"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name={t("dashboard.charts.netProfit")}
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Month-by-Month: Mobile Cards + Desktop/Print Table */}
      <Card className="print-break-avoid">
        <CardHeader>
          <CardTitle>{t("reports.monthlyComparisonTableTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile cards */}
          <div className="grid gap-3 p-4 md:hidden">
            {(report?.months ?? []).map((m) => (
              <div key={m.month} className="rounded-xl border p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-base">
                    {getMonthLabel(m.month, language)}
                  </p>
                  <span
                    className={cn(
                      "font-bold tabular-nums",
                      m.netProfit >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {m.netProfit > 0 ? "+" : ""}
                    {formatCurrency(m.netProfit, sym)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs text-center bg-muted/35 rounded-lg p-2">
                  <div>
                    <span className="text-muted-foreground block">
                      {t("dashboard.charts.revenue")}
                    </span>
                    <strong className="tabular-nums">
                      {formatCurrency(m.revenue, sym)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">
                      {t("dashboard.charts.productionCost")}
                    </span>
                    <strong className="tabular-nums">
                      {formatCurrency(m.productionCost, sym)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">
                      {t("dashboard.charts.expenses")}
                    </span>
                    <strong className="tabular-nums text-rose-600 dark:text-rose-400">
                      {formatCurrency(m.expenses, sym)}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.monthCol")}</TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.soldQty")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dashboard.charts.revenue")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dashboard.charts.productionCost")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("reports.cards.costOfSoldItems")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dashboard.charts.grossProfit")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dashboard.charts.expenses")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dashboard.charts.netProfit")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(report?.months ?? []).map((m) => (
                  <TableRow key={m.month}>
                    <TableCell className="font-medium">
                      {getMonthLabel(m.month, language)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(m.totalSoldQuantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatCurrency(m.revenue, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(m.productionCost, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatCurrency(m.costOfSoldItems, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sky-600 dark:text-sky-400 font-medium">
                      {formatCurrency(m.grossProfit, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-rose-600 dark:text-rose-400">
                      {formatCurrency(m.expenses, sym)}
                    </TableCell>
                    <TableCell
                      className={`text-right tabular-nums font-semibold ${
                        m.netProfit >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatCurrency(m.netProfit, sym)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              {totals && (
                <TableFooter>
                  <TableRow>
                    <TableCell>{t("reports.totalRow")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(totals.totalSoldQuantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(totals.totalRevenue, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(totals.totalProductionCost, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(totals.totalCostOfSoldItems, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(totals.grossProfit, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(totals.additionalExpenses, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(totals.netProfit, sym)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
