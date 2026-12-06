import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
  ShoppingBag,
  Banknote,
  TrendingUp,
  TrendingDown,
  Wallet,
  CalendarDays,
  Plus,
  Factory,
  FileBarChart2,
  Package,
  PackageCheck,
  PackageX,
  Trash2,
  Minus,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  type DashboardPreset,
  type DashboardSummaryResponse,
  type ExpenseCategory,
} from "@shared/types";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";

const PRESETS: DashboardPreset[] = [
  "today",
  "yesterday",
  "this_week",
  "this_month",
  "last_month",
  "this_year",
  "custom",
];

const quickExpenseSchema = z.object({
  title: z.string().trim().min(1, "expenses.validation.titleRequired").max(140),
  category: z.enum(EXPENSE_CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
  amount: z.coerce
    .number()
    .positive("expenses.validation.amountPositive")
    .max(100000000),
  date: z.string().min(1, "expenses.validation.dateRequired"),
  notes: z.string().max(500).optional(),
});

type QuickExpenseValues = z.infer<typeof quickExpenseSchema>;

export function DashboardPage() {
  const { t, language } = useTranslation();
  const { settings, refreshSettings } = useSettings();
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

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [savingExpense, setSavingExpense] = useState(false);

  const expenseForm = useForm<QuickExpenseValues>({
    resolver: zodResolver(quickExpenseSchema),
    defaultValues: {
      title: "",
      category: "OTHER_EXPENSES",
      amount: 0,
      date: getTodayDhakaClient(),
      notes: "",
    },
  });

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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setLoading(false);
    }
  }, [preset, appliedCustom, t]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const openQuickExpense = () => {
    expenseForm.reset({
      title: "",
      category: "OTHER_EXPENSES",
      amount: 0,
      date: getTodayDhakaClient(),
      notes: "",
    });
    setExpenseModalOpen(true);
  };

  const onSubmitQuickExpense = async (values: QuickExpenseValues) => {
    setSavingExpense(true);
    try {
      await apiRequest("/api/expenses", {
        method: "POST",
        body: JSON.stringify(values),
      });
      toast.success(t("expenses.savedSuccess"));
      setExpenseModalOpen(false);
      await loadDashboard();
      await refreshSettings();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setSavingExpense(false);
    }
  };

  const isToday = preset === "today";
  const period = data?.periodTotals;
  const netProfit = period?.netProfit ?? 0;
  const isProfitPositive = netProfit > 0;
  const isProfitNegative = netProfit < 0;

  const dailyChartData = (data?.dailyTrend ?? []).map((row) => ({
    ...row,
    label: formatShortAxisDate(row.date, language),
  }));

  const monthlyChartData = (data?.monthlyComparison ?? []).map((row) => ({
    ...row,
    label: getMonthLabel(row.month, language, true),
  }));

  const reportHref =
    preset === "custom"
      ? `/reports?preset=custom&from=${appliedCustom.from}&to=${appliedCustom.to}`
      : `/reports?preset=${preset}`;

  return (
    <div className="space-y-6">
      {/* Friendly Header & Period Filter */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
              {t("dashboard.title")}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              {t("dashboard.subtitle")}
            </p>
          </div>
          {data && (
            <div className="inline-flex items-center gap-2 self-start rounded-xl bg-muted/70 px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground">
              <CalendarDays className="h-4 w-4 text-primary shrink-0" />
              <span>
                {data.range.from === data.range.to
                  ? formatDisplayDate(
                      data.range.from,
                      settings.dateFormat,
                      language
                    )
                  : `${formatDisplayDate(
                      data.range.from,
                      settings.dateFormat,
                      language
                    )} – ${formatDisplayDate(
                      data.range.to,
                      settings.dateFormat,
                      language
                    )}`}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={preset === p ? "default" : "outline"}
              onClick={() => setPreset(p)}
              className="rounded-xl"
            >
              {t(`dashboard.presets.${p}`)}
            </Button>
          ))}
        </div>

        {preset === "custom" && (
          <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <div className="space-y-1">
              <Label className="text-sm">{t("dashboard.from")}</Label>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-sm">{t("dashboard.to")}</Label>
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
      </div>

      {/* Top 4 Distinct KPI Cards */}
      {loading && !data ? (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title={
              isToday
                ? t("dashboard.metrics.todaySales")
                : t("dashboard.metrics.periodSales")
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
              isToday
                ? t("dashboard.metrics.todayRevenue")
                : t("dashboard.metrics.periodRevenue")
            }
            value={formatCurrency(period?.totalRevenue ?? 0, sym)}
            subtext={t("dashboard.metrics.soldCostSubtext", {
              amount: formatCurrency(period?.totalCostOfSoldItems ?? 0, sym),
            })}
            icon={Banknote}
            tone="indigo"
          />

          <MetricCard
            title={
              isToday
                ? t("dashboard.metrics.todayProfit")
                : t("dashboard.metrics.periodProfit")
            }
            value={`${netProfit > 0 ? "+" : ""}${formatCurrency(netProfit, sym)}`}
            statusIndicator={
              <div className="flex items-center gap-1.5">
                <Badge
                  variant={
                    isProfitNegative
                      ? "destructive"
                      : isProfitPositive
                        ? "success"
                        : "secondary"
                  }
                >
                  {isProfitNegative ? (
                    <TrendingDown className="h-3.5 w-3.5" />
                  ) : isProfitPositive ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <Minus className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isProfitNegative
                      ? t("common.lossStatus")
                      : isProfitPositive
                        ? t("common.profitStatus")
                        : t("common.breakEvenStatus")}
                  </span>
                </Badge>
              </div>
            }
            subtext={t("dashboard.metrics.grossProfitLabel", {
              amount: formatCurrency(period?.grossProfit ?? 0, sym),
            })}
            icon={isProfitNegative ? TrendingDown : TrendingUp}
            tone={isProfitNegative ? "rose" : "emerald"}
            valueClassName={
              isProfitNegative
                ? "text-rose-600 dark:text-rose-400"
                : isProfitPositive
                  ? "text-emerald-600 dark:text-emerald-400"
                  : undefined
            }
          />

          <MetricCard
            title={
              isToday
                ? t("dashboard.metrics.todayExpenses")
                : t("dashboard.metrics.periodExpenses")
            }
            value={formatCurrency(period?.additionalExpenses ?? 0, sym)}
            subtext={t("dashboard.metrics.productionCostSubtext", {
              amount: formatCurrency(period?.totalProductionCost ?? 0, sym),
            })}
            icon={Wallet}
            tone="amber"
          />
        </div>
      )}

      {/* Prominent Quick Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg sm:text-xl">
            {t("dashboard.quickActionsTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <Button
              asChild
              size="lg"
              className="w-full justify-start h-14 text-base font-semibold shadow-sm"
            >
              <Link to="/daily-sales?mode=sales">
                <ShoppingBag className="h-5 w-5" />
                <span className="truncate">
                  {t("dashboard.quickActions.addSales")}
                </span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full justify-start h-14 text-base font-semibold border-2"
            >
              <Link to="/daily-sales?mode=production">
                <Factory className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                <span className="truncate">
                  {t("dashboard.quickActions.addProduction")}
                </span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={openQuickExpense}
              className="w-full justify-start h-14 text-base font-semibold border-2"
            >
              <Plus className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              <span className="truncate">
                {t("dashboard.quickActions.addExpense")}
              </span>
            </Button>

            <Button
              asChild
              variant="secondary"
              size="lg"
              className="w-full justify-start h-14 text-base font-semibold"
            >
              <Link to={reportHref}>
                <FileBarChart2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                <span className="truncate">
                  {t("dashboard.quickActions.viewReport")}
                </span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Today's / Selected Period Business Summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg sm:text-xl">
              {isToday
                ? t("dashboard.summaryTitle")
                : t("dashboard.periodSummaryTitle")}
            </CardTitle>
            {period && period.entryCount > 0 && (
              <Badge
                variant={
                  isProfitNegative
                    ? "destructive"
                    : isProfitPositive
                      ? "success"
                      : "secondary"
                }
                className="text-sm px-3 py-1"
              >
                {isProfitNegative ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
                <span>
                  {t("dashboard.summaryLabels.netProfit")}:{" "}
                  {netProfit > 0 ? "+" : ""}
                  {formatCurrency(netProfit, sym)}
                </span>
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {period && period.entryCount === 0 && period.expenseCount === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title={t("dashboard.noSalesTodayTitle")}
              description={t("dashboard.noSalesTodayDesc")}
              action={
                <Button asChild size="lg">
                  <Link to="/daily-sales">
                    <Plus className="h-5 w-5" />
                    {t("dashboard.addTodaySalesBtn")}
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Item Quantities Summary */}
              <div className="rounded-xl border bg-muted/25 divide-y">
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="flex items-center gap-2.5 text-muted-foreground">
                    <Package className="h-4 w-4 text-sky-600" />
                    {t("dashboard.summaryLabels.produced")}
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatNumber(period?.totalProducedQuantity ?? 0)}{" "}
                    {t("common.units")}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="flex items-center gap-2.5 text-muted-foreground">
                    <PackageCheck className="h-4 w-4 text-emerald-600" />
                    {t("dashboard.summaryLabels.sold")}
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatNumber(period?.totalSoldQuantity ?? 0)}{" "}
                    {t("common.units")}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="flex items-center gap-2.5 text-muted-foreground">
                    <PackageX className="h-4 w-4 text-amber-600" />
                    {t("dashboard.summaryLabels.remaining")}
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatNumber(period?.totalRemainingUnsoldQuantity ?? 0)}{" "}
                    {t("common.units")}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="flex items-center gap-2.5 text-muted-foreground">
                    <Trash2 className="h-4 w-4 text-rose-600" />
                    {t("dashboard.summaryLabels.wasted")}
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatNumber(period?.totalDiscardedQuantity ?? 0)}{" "}
                    {t("common.units")}
                  </span>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="rounded-xl border bg-muted/25 divide-y">
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="text-muted-foreground">
                    {t("dashboard.summaryLabels.revenue")}
                  </span>
                  <span className="font-bold tabular-nums text-sky-700 dark:text-sky-300">
                    {formatCurrency(period?.totalRevenue ?? 0, sym)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="text-muted-foreground">
                    {t("dashboard.summaryLabels.grossProfit")}
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      (period?.grossProfit ?? 0) >= 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {formatCurrency(period?.grossProfit ?? 0, sym)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-base">
                  <span className="text-muted-foreground">
                    {t("dashboard.summaryLabels.expenses")}
                  </span>
                  <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    −{formatCurrency(period?.additionalExpenses ?? 0, sym)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3.5 text-base bg-card rounded-b-xl">
                  <span className="font-semibold flex items-center gap-2">
                    {isProfitNegative ? (
                      <TrendingDown className="h-4 w-4 text-rose-600" />
                    ) : (
                      <TrendingUp className="h-4 w-4 text-emerald-600" />
                    )}
                    {t("dashboard.summaryLabels.netProfit")}
                  </span>
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      isProfitNegative
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {netProfit > 0 ? "+" : ""}
                    {formatCurrency(netProfit, sym)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clean Performance Overview Charts (3 focused charts) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base sm:text-lg">
              {t("dashboard.charts.dailySalesTitle")}
            </CardTitle>
            <CardDescription>
              {t("dashboard.charts.dailySalesSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyChartData}>
                <defs>
                  <linearGradient id="dashRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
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
                  name={t("dashboard.charts.revenue")}
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fill="url(#dashRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base sm:text-lg">
              {t("dashboard.charts.monthlyRevenueTitle")}
            </CardTitle>
            <CardDescription>
              {t("dashboard.charts.monthlyRevenueSubtitle", {
                year: data?.range.year ?? "",
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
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
                <Bar
                  dataKey="revenue"
                  name={t("dashboard.charts.revenue")}
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base sm:text-lg">
              {t("dashboard.charts.monthlyProfitTitle")}
            </CardTitle>
            <CardDescription>
              {t("dashboard.charts.monthlyProfitSubtitle", {
                year: data?.range.year ?? "",
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyChartData}>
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
                  dataKey="grossProfit"
                  name={t("dashboard.charts.grossProfit")}
                  stroke="#0284c7"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name={t("dashboard.charts.netProfit")}
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Quick Add Expense Modal */}
      <Dialog open={expenseModalOpen} onOpenChange={setExpenseModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {t("expenses.addExpense")}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={expenseForm.handleSubmit(onSubmitQuickExpense)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="quick-exp-title">
                {t("expenses.fields.title")}
              </Label>
              <Input
                id="quick-exp-title"
                placeholder={t("expenses.fields.titlePlaceholder")}
                {...expenseForm.register("title")}
              />
              {expenseForm.formState.errors.title && (
                <p className="text-sm text-destructive">
                  {t(expenseForm.formState.errors.title.message ?? "")}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("expenses.fields.category")}</Label>
                <Select
                  value={expenseForm.watch("category")}
                  onValueChange={(val) =>
                    expenseForm.setValue("category", val as ExpenseCategory)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {t(`expenses.categories.${cat}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quick-exp-date">
                  {t("expenses.fields.date")}
                </Label>
                <Input
                  id="quick-exp-date"
                  type="date"
                  {...expenseForm.register("date")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-exp-amount">
                {t("expenses.fields.amount")}
              </Label>
              <Input
                id="quick-exp-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder={t("expenses.fields.amountPlaceholder")}
                {...expenseForm.register("amount")}
              />
              {expenseForm.formState.errors.amount && (
                <p className="text-sm text-destructive">
                  {t(expenseForm.formState.errors.amount.message ?? "")}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-exp-notes">
                {t("expenses.fields.notes")} ({t("common.optional")})
              </Label>
              <Textarea
                id="quick-exp-notes"
                placeholder={t("expenses.fields.notesPlaceholder")}
                {...expenseForm.register("notes")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setExpenseModalOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={savingExpense}>
                {savingExpense ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
