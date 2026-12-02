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
  Receipt,
  TrendingUp,
  Wallet,
  Award,
  ShoppingBag,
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
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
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
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    }
  };

  const totals = report?.totals;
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
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between no-print">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            {t("reports.yearlyTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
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

          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            {t("common.exportCsv")}
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            {t("common.printReport")}
          </Button>
        </div>
      </div>

      {/* Annual Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title={t("reports.cards.totalRevenue")}
          value={formatCurrency(totals?.totalRevenue ?? 0, sym)}
          icon={Banknote}
          tone="blue"
        />
        <MetricCard
          title={t("reports.cards.totalProductionCost")}
          value={formatCurrency(totals?.totalProductionCost ?? 0, sym)}
          icon={Factory}
          tone="amber"
        />
        <MetricCard
          title={t("reports.cards.costOfSoldItems")}
          value={formatCurrency(totals?.totalCostOfSoldItems ?? 0, sym)}
          icon={Receipt}
          tone="amber"
        />
        <MetricCard
          title={t("reports.cards.grossProfit")}
          value={formatCurrency(totals?.grossProfit ?? 0, sym)}
          icon={TrendingUp}
          tone={(totals?.grossProfit ?? 0) >= 0 ? "emerald" : "rose"}
        />
        <MetricCard
          title={t("reports.cards.additionalExpenses")}
          value={formatCurrency(totals?.additionalExpenses ?? 0, sym)}
          icon={Wallet}
          tone="rose"
        />
        <MetricCard
          title={t("reports.cards.netProfit")}
          value={formatCurrency(totals?.netProfit ?? 0, sym)}
          icon={Award}
          tone={(totals?.netProfit ?? 0) >= 0 ? "emerald" : "rose"}
          valueClassName={
            (totals?.netProfit ?? 0) < 0 ? "text-rose-600" : undefined
          }
        />
        <MetricCard
          title={t("reports.cards.totalSoldQty")}
          value={`${formatNumber(totals?.totalSoldQuantity ?? 0)} ${t("common.units")}`}
          subtext={`${t("reports.cards.totalProducedQty")}: ${formatNumber(totals?.totalProducedQuantity ?? 0)}`}
          icon={ShoppingBag}
          tone="indigo"
        />
      </div>

      {/* Interactive Charts */}
      <div className="grid gap-6 lg:grid-cols-2 no-print">
        <Card>
          <CardHeader>
            <CardTitle>{t("reports.yearlyChartsTitle")}</CardTitle>
            <CardDescription>{year}</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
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
                  dataKey="grossProfit"
                  name={t("dashboard.charts.grossProfit")}
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="netProfit"
                  name={t("dashboard.charts.netProfit")}
                  fill="#4f46e5"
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
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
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
                <Line
                  type="monotone"
                  dataKey="expenses"
                  name={t("dashboard.charts.expenses")}
                  stroke="#e11d48"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Month-by-Month Table */}
      <Card className="print-break-avoid">
        <CardHeader>
          <CardTitle>{t("reports.monthlyComparisonTableTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("reports.monthCol")}</TableHead>
                <TableHead className="text-right">
                  {t("dailySales.soldQty")}
                </TableHead>
                <TableHead className="text-right">
                  {t("dashboard.charts.revenue")}
                </TableHead>
                <TableHead className="text-right">
                  {t("dashboard.charts.productionCost")}
                </TableHead>
                <TableHead className="text-right">
                  {t("dashboard.charts.costOfSoldItems")}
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
        </CardContent>
      </Card>
    </div>
  );
}
