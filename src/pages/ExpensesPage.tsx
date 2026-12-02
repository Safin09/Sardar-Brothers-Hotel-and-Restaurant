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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";

const expenseFormSchema = z.object({
  title: z.string().trim().min(1, "expenses.validation.titleRequired").max(140),
  category: z.enum(EXPENSE_CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
  amount: z.coerce
    .number()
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

      const res = await apiRequest<{
        items: ExpenseDTO[];
        totalAmount: number;
        count: number;
        categoryBreakdown: Array<{ category: ExpenseCategory; amount: number }>;
      }>(`/api/expenses?${params.toString()}`);

      setExpenses(res.items);
      setTotalAmount(res.totalAmount);
      setCategoryBreakdown(res.categoryBreakdown);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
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
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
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
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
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
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    }
  };

  const topCat = categoryBreakdown
    .slice()
    .sort((a, b) => b.amount - a.amount)[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            {t("expenses.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("expenses.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            {t("common.exportCsv")}
          </Button>
          <Button onClick={openAddDialog} size="sm">
            <Plus className="h-4 w-4" />
            {t("expenses.addExpense")}
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          title={t("expenses.totalFilteredExpenses")}
          value={formatCurrency(totalAmount, sym)}
          icon={Wallet}
          tone="rose"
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
          tone="amber"
        />
      </div>

      {/* Double counting notice */}
      <div className="flex items-start gap-2.5 rounded-xl border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <span>{t("expenses.doubleCountNotice")}</span>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-4">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("expenses.searchPlaceholder")}
                className="pl-9"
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

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {!loading && expenses.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Wallet}
                title={t("common.noData")}
                action={
                  <Button onClick={openAddDialog}>
                    <Plus className="h-4 w-4" />
                    {t("expenses.addExpense")}
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.date")}</TableHead>
                  <TableHead>{t("expenses.fields.title")}</TableHead>
                  <TableHead>{t("expenses.fields.category")}</TableHead>
                  <TableHead>{t("common.notes")}</TableHead>
                  <TableHead className="text-right">
                    {t("expenses.fields.amount")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("common.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((exp) => (
                  <TableRow key={exp.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDisplayDate(exp.date, settings.dateFormat, language)}
                    </TableCell>
                    <TableCell className="font-medium">{exp.title}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {t(`expenses.categories.${exp.category}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[260px] truncate">
                      {exp.notes || "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      {formatCurrency(exp.amount, sym)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(exp)}
                          title={t("common.edit")}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(exp)}
                          title={t("common.delete")}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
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
                <p className="text-xs text-destructive">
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
                  <p className="text-xs text-destructive">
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
                step="0.01"
                min="0"
                {...form.register("amount")}
              />
              {form.formState.errors.amount && (
                <p className="text-xs text-destructive">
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
              <Button type="submit" disabled={submitting}>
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
