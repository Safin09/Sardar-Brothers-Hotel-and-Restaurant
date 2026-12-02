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
  Package,
  ShoppingBag,
  PackageX,
  Factory,
  Banknote,
  TrendingUp,
  Wallet,
  Award,
  Receipt,
} from "lucide-react";
import type { MonthlyReportResponse } from "@shared/types";
import { apiRequest, downloadFileFromApi } from "@/lib/api";
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  formatShortAxisDate,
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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export function MonthlyReportPage() {
  const { t, language } = useTranslation();
  const { settings } = useSettings();
  const sym = settings.currencySymbol || "৳";
  const currentYM = getDhakaYearMonthClient();

  const [month, setMonth] = useState<number>(currentYM.month);
  const [year, setYear] = useState<number>(currentYM.year);
  const [report, setReport] = useState<MonthlyReportResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const yearOptions = Array.from(
    { length: 7 },
    (_, i) => currentYM.year - 4 + i
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<MonthlyReportResponse>(
        `/api/reports/monthly?year=${year}&month=${month}`
      );
      setReport(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setLoading(false);
    }
  }, [year, month, t]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    try {
      await downloadFileFromApi(
        `/api/reports/monthly/csv?year=${year}&month=${month}`,
        `monthly-report-${year}-${String(month).padStart(2, "0")}.csv`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    }
  };

  const totals = report?.totals;
  const chartData = (report?.dailySeries ?? []).map((d) => ({
    ...d,
    label: formatShortAxisDate(d.date, language),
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
              {t("reports.monthlyTitle")}
            </p>
            <p className="text-sm font-medium">
              {getMonthLabel(month, language)} {year}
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
            {t("reports.monthlyTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("reports.monthlySubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={String(month)}
            onValueChange={(v) => setMonth(Number(v))}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {getMonthLabel(m, language)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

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

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title={t("reports.cards.totalProducedQty")}
          value={`${formatNumber(totals?.totalProducedQuantity ?? 0)} ${t("common.units")}`}
          subtext={`${t("reports.cards.totalSoldQty")}: ${formatNumber(totals?.totalSoldQuantity ?? 0)} · ${t("reports.cards.totalUnsoldQty")}: ${formatNumber(totals?.totalUnsoldQuantity ?? 0)}`}
          icon={Package}
          tone="blue"
        />
        <MetricCard
          title={t("reports.cards.totalSoldQty")}
          value={`${formatNumber(totals?.totalSoldQuantity ?? 0)} ${t("common.units")}`}
          subtext={`${t("reports.cards.totalDiscardedQty")}: ${formatNumber(totals?.totalDiscardedQuantity ?? 0)}`}
          icon={ShoppingBag}
          tone="indigo"
        />
        <MetricCard
          title={t("reports.cards.totalUnsoldQty")}
          value={`${formatNumber(totals?.totalUnsoldQuantity ?? 0)} ${t("common.units")}`}
          subtext={`${t("dailySales.summary.unsoldInventoryValue")}: ${formatCurrency(totals?.totalRemainingUnsoldValue ?? 0, sym)}`}
          icon={PackageX}
          tone="slate"
        />
        <MetricCard
          title={t("reports.cards.totalProductionCost")}
          value={formatCurrency(totals?.totalProductionCost ?? 0, sym)}
          subtext={`${t("reports.cards.costOfSoldItems")}: ${formatCurrency(totals?.totalCostOfSoldItems ?? 0, sym)}`}
          icon={Factory}
          tone="amber"
        />
        <MetricCard
          title={t("reports.cards.totalRevenue")}
          value={formatCurrency(totals?.totalRevenue ?? 0, sym)}
          subtext={`${t("reports.cards.grossProfit")}: ${formatCurrency(totals?.grossProfit ?? 0, sym)}`}
          icon={Banknote}
          tone="emerald"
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
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2 no-print">
        <Card>
          <CardHeader>
            <CardTitle>{t("reports.dailyChartTitle")}</CardTitle>
            <CardDescription>
              {getMonthLabel(month, language)} {year}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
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
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="expenses"
                  name={t("dashboard.charts.expenses")}
                  stroke="#e11d48"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name={t("dashboard.charts.netProfit")}
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("reports.itemBreakdownTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.revenue")} vs{" "}
              {t("dashboard.charts.productionCost")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {(report?.itemBreakdown.length ?? 0) === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                {t("reports.noSalesInPeriod")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report?.itemBreakdown ?? []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="itemName" tick={{ fontSize: 11 }} />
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
                    dataKey="totalRevenue"
                    name={t("dashboard.charts.revenue")}
                    fill="#0284c7"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="totalProductionCost"
                    name={t("dashboard.charts.productionCost")}
                    fill="#d97706"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="grossProfit"
                    name={t("dashboard.charts.grossProfit")}
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Item-wise Breakdown Table */}
      <Card className="print-break-avoid">
        <CardHeader>
          <CardTitle>{t("reports.itemBreakdownTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!loading && (report?.itemBreakdown.length ?? 0) === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {t("reports.noSalesInPeriod")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dailySales.foodItem")}</TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.producedQty")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.soldQty")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.unsoldQty")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.totalSalesRevenue")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.totalProductionCost")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.costOfSoldItems")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.grossProfit")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(report?.itemBreakdown ?? []).map((row) => (
                  <TableRow key={row.key}>
                    <TableCell>
                      <div className="font-semibold">{row.itemName}</div>
                      <div className="text-xs text-muted-foreground">
                        {row.category}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(row.totalProduced)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatNumber(row.totalSold)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatNumber(row.totalUnsold)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatCurrency(row.totalRevenue, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(row.totalProductionCost, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatCurrency(row.totalCostOfSoldItems, sym)}
                    </TableCell>
                    <TableCell
                      className={`text-right tabular-nums font-semibold ${
                        row.grossProfit >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatCurrency(row.grossProfit, sym)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              {totals && (
                <TableFooter>
                  <TableRow>
                    <TableCell>{t("common.all")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(totals.totalProducedQuantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(totals.totalSoldQuantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(totals.totalUnsoldQuantity)}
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
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Expense Breakdown */}
      <Card className="print-break-avoid">
        <CardHeader>
          <CardTitle>{t("reports.expenseBreakdownTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {(report?.expenseBreakdown.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("reports.noExpensesInPeriod")}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {report?.expenseBreakdown.map((item) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">
                      {t(`expenses.categories.${item.category}`)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      ({item.count})
                    </span>
                  </div>
                  <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    {formatCurrency(item.amount, sym)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
