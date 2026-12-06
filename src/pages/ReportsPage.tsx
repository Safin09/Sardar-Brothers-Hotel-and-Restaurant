import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Download,
  Printer,
  Banknote,
  Factory,
  Receipt,
  TrendingUp,
  TrendingDown,
  Wallet,
  Award,
  Package,
  ShoppingBag,
  CalendarDays,
} from "lucide-react";
import type { DashboardPreset, PeriodReportResponse } from "@shared/types";
import { apiRequest, downloadFileFromApi } from "@/lib/api";
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  formatShortAxisDate,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MonthlyReportPage } from "@/pages/MonthlyReportPage";
import { YearlyReportPage } from "@/pages/YearlyReportPage";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const PERIOD_PRESETS: DashboardPreset[] = [
  "today",
  "yesterday",
  "this_week",
  "this_month",
  "last_month",
  "this_year",
  "custom",
];

export function ReportsPage() {
  const { t, language } = useTranslation();
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = settings.currencySymbol || "৳";

  const initialTab =
    searchParams.get("tab") === "monthly"
      ? "monthly"
      : searchParams.get("tab") === "yearly"
        ? "yearly"
        : "period";

  const [activeTab, setActiveTab] = useState(initialTab);

  const initialPreset = (searchParams.get("preset") as DashboardPreset) || "today";
  const [preset, setPreset] = useState<DashboardPreset>(
    PERIOD_PRESETS.includes(initialPreset) ? initialPreset : "today"
  );
  const [customFrom, setCustomFrom] = useState(
    searchParams.get("from") || getTodayDhakaClient()
  );
  const [customTo, setCustomTo] = useState(
    searchParams.get("to") || getTodayDhakaClient()
  );
  const [appliedCustom, setAppliedCustom] = useState({
    from: searchParams.get("from") || getTodayDhakaClient(),
    to: searchParams.get("to") || getTodayDhakaClient(),
  });

  const [report, setReport] = useState<PeriodReportResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadPeriodReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom") {
        params.set("from", appliedCustom.from);
        params.set("to", appliedCustom.to);
      }
      const res = await apiRequest<PeriodReportResponse>(
        `/api/reports/period?${params.toString()}`
      );
      setReport(res);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setLoading(false);
    }
  }, [preset, appliedCustom, t]);

  useEffect(() => {
    if (activeTab === "period") {
      void loadPeriodReport();
    }
  }, [activeTab, loadPeriodReport]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setSearchParams({ tab: val }, { replace: true });
  };

  const handleExportPeriodCsv = async () => {
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom") {
        params.set("from", appliedCustom.from);
        params.set("to", appliedCustom.to);
      }
      await downloadFileFromApi(
        `/api/reports/period/csv?${params.toString()}`,
        "period-report.csv"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    }
  };

  const totals = report?.totals;
  const netProfit = totals?.netProfit ?? 0;
  const chartData = (report?.dailySeries ?? []).map((d) => ({
    ...d,
    label: formatShortAxisDate(d.date, language),
  }));

  return (
    <div className="space-y-5">
      <div className="no-print">
        <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
          {t("reports.hubTitle")}
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground">
          {t("reports.hubSubtitle")}
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="grid w-full grid-cols-3 h-auto p-1 rounded-xl no-print">
          <TabsTrigger
            value="period"
            className="min-h-[44px] text-xs sm:text-sm rounded-lg px-2"
          >
            {t("reports.tabs.period")}
          </TabsTrigger>
          <TabsTrigger
            value="monthly"
            className="min-h-[44px] text-xs sm:text-sm rounded-lg px-2"
          >
            {t("reports.tabs.monthly")}
          </TabsTrigger>
          <TabsTrigger
            value="yearly"
            className="min-h-[44px] text-xs sm:text-sm rounded-lg px-2"
          >
            {t("reports.tabs.yearly")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="period" className="space-y-6 mt-4">
          {/* Print Header */}
          <div className="print-only border-b pb-4 mb-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold">{settings.restaurantName}</h1>
                {settings.address && (
                  <p className="text-xs text-slate-600">{settings.address}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-base font-semibold">
                  {t("reports.tabs.period")}
                </p>
                {report && (
                  <p className="text-xs text-slate-600">
                    {formatDisplayDate(
                      report.from,
                      settings.dateFormat,
                      language
                    )}{" "}
                    –{" "}
                    {formatDisplayDate(
                      report.to,
                      settings.dateFormat,
                      language
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Filter & Actions */}
          <Card className="no-print">
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {report && (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-1.5 text-xs sm:text-sm font-medium text-muted-foreground">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    <span>
                      {report.from === report.to
                        ? formatDisplayDate(
                            report.from,
                            settings.dateFormat,
                            language
                          )
                        : `${formatDisplayDate(
                            report.from,
                            settings.dateFormat,
                            language
                          )} – ${formatDisplayDate(
                            report.to,
                            settings.dateFormat,
                            language
                          )}`}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" onClick={handleExportPeriodCsv}>
                    <Download className="h-4 w-4" />
                    {t("common.exportCsv")}
                  </Button>
                  <Button onClick={() => window.print()}>
                    <Printer className="h-4 w-4" />
                    {t("common.printReport")}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {PERIOD_PRESETS.map((p) => (
                  <Button
                    key={p}
                    type="button"
                    size="sm"
                    variant={preset === p ? "default" : "outline"}
                    onClick={() => setPreset(p)}
                  >
                    {t(`dashboard.presets.${p}`)}
                  </Button>
                ))}
              </div>

              {preset === "custom" && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-3">
                  <div className="space-y-1">
                    <Label>{t("dashboard.from")}</Label>
                    <Input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="w-44"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("dashboard.to")}</Label>
                    <Input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="w-44"
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={() =>
                      setAppliedCustom({ from: customFrom, to: customTo })
                    }
                  >
                    {t("dashboard.applyRange")}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Simple Summary Cards */}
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

          {/* Quantities Quick Strip */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            <Card>
              <CardContent className="p-3.5 flex items-center gap-3">
                <Package className="h-5 w-5 text-sky-600 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t("reports.cards.totalProducedQty")}
                  </p>
                  <p className="text-lg font-bold tabular-nums">
                    {formatNumber(totals?.totalProducedQuantity ?? 0)}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5 flex items-center gap-3">
                <ShoppingBag className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t("reports.cards.totalSoldQty")}
                  </p>
                  <p className="text-lg font-bold tabular-nums">
                    {formatNumber(totals?.totalSoldQuantity ?? 0)}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5 flex items-center gap-3">
                <Receipt className="h-5 w-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t("reports.cards.totalUnsoldQty")}
                  </p>
                  <p className="text-lg font-bold tabular-nums">
                    {formatNumber(totals?.totalUnsoldQuantity ?? 0)}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5 flex items-center gap-3">
                <TrendingUp className="h-5 w-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t("reports.cards.grossProfit")}
                  </p>
                  <p className="text-lg font-bold tabular-nums">
                    {formatCurrency(totals?.grossProfit ?? 0, sym)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Chart if multi-day */}
          {chartData.length > 1 && (
            <Card className="no-print">
              <CardHeader>
                <CardTitle>{t("reports.dailyChartTitle")}</CardTitle>
                <CardDescription>
                  {t("reports.cards.totalRevenue")} vs{" "}
                  {t("reports.cards.netProfit")}
                </CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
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
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name={t("reports.cards.totalRevenue")}
                      stroke="#0284c7"
                      fill="#0284c7"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="netProfit"
                      name={t("reports.cards.netProfit")}
                      stroke="#059669"
                      fill="#059669"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Item Breakdown: Mobile Cards + Desktop Table */}
          <Card className="print-break-avoid">
            <CardHeader>
              <CardTitle>{t("reports.itemBreakdownTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              {!loading && (report?.itemBreakdown.length ?? 0) === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {t("reports.noSalesInPeriod")}
                </p>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="grid gap-3 p-4 md:hidden">
                    {(report?.itemBreakdown ?? []).map((row) => (
                      <div
                        key={row.key}
                        className="rounded-xl border p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-base">
                              {row.itemName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {row.category}
                            </p>
                          </div>
                          <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(row.grossProfit, sym)}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs text-center bg-muted/35 rounded-lg p-2">
                          <div>
                            <span className="text-muted-foreground block">
                              {t("dailySales.summary.producedQty")} /{" "}
                              {t("dailySales.summary.soldQty")}
                            </span>
                            <strong className="tabular-nums">
                              {row.totalProduced} / {row.totalSold}
                            </strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">
                              {t("dailySales.summary.totalProductionCost")}
                            </span>
                            <strong className="tabular-nums">
                              {formatCurrency(row.totalProductionCost, sym)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">
                              {t("reports.cards.totalRevenue")}
                            </span>
                            <strong className="tabular-nums">
                              {formatCurrency(row.totalRevenue, sym)}
                            </strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop & Print Table */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("dailySales.foodItem")}</TableHead>
                          <TableHead className="text-right">
                            {t("dailySales.summary.producedQty")}
                          </TableHead>
                          <TableHead className="text-right">
                            {t("dailySales.summary.soldQty")}
                          </TableHead>
                          <TableHead className="text-right">
                            {t("dailySales.remainingQty")}
                          </TableHead>
                          <TableHead className="text-right">
                            {t("reports.cards.totalRevenue")}
                          </TableHead>
                          <TableHead className="text-right">
                            {t("reports.cards.totalProductionCost")}
                          </TableHead>
                          <TableHead className="text-right">
                            {t("reports.cards.grossProfit")}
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
                            <TableCell
                              className={cn(
                                "text-right tabular-nums font-semibold",
                                row.grossProfit >= 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              )}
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
                              {formatCurrency(totals.grossProfit, sym)}
                            </TableCell>
                          </TableRow>
                        </TableFooter>
                      )}
                    </Table>
                  </div>
                </>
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
                      className="flex items-center justify-between rounded-xl border p-3.5"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">
                          {t(`expenses.categories.${item.category}`)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          ({item.count})
                        </span>
                      </div>
                      <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">
                        {formatCurrency(item.amount, sym)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly" className="mt-4">
          <MonthlyReportPage />
        </TabsContent>

        <TabsContent value="yearly" className="mt-4">
          <YearlyReportPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
