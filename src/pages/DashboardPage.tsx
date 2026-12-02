import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  ShoppingBag,
  Banknote,
  Factory,
  TrendingUp,
  PackageCheck,
  CalendarDays,
  BarChart2,
  Award,
  Info,
  Wallet,
} from "lucide-react";
import type { DashboardPreset, DashboardSummaryResponse } from "@shared/types";
import { apiRequest } from "@/lib/api";
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  formatShortAxisDate,
  getMonthLabel,
  getTodayDhakaClient,
} from "@/lib/format";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { MetricCard } from "@/components/MetricCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const PRESETS: DashboardPreset[] = [
  "today",
  "yesterday",
  "last_7_days",
  "this_month",
  "last_month",
  "this_year",
  "custom",
];

export function DashboardPage() {
  const { t, language } = useTranslation();
  const { settings } = useSettings();
  const sym = settings.currencySymbol || "৳";

  const [preset, setPreset] = useState<DashboardPreset>("today");
  const [customFrom, setCustomFrom] = useState<string>(getTodayDhakaClient);
  const [customTo, setCustomTo] = useState<string>(getTodayDhakaClient);
  const [appliedCustom, setAppliedCustom] = useState<{
    from: string;
    to: string;
  }>(() => {
    const today = getTodayDhakaClient();
    return { from: today, to: today };
  });

  const [data, setData] = useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom") {
        params.set("from", appliedCustom.from);
        params.set("to", appliedCustom.to);
      }
      const res = await apiRequest<DashboardSummaryResponse>(
        `/api/dashboard?${params.toString()}`
      );
      setData(res);
    } catch (err) {
      const today = getTodayDhakaClient();
      setData({
        preset,
        range: {
          from: today,
          to: today,
          today,
          month: new Date().getMonth() + 1,
          year: new Date().getFullYear(),
        },
        periodTotals: {
          totalProducedQuantity: 0,
          totalSoldQuantity: 0,
          totalUnsoldQuantity: 0,
          totalDiscardedQuantity: 0,
          totalRemainingUnsoldQuantity: 0,
          totalProductionCost: 0,
          totalRevenue: 0,
          totalCostOfSoldItems: 0,
          grossProfit: 0,
          additionalExpenses: 0,
          netProfit: 0,
          totalWastageCost: 0,
          totalRemainingUnsoldValue: 0,
          totalUnsoldInventoryValue: 0,
          entryCount: 0,
          expenseCount: 0,
        },
        todayTotals: {
          totalProducedQuantity: 0,
          totalSoldQuantity: 0,
          totalUnsoldQuantity: 0,
          totalDiscardedQuantity: 0,
          totalRemainingUnsoldQuantity: 0,
          totalProductionCost: 0,
          totalRevenue: 0,
          totalCostOfSoldItems: 0,
          grossProfit: 0,
          additionalExpenses: 0,
          netProfit: 0,
          totalWastageCost: 0,
          totalRemainingUnsoldValue: 0,
          totalUnsoldInventoryValue: 0,
          entryCount: 0,
          expenseCount: 0,
        },
        monthlyTotals: {
          totalProducedQuantity: 0,
          totalSoldQuantity: 0,
          totalUnsoldQuantity: 0,
          totalDiscardedQuantity: 0,
          totalRemainingUnsoldQuantity: 0,
          totalProductionCost: 0,
          totalRevenue: 0,
          totalCostOfSoldItems: 0,
          grossProfit: 0,
          additionalExpenses: 0,
          netProfit: 0,
          totalWastageCost: 0,
          totalRemainingUnsoldValue: 0,
          totalUnsoldInventoryValue: 0,
          entryCount: 0,
          expenseCount: 0,
        },
        yearlyTotals: {
          totalProducedQuantity: 0,
          totalSoldQuantity: 0,
          totalUnsoldQuantity: 0,
          totalDiscardedQuantity: 0,
          totalRemainingUnsoldQuantity: 0,
          totalProductionCost: 0,
          totalRevenue: 0,
          totalCostOfSoldItems: 0,
          grossProfit: 0,
          additionalExpenses: 0,
          netProfit: 0,
          totalWastageCost: 0,
          totalRemainingUnsoldValue: 0,
          totalUnsoldInventoryValue: 0,
          entryCount: 0,
          expenseCount: 0,
        },
        dailyTrend: [],
        monthlyComparison: [],
        bestSellingItems: [],
      });
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setLoading(false);
    }
  }, [preset, appliedCustom, t]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const isTodayPreset = preset === "today";
  const period = data?.periodTotals;
  const monthly = data?.monthlyTotals;
  const yearly = data?.yearlyTotals;

  const dailyChartData = (data?.dailyTrend ?? []).map((row) => ({
    ...row,
    label: formatShortAxisDate(row.date, language),
  }));

  const monthlyChartData = (data?.monthlyComparison ?? []).map((row) => ({
    ...row,
    label: getMonthLabel(row.month, language, true),
  }));

  const bestSellingChartData = (data?.bestSellingItems ?? []).map((item) => ({
    ...item,
    shortName:
      item.itemName.length > 16
        ? `${item.itemName.slice(0, 15)}…`
        : item.itemName,
  }));

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {t("dashboard.title")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("dashboard.subtitle")}
            </p>
          </div>
          {data && (
            <div className="inline-flex items-center gap-2 self-start rounded-lg bg-muted/70 px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5 text-primary" />
              <span>
                {data.range.from === data.range.to
                  ? formatDisplayDate(data.range.from, settings.dateFormat, language)
                  : `${formatDisplayDate(data.range.from, settings.dateFormat, language)} – ${formatDisplayDate(data.range.to, settings.dateFormat, language)}`}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={preset === p ? "default" : "outline"}
              onClick={() => setPreset(p)}
              className="text-xs"
            >
              {t(`dashboard.presets.${p}`)}
            </Button>
          ))}
        </div>

        {preset === "custom" && (
          <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <div className="space-y-1">
              <Label className="text-xs">{t("dashboard.from")}</Label>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("dashboard.to")}</Label>
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-40"
              />
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setAppliedCustom({ from: customFrom, to: customTo })
              }
            >
              {t("dashboard.applyRange")}
            </Button>
          </div>
        )}
      </div>

      {/* Primary KPI Grid */}
      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard
              title={
                isTodayPreset
                  ? t("dashboard.metrics.todayTotalSales")
                  : t("dashboard.metrics.periodTotalSales")
              }
              value={`${formatNumber(period?.totalSoldQuantity ?? 0)} ${t("common.units")}`}
              subtext={t("dashboard.metrics.entriesSubtext", {
                count: period?.entryCount ?? 0,
              })}
              icon={ShoppingBag}
              tone="blue"
            />
            <MetricCard
              title={
                isTodayPreset
                  ? t("dashboard.metrics.todayTotalRevenue")
                  : t("dashboard.metrics.periodTotalRevenue")
              }
              value={formatCurrency(period?.totalRevenue ?? 0, sym)}
              subtext={`${t("dashboard.metrics.costOfSoldItems")}: ${formatCurrency(period?.totalCostOfSoldItems ?? 0, sym)}`}
              icon={Banknote}
              tone="emerald"
            />
            <MetricCard
              title={
                isTodayPreset
                  ? t("dashboard.metrics.todayProductionCost")
                  : t("dashboard.metrics.periodProductionCost")
              }
              value={formatCurrency(period?.totalProductionCost ?? 0, sym)}
              subtext={t("dashboard.metrics.producedSubtext", {
                produced: formatNumber(period?.totalProducedQuantity ?? 0),
                unsold: formatNumber(period?.totalUnsoldQuantity ?? 0),
              })}
              icon={Factory}
              tone="amber"
            />
            <MetricCard
              title={
                isTodayPreset
                  ? t("dashboard.metrics.todayGrossProfit")
                  : t("dashboard.metrics.periodGrossProfit")
              }
              value={formatCurrency(period?.grossProfit ?? 0, sym)}
              subtext={`${t("dashboard.metrics.periodNetProfit")}: ${formatCurrency(period?.netProfit ?? 0, sym)}`}
              icon={TrendingUp}
              tone={(period?.grossProfit ?? 0) >= 0 ? "emerald" : "rose"}
              valueClassName={
                (period?.grossProfit ?? 0) < 0 ? "text-rose-600" : undefined
              }
            />
            <MetricCard
              title={t("dashboard.metrics.totalItemsSold")}
              value={formatNumber(period?.totalSoldQuantity ?? 0)}
              subtext={t("dashboard.metrics.expensesSubtext", {
                amount: formatCurrency(period?.additionalExpenses ?? 0, sym),
              })}
              icon={PackageCheck}
              tone="indigo"
            />
          </div>

          {/* Monthly & Yearly KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard
              title={`${t("dashboard.metrics.monthlyRevenue")} (${data ? getMonthLabel(data.range.month, language, true) : ""})`}
              value={formatCurrency(monthly?.totalRevenue ?? 0, sym)}
              subtext={`${formatNumber(monthly?.totalSoldQuantity ?? 0)} ${t("common.units")}`}
              icon={BarChart2}
              tone="blue"
            />
            <MetricCard
              title={`${t("dashboard.metrics.monthlyProductionCost")} (${data ? getMonthLabel(data.range.month, language, true) : ""})`}
              value={formatCurrency(monthly?.totalProductionCost ?? 0, sym)}
              subtext={`${t("dashboard.metrics.costOfSoldItems")}: ${formatCurrency(monthly?.totalCostOfSoldItems ?? 0, sym)}`}
              icon={Factory}
              tone="amber"
            />
            <MetricCard
              title={`${t("dashboard.metrics.monthlyProfit")} (${data ? getMonthLabel(data.range.month, language, true) : ""})`}
              value={formatCurrency(monthly?.netProfit ?? 0, sym)}
              subtext={t("dashboard.metrics.grossSubtext", {
                amount: formatCurrency(monthly?.grossProfit ?? 0, sym),
              })}
              icon={Wallet}
              tone={(monthly?.netProfit ?? 0) >= 0 ? "emerald" : "rose"}
              valueClassName={
                (monthly?.netProfit ?? 0) < 0 ? "text-rose-600" : undefined
              }
            />
            <MetricCard
              title={`${t("dashboard.metrics.yearlyRevenue")} (${data?.range.year ?? ""})`}
              value={formatCurrency(yearly?.totalRevenue ?? 0, sym)}
              subtext={`${formatNumber(yearly?.totalSoldQuantity ?? 0)} ${t("common.units")}`}
              icon={TrendingUp}
              tone="indigo"
            />
            <MetricCard
              title={`${t("dashboard.metrics.yearlyProfit")} (${data?.range.year ?? ""})`}
              value={formatCurrency(yearly?.netProfit ?? 0, sym)}
              subtext={t("dashboard.metrics.grossSubtext", {
                amount: formatCurrency(yearly?.grossProfit ?? 0, sym),
              })}
              icon={Award}
              tone={(yearly?.netProfit ?? 0) >= 0 ? "emerald" : "rose"}
              valueClassName={
                (yearly?.netProfit ?? 0) < 0 ? "text-rose-600" : undefined
              }
            />
          </div>
        </>
      )}

      {/* Daily Trend Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.charts.dailyRevenueTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.dailyRevenueSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyChartData}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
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
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={t("dashboard.charts.revenue")}
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#revFill)"
                />
                <Area
                  type="monotone"
                  dataKey="productionCost"
                  name={t("dashboard.charts.productionCost")}
                  stroke="#d97706"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.charts.dailyProfitTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.dailyProfitSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyChartData}>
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
                  dataKey="grossProfit"
                  name={t("dashboard.charts.grossProfit")}
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name={t("dashboard.charts.netProfit")}
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="expenses"
                  name={t("dashboard.charts.expenses")}
                  stroke="#e11d48"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Comparisons & Best Selling Items */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{t("dashboard.charts.monthlyComparisonTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.monthlyComparisonSubtitle", {
                year: data?.range.year ?? "",
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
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
                  dataKey="productionCost"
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

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{t("dashboard.charts.bestSellingTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.bestSellingSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {bestSellingChartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                {t("dashboard.noItemsInRange")}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={bestSellingChartData}
                      layout="vertical"
                      margin={{ left: 10, right: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={110}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(value: number) =>
                          `${formatNumber(value)} ${t("common.units")}`
                        }
                        contentStyle={{
                          borderRadius: "0.75rem",
                          border: "1px solid hsl(var(--border))",
                          background: "hsl(var(--card))",
                          color: "hsl(var(--foreground))",
                        }}
                      />
                      <Bar
                        dataKey="totalSold"
                        name={t("dashboard.charts.unitsSold")}
                        fill="#059669"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y rounded-lg border">
                  {bestSellingChartData.slice(0, 5).map((item, idx) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                            idx === 0
                              ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate font-medium">
                          {item.itemName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span className="text-muted-foreground">
                          {formatNumber(item.totalSold)} {t("common.units")}
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(item.totalRevenue, sym)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Accounting Logic Callout */}
      <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-4 text-xs sm:text-sm">
        <Info className="h-5 w-5 shrink-0 text-primary mt-0.5" />
        <div>
          <p className="font-semibold">{t("dashboard.accountingNoteTitle")}</p>
          <p className="text-muted-foreground mt-0.5">
            {t("dashboard.accountingNoteBody")}
          </p>
        </div>
      </div>
    </div>
  );
}
