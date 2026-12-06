import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  History,
  Download,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Info,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import type { DailyEntryDTO, FinancialTotals } from "@shared/types";
import { apiRequest, downloadFileFromApi } from "@/lib/api";
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  getDhakaYearMonthClient,
  getMonthLabel,
} from "@/lib/format";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
  DialogDescription,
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
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function TransactionHistoryPage() {
  const { t, language } = useTranslation();
  const { settings, refreshSettings } = useSettings();
  const sym = settings.currencySymbol || "৳";
  const currentYM = getDhakaYearMonthClient();

  const [items, setItems] = useState<DailyEntryDTO[]>([]);
  const [totals, setTotals] = useState<FinancialTotals | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [exactDate, setExactDate] = useState("");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState(String(currentYM.year));

  const [viewTarget, setViewTarget] = useState<DailyEntryDTO | null>(null);
  const [editTarget, setEditTarget] = useState<DailyEntryDTO | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editProduced, setEditProduced] = useState(0);
  const [editSold, setEditSold] = useState(0);
  const [editDiscarded, setEditDiscarded] = useState(0);
  const [editCost, setEditCost] = useState(0);
  const [editPrice, setEditPrice] = useState(0);
  const [editOverride, setEditOverride] = useState(false);
  const [editBatchLabel, setEditBatchLabel] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DailyEntryDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const yearOptions = Array.from(
    { length: 7 },
    (_, i) => currentYM.year - 4 + i
  );

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
      });
      if (search.trim()) params.set("search", search.trim());
      if (exactDate) {
        params.set("date", exactDate);
      } else if (yearFilter !== "ALL") {
        params.set("year", yearFilter);
        if (monthFilter !== "ALL") {
          params.set("month", monthFilter);
        }
      }

      const res = await apiRequest<{
        items: DailyEntryDTO[];
        totals: FinancialTotals;
        pagination: {
          page: number;
          pageSize: number;
          total: number;
          totalPages: number;
        };
      }>(`/api/transactions?${params.toString()}`);

      setItems(res.items);
      setTotals(res.totals);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, exactDate, monthFilter, yearFilter, t]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const openEdit = (entry: DailyEntryDTO) => {
    setEditTarget(entry);
    setEditDate(entry.date);
    setEditProduced(entry.producedQuantity);
    setEditSold(entry.soldQuantity);
    setEditDiscarded(entry.discardedQuantity);
    setEditCost(entry.unitProductionCost);
    setEditPrice(entry.unitSellingPrice);
    setEditOverride(entry.allowOversellOverride);
    setEditBatchLabel(entry.batchLabel ?? "");
    setEditNotes(entry.notes ?? "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    if (!editOverride && editSold > editProduced) {
      toast.error(
        t("dailySales.oversellError", {
          sold: editSold,
          produced: editProduced,
        })
      );
      return;
    }
    const maxDiscard = Math.max(0, editProduced - editSold);
    if (editDiscarded > maxDiscard) {
      toast.error(t("dailySales.discardError", { max: maxDiscard }));
      return;
    }

    setSavingEdit(true);
    try {
      await apiRequest(`/api/daily-entries/${editTarget.id}`, {
        method: "PUT",
        body: JSON.stringify({
          date: editDate,
          producedQuantity: Math.max(0, Math.trunc(editProduced)),
          soldQuantity: Math.max(0, Math.trunc(editSold)),
          discardedQuantity: Math.max(0, Math.trunc(editDiscarded)),
          allowOversellOverride: editOverride,
          unitProductionCost: editCost,
          unitSellingPrice: editPrice,
          batchLabel: editBatchLabel.trim() || null,
          notes: editNotes.trim() || null,
        }),
      });
      toast.success(t("transactions.updatedSuccess"));
      setEditTarget(null);
      await fetchHistory();
      await refreshSettings();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/daily-entries/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(t("transactions.deletedSuccess"));
      setDeleteTarget(null);
      await fetchHistory();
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
      if (search.trim()) params.set("search", search.trim());
      if (exactDate) {
        params.set("date", exactDate);
      } else if (yearFilter !== "ALL") {
        params.set("year", yearFilter);
        if (monthFilter !== "ALL") params.set("month", monthFilter);
      }
      await downloadFileFromApi(
        `/api/reports/transactions/csv?${params.toString()}`,
        "transactions-export.csv"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
            {t("transactions.title")}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            {t("transactions.subtitle")}
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCsv}>
          <Download className="h-4 w-4" />
          {t("common.exportCsv")}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-4">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t("transactions.searchPlaceholder")}
                className="pl-10"
              />
            </div>

            <div className="sm:col-span-3">
              <Input
                type="date"
                value={exactDate}
                onChange={(e) => {
                  setExactDate(e.target.value);
                  setPage(1);
                }}
                aria-label={t("transactions.filterByDate")}
              />
            </div>

            <div className="sm:col-span-2">
              <Select
                value={yearFilter}
                onValueChange={(v) => {
                  setYearFilter(v);
                  setPage(1);
                }}
                disabled={Boolean(exactDate)}
              >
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
                onValueChange={(v) => {
                  setMonthFilter(v);
                  setPage(1);
                }}
                disabled={Boolean(exactDate) || yearFilter === "ALL"}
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
                title={t("transactions.clearFilters")}
                onClick={() => {
                  setSearch("");
                  setExactDate("");
                  setMonthFilter("ALL");
                  setYearFilter("ALL");
                  setPage(1);
                }}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filtered Totals Strip */}
      {totals && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-3.5 sm:p-4">
              <p className="text-xs sm:text-sm text-muted-foreground">
                {t("dailySales.summary.producedQty")} / {t("dailySales.summary.soldQty")}
              </p>
              <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5">
                {formatNumber(totals.totalProducedQuantity)} /{" "}
                {formatNumber(totals.totalSoldQuantity)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3.5 sm:p-4">
              <p className="text-xs sm:text-sm text-muted-foreground">
                {t("dailySales.summary.totalProductionCost")}
              </p>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {formatCurrency(totals.totalProductionCost, sym)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3.5 sm:p-4">
              <p className="text-xs sm:text-sm text-muted-foreground">
                {t("dailySales.summary.totalSalesRevenue")}
              </p>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">
                {formatCurrency(totals.totalRevenue, sym)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3.5 sm:p-4">
              <p className="text-xs sm:text-sm text-muted-foreground">
                {t("dailySales.summary.grossProfit")}
              </p>
              <p className="text-lg sm:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatCurrency(totals.grossProfit, sym)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Empty State or Responsive Cards (Mobile) + Table (Desktop) */}
      {!loading && items.length === 0 ? (
        <EmptyState icon={History} title={t("common.noData")} />
      ) : (
        <>
          {/* Mobile & Tablet Cards (< md) */}
          <div className="grid gap-3 md:hidden">
            {items.map((entry) => (
              <Card key={entry.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-bold">
                          {entry.itemNameSnapshot}
                        </h3>
                        {entry.batchLabel && (
                          <Badge variant="outline">{entry.batchLabel}</Badge>
                        )}
                        {entry.allowOversellOverride && (
                          <Badge variant="warning">
                            {t("transactions.oversellBadge")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDisplayDate(
                          entry.date,
                          settings.dateFormat,
                          language
                        )}{" "}
                        · {entry.categorySnapshot}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl border bg-muted/35 p-2.5 text-center text-xs">
                    <div>
                      <p className="text-muted-foreground">
                        {t("dailySales.summary.producedQty")} /{" "}
                        {t("dailySales.summary.soldQty")}
                      </p>
                      <p className="text-sm font-bold tabular-nums mt-0.5">
                        {entry.producedQuantity} / {entry.soldQuantity}
                      </p>
                    </div>
                    <div className="border-x px-1">
                      <p className="text-muted-foreground">
                        {t("dailySales.revenueLabel")}
                      </p>
                      <p className="text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
                        {formatCurrency(entry.totalRevenue, sym)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">
                        {t("dailySales.profitLabel")}
                      </p>
                      <p
                        className={cn(
                          "text-sm font-bold tabular-nums mt-0.5 flex items-center justify-center gap-0.5",
                          entry.grossProfit >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        {entry.grossProfit >= 0 ? (
                          <TrendingUp className="h-3.5 w-3.5" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5" />
                        )}
                        <span>{formatCurrency(entry.grossProfit, sym)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setViewTarget(entry)}
                    >
                      <Eye className="h-4 w-4" />
                      <span>{t("common.view")}</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(entry)}
                    >
                      <Pencil className="h-4 w-4" />
                      <span>{t("common.edit")}</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(entry)}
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

          {/* Desktop Table (md+) */}
          <Card className="hidden md:block">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("common.date")}</TableHead>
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
                      {t("dailySales.unitCost")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dailySales.unitPrice")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dailySales.revenueLabel")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dailySales.profitLabel")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("common.actions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDisplayDate(
                          entry.date,
                          settings.dateFormat,
                          language
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                          <span>{entry.itemNameSnapshot}</span>
                          {entry.batchLabel && (
                            <Badge variant="outline" className="text-[10px]">
                              {entry.batchLabel}
                            </Badge>
                          )}
                          {entry.allowOversellOverride && (
                            <Badge variant="warning" className="text-[10px]">
                              {t("transactions.oversellBadge")}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {entry.categorySnapshot}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(entry.producedQuantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatNumber(entry.soldQuantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatNumber(entry.unsoldQuantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(entry.unitProductionCost, sym)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(entry.unitSellingPrice, sym)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatCurrency(entry.totalRevenue, sym)}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums font-semibold ${
                          entry.grossProfit >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatCurrency(entry.grossProfit, sym)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setViewTarget(entry)}
                            title={t("common.view")}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(entry)}
                            title={t("common.edit")}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(entry)}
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
            </CardContent>
          </Card>
        </>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t("common.showingPage", {
              page: pagination.page,
              totalPages: pagination.totalPages,
              total: pagination.total,
            })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              {t("common.prev")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                setPage((p) => Math.min(pagination.totalPages, p + 1))
              }
            >
              {t("common.next")}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Details Modal */}
      <Dialog
        open={Boolean(viewTarget)}
        onOpenChange={(open) => {
          if (!open) setViewTarget(null);
        }}
      >
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t("transactions.detailsTitle")}</DialogTitle>
            <DialogDescription>
              {t("transactions.snapshotNote")}
            </DialogDescription>
          </DialogHeader>
          {viewTarget && (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-muted/50 p-3.5">
                <div>
                  <p className="font-bold text-base">
                    {viewTarget.itemNameSnapshot}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {viewTarget.categorySnapshot}
                    {viewTarget.batchLabel ? ` · ${viewTarget.batchLabel}` : ""}
                  </p>
                </div>
                <Badge variant="outline">
                  {formatDisplayDate(
                    viewTarget.date,
                    settings.dateFormat,
                    language
                  )}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.summary.producedQty")}:
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatNumber(viewTarget.producedQuantity)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.summary.soldQty")}:
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatNumber(viewTarget.soldQuantity)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.remainingQty")}:
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatNumber(viewTarget.unsoldQuantity)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.summary.discardedQty")}:
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatNumber(viewTarget.discardedQuantity)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.unitCost")}:
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(viewTarget.unitProductionCost, sym)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.unitPrice")}:
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(viewTarget.unitSellingPrice, sym)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border p-3.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.summary.totalProductionCost")}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(viewTarget.totalProductionCost, sym)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.summary.costOfSoldItems")}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(viewTarget.costOfGoodsSold, sym)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("dailySales.summary.totalSalesRevenue")}
                  </span>
                  <span className="font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                    {formatCurrency(viewTarget.totalRevenue, sym)}
                  </span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="font-semibold">
                    {t("dailySales.summary.grossProfit")}
                  </span>
                  <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(viewTarget.grossProfit, sym)}
                  </span>
                </div>
              </div>

              {viewTarget.notes && (
                <div className="rounded-xl bg-muted/40 p-3 text-xs sm:text-sm">
                  <span className="font-semibold">{t("common.notes")}: </span>
                  {viewTarget.notes}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewTarget(null)}>
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Modal */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t("transactions.editTitle")}</DialogTitle>
            <DialogDescription>
              {editTarget?.itemNameSnapshot}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("common.date")}</Label>
                <Input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.batchLabel")}</Label>
                <Input
                  value={editBatchLabel}
                  onChange={(e) => setEditBatchLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.producedQty")}</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={editProduced}
                  onChange={(e) =>
                    setEditProduced(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.soldQty")}</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={editSold}
                  onChange={(e) =>
                    setEditSold(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.discardedQty")}</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={editDiscarded}
                  onChange={(e) =>
                    setEditDiscarded(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.unitCost")}</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={editCost}
                  onChange={(e) =>
                    setEditCost(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t("dailySales.unitPrice")}</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={editPrice}
                  onChange={(e) =>
                    setEditPrice(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border p-3">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-sm font-medium">
                    {t("dailySales.overrideLabel")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("dailySales.overrideHint")}
                  </p>
                </div>
              </div>
              <Switch
                checked={editOverride}
                onCheckedChange={setEditOverride}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t("common.notes")}</Label>
              <Input
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" size="lg" disabled={savingEdit}>
                {savingEdit ? t("common.saving") : t("common.save")}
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
        title={t("transactions.deleteTitle")}
        description={t("transactions.deleteDesc", {
          id: deleteTarget?.id ?? "",
          name: deleteTarget?.itemNameSnapshot ?? "",
          date: deleteTarget
            ? formatDisplayDate(
                deleteTarget.date,
                settings.dateFormat,
                language
              )
            : "",
        })}
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
