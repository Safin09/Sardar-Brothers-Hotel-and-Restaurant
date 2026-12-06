import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Wallet,
  Receipt,
  PieChart,
  Download,
  Info,
  RotateCcw,
  CalendarDays,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ExpenseDTO,
} from "@shared/types";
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
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";

const expenseFormSchema = z.object({
  title: z.string().trim().min(1, "expenses.validation.titleRequired").max(140),
  category: z.enum(EXPENSE_CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
  amount: z.coerce
    .number({ invalid_type_error: "expenses.validation.amountPositive" })
    .positive("expenses.validation.amountPositive")
    .max(100000000),
  date: z.string().min(1, "expenses.validation.dateRequired"),
  notes: z.string().max(500).optional(),
});

type ExpenseFormValues = z.infer<typeof expenseFormSchema>;

export function ExpensesPage() {
  const { t, language } = useTranslation();
  const { settings, refreshSettings } = useSettings();
  const sym = settings.currencySymbol || "৳";
  const currentYM = getDhakaYearMonthClient();

  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [todayTotal, setTodayTotal] = useState(0);
  const [categoryBreakdown, setCategoryBreakdown] = useState<
    Array<{ category: ExpenseCategory; amount: number }>
  >([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [yearFilter, setYearFilter] = useState<string>(String(currentYM.year));

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ExpenseDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      title: "",
      category: "OTHER_EXPENSES",
      amount: 0,
      date: getTodayDhakaClient(),
      notes: "",
    },
  });

  const yearOptions = Array.from(
    { length: 7 },
    (_, i) => currentYM.year - 4 + i
  );

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (yearFilter !== "ALL") params.set("year", yearFilter);
      if (monthFilter !== "ALL" && yearFilter !== "ALL") {
        params.set("month", monthFilter);
      }

      const todayStr = getTodayDhakaClient();
      const [res, todayRes] = await Promise.all([
        apiRequest<{
          items: ExpenseDTO[];
          totalAmount: number;
          count: number;
          categoryBreakdown: Array<{
            category: ExpenseCategory;
            amount: number;
          }>;
        }>(`/api/expenses?${params.toString()}`),
        apiRequest<{ totalAmount: number }>(`/api/expenses?date=${todayStr}`),
      ]);

      setExpenses(res.items);
      setTotalAmount(res.totalAmount);
      setCategoryBreakdown(res.categoryBreakdown);
      setTodayTotal(todayRes.totalAmount);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, monthFilter, yearFilter, t]);

  useEffect(() => {
    void fetchExpenses();
  }, [fetchExpenses]);

  const openAddDialog = () => {
    setEditingExpense(null);
    form.reset({
      title: "",
      category: "OTHER_EXPENSES",
      amount: 0,
      date: getTodayDhakaClient(),
      notes: "",
    });
    setDialogOpen(true);
  };

  const openEditDialog = (exp: ExpenseDTO) => {
    setEditingExpense(exp);
    form.reset({
      title: exp.title,
      category: exp.category,
      amount: exp.amount,
      date: exp.date,
      notes: exp.notes ?? "",
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: ExpenseFormValues) => {
    setSubmitting(true);
    try {
      if (editingExpense) {
        await apiRequest(`/api/expenses/${editingExpense.id}`, {
          method: "PUT",
          body: JSON.stringify(values),
        });
      } else {
        await apiRequest("/api/expenses", {
          method: "POST",
          body: JSON.stringify(values),
        });
      }
      toast.success(t("expenses.savedSuccess"));
      setDialogOpen(false);
      await fetchExpenses();
      await refreshSettings();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/expenses/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(t("expenses.deletedSuccess"));
      setDeleteTarget(null);
      await fetchExpenses();
      await refreshSettings();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (yearFilter !== "ALL") params.set("year", yearFilter);
      if (monthFilter !== "ALL" && yearFilter !== "ALL") {
        params.set("month", monthFilter);
      }
      await downloadFileFromApi(
        `/api/reports/expenses/csv?${params.toString()}`,
        "expenses-export.csv"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    }
  };

  const topCat = categoryBreakdown
    .slice()
    .sort((a, b) => b.amount - a.amount)[0];

  return (
    <div className="space-y-5">
      {/* Header & Big CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
            {t("expenses.title")}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            {t("expenses.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            {t("common.exportCsv")}
          </Button>
          <Button
            size="lg"
            onClick={openAddDialog}
            data-testid="add-expense-btn"
            className="h-12 text-base font-semibold shadow-sm flex-1 sm:flex-initial"
          >
            <Plus className="h-5 w-5" />
            {t("expenses.addExpense")}
          </Button>
        </div>
      </div>

      {/* Prominent Summary KPIs including Today's Total Expenses */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title={t("expenses.todayExpensesTitle")}
          value={formatCurrency(todayTotal, sym)}
          icon={CalendarDays}
          tone="rose"
        />
        <MetricCard
          title={t("expenses.totalFilteredExpenses")}
          value={formatCurrency(totalAmount, sym)}
          icon={Wallet}
          tone="amber"
        />
        <MetricCard
          title={t("expenses.expenseCount")}
          value={formatNumber(expenses.length)}
          icon={Receipt}
          tone="blue"
        />
        <MetricCard
          title={t("expenses.topCategory")}
          value={topCat ? t(`expenses.categories.${topCat.category}`) : "—"}
          subtext={topCat ? formatCurrency(topCat.amount, sym) : undefined}
          icon={PieChart}
          tone="indigo"
        />
      </div>

      {/* Friendly Tip Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-1" />
        <span>{t("expenses.doubleCountNotice")}</span>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-4">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("expenses.searchPlaceholder")}
                className="pl-10"
              />
            </div>

            <div className="sm:col-span-3">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    {t("expenses.allCategories")}
                  </SelectItem>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {t(`expenses.categories.${cat}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-2">
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("expenses.allYears")}</SelectItem>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-2">
              <Select
                value={monthFilter}
                onValueChange={setMonthFilter}
                disabled={yearFilter === "ALL"}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("expenses.allMonths")}</SelectItem>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {getMonthLabel(m, language)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-1 flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="icon"
                title={t("common.reset")}
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("ALL");
                  setMonthFilter("ALL");
                  setYearFilter(String(currentYM.year));
                }}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Easy-to-Read Expense Cards List */}
      {!loading && expenses.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={t("expenses.emptyTitle")}
          description={t("expenses.emptyDesc")}
          action={
            <Button size="lg" onClick={openAddDialog}>
              <Plus className="h-5 w-5" />
              {t("expenses.addExpense")}
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          <h3 className="text-base sm:text-lg font-semibold px-1">
            {t("expenses.recentExpensesTitle")}
          </h3>

          <div className="grid gap-3 md:grid-cols-2">
            {expenses.map((exp) => (
              <Card key={exp.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h4 className="text-base sm:text-lg font-bold leading-snug break-words">
                        {exp.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                        <Badge variant="secondary">
                          {t(`expenses.categories.${exp.category}`)}
                        </Badge>
                        <span className="text-muted-foreground">
                          {formatDisplayDate(
                            exp.date,
                            settings.dateFormat,
                            language
                          )}
                        </span>
                      </div>
                    </div>

                    <span className="text-lg sm:text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                      {formatCurrency(exp.amount, sym)}
                    </span>
                  </div>

                  {exp.notes && (
                    <p className="text-sm text-muted-foreground bg-muted/40 rounded-xl px-3 py-2">
                      {exp.notes}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(exp)}
                    >
                      <Pencil className="h-4 w-4" />
                      <span>{t("common.edit")}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(exp)}
                      className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{t("common.delete")}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Simple Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {editingExpense
                ? t("expenses.editExpense")
                : t("expenses.addExpense")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exp-title">{t("expenses.fields.title")}</Label>
              <Input
                id="exp-title"
                placeholder={t("expenses.fields.titlePlaceholder")}
                {...form.register("title")}
              />
              {form.formState.errors.title && (
                <p className="text-sm text-destructive">
                  {t(form.formState.errors.title.message ?? "")}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("expenses.fields.category")}</Label>
                <Select
                  value={form.watch("category")}
                  onValueChange={(val) =>
                    form.setValue("category", val as ExpenseCategory)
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
                <Label htmlFor="exp-date">{t("expenses.fields.date")}</Label>
                <Input id="exp-date" type="date" {...form.register("date")} />
                {form.formState.errors.date && (
                  <p className="text-sm text-destructive">
                    {t(form.formState.errors.date.message ?? "")}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-amount">{t("expenses.fields.amount")}</Label>
              <Input
                id="exp-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder={t("expenses.fields.amountPlaceholder")}
                {...form.register("amount")}
              />
              {form.formState.errors.amount && (
                <p className="text-sm text-destructive">
                  {t(form.formState.errors.amount.message ?? "")}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-notes">
                {t("expenses.fields.notes")} ({t("common.optional")})
              </Label>
              <Textarea
                id="exp-notes"
                placeholder={t("expenses.fields.notesPlaceholder")}
                {...form.register("notes")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t("expenses.deleteExpenseTitle")}
        description={t("expenses.deleteExpenseDesc", {
          title: deleteTarget?.title ?? "",
          amount: formatCurrency(deleteTarget?.amount ?? 0, sym),
        })}
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
