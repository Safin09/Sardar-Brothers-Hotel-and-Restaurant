import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Save,
  Plus,
  Trash2,
  AlertTriangle,
  Package,
  TrendingUp,
  Banknote,
  Factory,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
} from "lucide-react";
import type { DailyEntryDTO, FoodItemDTO } from "@shared/types";
import {
  aggregateFinancialSummary,
  calculateEntryMetrics,
} from "@shared/finance";
import { apiRequest } from "@/lib/api";
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  getTodayDhakaClient,
} from "@/lib/format";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { MetricCard } from "@/components/MetricCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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

interface SheetRow {
  rowKey: string;
  entryId: number | null;
  foodItemId: number;
  itemName: string;
  category: string;
  producedQuantity: number;
  soldQuantity: number;
  discardedQuantity: number;
  unitProductionCost: number;
  unitSellingPrice: number;
  allowOversellOverride: boolean;
  batchLabel: string;
  notes: string;
  isSaved: boolean;
}

function shiftDateString(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function DailySalesPage() {
  const { t, language } = useTranslation();
  const { settings, refreshSettings } = useSettings();
  const sym = settings.currencySymbol || "৳";

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDhakaClient);
  const [foodItems, setFoodItems] = useState<FoodItemDTO[]>([]);
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingBatch, setSavingBatch] = useState(false);

  // Extra batch modal state
  const [extraModalOpen, setExtraModalOpen] = useState(false);
  const [extraItemId, setExtraItemId] = useState<string>("");
  const [extraBatchLabel, setExtraBatchLabel] = useState("");
  const [extraProduced, setExtraProduced] = useState<number>(0);
  const [extraSold, setExtraSold] = useState<number>(0);
  const [extraDiscarded, setExtraDiscarded] = useState<number>(0);
  const [extraUnitCost, setExtraUnitCost] = useState<number>(0);
  const [extraUnitPrice, setExtraUnitPrice] = useState<number>(0);
  const [extraOverride, setExtraOverride] = useState(false);
  const [extraNotes, setExtraNotes] = useState("");
  const [savingExtra, setSavingExtra] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SheetRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDay = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        date: string;
        entries: DailyEntryDTO[];
        foodItems: FoodItemDTO[];
      }>(`/api/daily-entries?date=${selectedDate}`);

      setFoodItems(res.foodItems);

      const savedRows: SheetRow[] = res.entries.map((e) => ({
        rowKey: `entry-${e.id}`,
        entryId: e.id,
        foodItemId: e.foodItemId ?? 0,
        itemName: e.itemNameSnapshot,
        category: e.categorySnapshot,
        producedQuantity: e.producedQuantity,
        soldQuantity: e.soldQuantity,
        discardedQuantity: e.discardedQuantity,
        unitProductionCost: e.unitProductionCost,
        unitSellingPrice: e.unitSellingPrice,
        allowOversellOverride: e.allowOversellOverride,
        batchLabel: e.batchLabel ?? "",
        notes: e.notes ?? "",
        isSaved: true,
      }));

      // Add blank sheet rows for AVAILABLE food items not yet entered today
      const enteredPrimaryFoodIds = new Set(
        res.entries
          .filter((e) => e.foodItemId && !e.batchLabel)
          .map((e) => e.foodItemId!)
      );

      const blankRows: SheetRow[] = res.foodItems
        .filter(
          (it) =>
            it.status === "AVAILABLE" && !enteredPrimaryFoodIds.has(it.id)
        )
        .map((it) => ({
          rowKey: `new-${it.id}`,
          entryId: null,
          foodItemId: it.id,
          itemName: it.name,
          category: it.category,
          producedQuantity: 0,
          soldQuantity: 0,
          discardedQuantity: 0,
          unitProductionCost: it.productionCost,
          unitSellingPrice: it.sellingPrice,
          allowOversellOverride: false,
          batchLabel: "",
          notes: "",
          isSaved: false,
        }));

      setRows([...savedRows, ...blankRows]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setLoading(false);
    }
  }, [selectedDate, t]);

  useEffect(() => {
    void loadDay();
  }, [loadDay]);

  const updateRow = (rowKey: string, patch: Partial<SheetRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r))
    );
  };

  const rowErrors = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rows) {
      if (!r.allowOversellOverride && r.soldQuantity > r.producedQuantity) {
        map.set(
          r.rowKey,
          t("dailySales.oversellError", {
            sold: r.soldQuantity,
            produced: r.producedQuantity,
          })
        );
      } else {
        const maxDiscard = Math.max(0, r.producedQuantity - r.soldQuantity);
        if (r.discardedQuantity > maxDiscard) {
          map.set(
            r.rowKey,
            t("dailySales.discardError", { max: maxDiscard })
          );
        }
      }
    }
    return map;
  }, [rows, t]);

  const liveSummary = useMemo(
    () => aggregateFinancialSummary(rows, []),
    [rows]
  );

  const handleSaveBatch = async () => {
    if (rowErrors.size > 0) {
      const firstError = Array.from(rowErrors.values())[0];
      toast.error(firstError);
      return;
    }

    const payloadRows = rows
      .filter(
        (r) =>
          r.foodItemId > 0 &&
          (r.isSaved ||
            r.producedQuantity > 0 ||
            r.soldQuantity > 0 ||
            r.discardedQuantity > 0)
      )
      .map((r) => ({
        id: r.entryId,
        foodItemId: r.foodItemId,
        producedQuantity: Math.max(0, Math.trunc(r.producedQuantity)),
        soldQuantity: Math.max(0, Math.trunc(r.soldQuantity)),
        discardedQuantity: Math.max(0, Math.trunc(r.discardedQuantity)),
        allowOversellOverride: r.allowOversellOverride,
        unitProductionCost: r.unitProductionCost,
        unitSellingPrice: r.unitSellingPrice,
        batchLabel: r.batchLabel.trim() || null,
        notes: r.notes.trim() || null,
      }));

    setSavingBatch(true);
    try {
      await apiRequest("/api/daily-entries/batch", {
        method: "POST",
        body: JSON.stringify({ date: selectedDate, rows: payloadRows }),
      });
      toast.success(
        t("dailySales.batchSavedSuccess", {
          date: formatDisplayDate(selectedDate, settings.dateFormat, language),
        })
      );
      await loadDay();
      await refreshSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setSavingBatch(false);
    }
  };

  const openExtraModal = () => {
    const first = foodItems.find((f) => f.status === "AVAILABLE") ?? foodItems[0];
    if (first) {
      setExtraItemId(String(first.id));
      setExtraUnitCost(first.productionCost);
      setExtraUnitPrice(first.sellingPrice);
    } else {
      setExtraItemId("");
      setExtraUnitCost(0);
      setExtraUnitPrice(0);
    }
    setExtraBatchLabel("Evening Batch");
    setExtraProduced(0);
    setExtraSold(0);
    setExtraDiscarded(0);
    setExtraOverride(false);
    setExtraNotes("");
    setExtraModalOpen(true);
  };

  const handleExtraItemSelect = (val: string) => {
    setExtraItemId(val);
    const found = foodItems.find((f) => f.id === Number(val));
    if (found) {
      setExtraUnitCost(found.productionCost);
      setExtraUnitPrice(found.sellingPrice);
    }
  };

  const handleSaveExtraEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraItemId) return;
    if (!extraOverride && extraSold > extraProduced) {
      toast.error(
        t("dailySales.oversellError", {
          sold: extraSold,
          produced: extraProduced,
        })
      );
      return;
    }
    const maxDiscard = Math.max(0, extraProduced - extraSold);
    if (extraDiscarded > maxDiscard) {
      toast.error(t("dailySales.discardError", { max: maxDiscard }));
      return;
    }

    setSavingExtra(true);
    try {
      await apiRequest("/api/daily-entries", {
        method: "POST",
        body: JSON.stringify({
          foodItemId: Number(extraItemId),
          date: selectedDate,
          producedQuantity: Math.max(0, Math.trunc(extraProduced)),
          soldQuantity: Math.max(0, Math.trunc(extraSold)),
          discardedQuantity: Math.max(0, Math.trunc(extraDiscarded)),
          allowOversellOverride: extraOverride,
          unitProductionCost: extraUnitCost,
          unitSellingPrice: extraUnitPrice,
          batchLabel: extraBatchLabel.trim() || "Batch",
          notes: extraNotes.trim() || null,
        }),
      });
      toast.success(t("dailySales.entryAddedSuccess"));
      setExtraModalOpen(false);
      await loadDay();
      await refreshSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setSavingExtra(false);
    }
  };

  const confirmDeleteEntry = async () => {
    if (!deleteTarget?.entryId) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/daily-entries/${deleteTarget.entryId}`, {
        method: "DELETE",
      });
      toast.success(t("dailySales.entryDeletedSuccess"));
      setDeleteTarget(null);
      await loadDay();
      await refreshSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            {t("dailySales.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("dailySales.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border bg-background p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setSelectedDate(shiftDateString(selectedDate, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="relative flex items-center">
              <Calendar className="ml-2 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) =>
                  e.target.value && setSelectedDate(e.target.value)
                }
                className="h-7 w-36 border-0 shadow-none focus-visible:ring-0"
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setSelectedDate(shiftDateString(selectedDate, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedDate(getTodayDhakaClient())}
          >
            {t("dailySales.loadToday")}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openExtraModal}
            disabled={foodItems.length === 0}
          >
            <Plus className="h-4 w-4" />
            {t("dailySales.addExtraBatch")}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSaveBatch}
            disabled={savingBatch || rows.length === 0}
          >
            <Save className="h-4 w-4" />
            {savingBatch ? t("common.saving") : t("dailySales.saveAllEntries")}
          </Button>
        </div>
      </div>

      {/* Live Daily KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title={t("dailySales.summary.producedQty")}
          value={`${formatNumber(liveSummary.totalProducedQuantity)} ${t("common.units")}`}
          subtext={`${t("dailySales.summary.unsoldQty")}: ${formatNumber(liveSummary.totalUnsoldQuantity)} · ${t("dailySales.summary.discardedQty")}: ${formatNumber(liveSummary.totalDiscardedQuantity)}`}
          icon={Package}
          tone="blue"
        />
        <MetricCard
          title={t("dailySales.summary.totalProductionCost")}
          value={formatCurrency(liveSummary.totalProductionCost, sym)}
          subtext={`${t("dailySales.summary.unsoldInventoryValue")}: ${formatCurrency(liveSummary.totalRemainingUnsoldValue, sym)} · ${t("dailySales.summary.wastageValue")}: ${formatCurrency(liveSummary.totalWastageCost, sym)}`}
          icon={Factory}
          tone="amber"
        />
        <MetricCard
          title={t("dailySales.summary.totalSalesRevenue")}
          value={formatCurrency(liveSummary.totalRevenue, sym)}
          subtext={`${t("dailySales.summary.soldQty")}: ${formatNumber(liveSummary.totalSoldQuantity)} ${t("common.units")} · ${t("dailySales.summary.costOfSoldItems")}: ${formatCurrency(liveSummary.totalCostOfSoldItems, sym)}`}
          icon={Banknote}
          tone="indigo"
        />
        <MetricCard
          title={t("dailySales.summary.grossProfit")}
          value={formatCurrency(liveSummary.grossProfit, sym)}
          subtext={`${formatDisplayDate(selectedDate, settings.dateFormat, language)}`}
          icon={TrendingUp}
          tone={liveSummary.grossProfit >= 0 ? "emerald" : "rose"}
          valueClassName={
            liveSummary.grossProfit < 0 ? "text-rose-600" : undefined
          }
        />
      </div>

      {/* Sheet Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{t("dailySales.activeItemsSection")}</CardTitle>
              <CardDescription>{t("dailySales.sheetHint")}</CardDescription>
            </div>
            <Badge variant="outline" className="self-start">
              {formatDisplayDate(selectedDate, settings.dateFormat, language)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!loading && foodItems.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={UtensilsCrossed}
                title={t("dailySales.noFoodItems")}
                action={
                  <Button asChild>
                    <Link to="/food-items">{t("dailySales.goToFoodItems")}</Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dailySales.foodItem")}</TableHead>
                  <TableHead className="w-28">{t("dailySales.producedQty")}</TableHead>
                  <TableHead className="w-28">{t("dailySales.soldQty")}</TableHead>
                  <TableHead className="w-24">{t("dailySales.discardedQty")}</TableHead>
                  <TableHead className="text-right">{t("dailySales.unsoldQty")}</TableHead>
                  <TableHead className="w-28">{t("dailySales.unitCost")}</TableHead>
                  <TableHead className="w-28">{t("dailySales.unitPrice")}</TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.totalSalesRevenue")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dailySales.summary.grossProfit")}
                  </TableHead>
                  <TableHead>{t("dailySales.overrideLabel")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const m = calculateEntryMetrics(row);
                  const err = rowErrors.get(row.rowKey);
                  return (
                    <TableRow
                      key={row.rowKey}
                      className={err ? "bg-rose-50/70 dark:bg-rose-950/20" : undefined}
                    >
                      <TableCell>
                        <div className="min-w-[140px]">
                          <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                            <span>{row.itemName}</span>
                            {row.batchLabel && (
                              <Badge variant="outline" className="text-[10px]">
                                {row.batchLabel}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {row.category}
                          </div>
                          {err && (
                            <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>{err}</span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={row.producedQuantity}
                          onChange={(e) =>
                            updateRow(row.rowKey, {
                              producedQuantity: Math.max(
                                0,
                                parseInt(e.target.value || "0", 10) || 0
                              ),
                            })
                          }
                          className="h-8 w-24 tabular-nums"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={row.soldQuantity}
                          onChange={(e) =>
                            updateRow(row.rowKey, {
                              soldQuantity: Math.max(
                                0,
                                parseInt(e.target.value || "0", 10) || 0
                              ),
                            })
                          }
                          className={`h-8 w-24 tabular-nums ${
                            err ? "border-rose-500" : ""
                          }`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={row.discardedQuantity}
                          onChange={(e) =>
                            updateRow(row.rowKey, {
                              discardedQuantity: Math.max(
                                0,
                                parseInt(e.target.value || "0", 10) || 0
                              ),
                            })
                          }
                          className="h-8 w-20 tabular-nums"
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatNumber(m.unsoldQuantity)}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitProductionCost}
                          onChange={(e) =>
                            updateRow(row.rowKey, {
                              unitProductionCost: Math.max(
                                0,
                                parseFloat(e.target.value || "0") || 0
                              ),
                            })
                          }
                          className="h-8 w-24 tabular-nums"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitSellingPrice}
                          onChange={(e) =>
                            updateRow(row.rowKey, {
                              unitSellingPrice: Math.max(
                                0,
                                parseFloat(e.target.value || "0") || 0
                              ),
                            })
                          }
                          className="h-8 w-24 tabular-nums"
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatCurrency(m.totalRevenue, sym)}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums font-semibold ${
                          m.grossProfit >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatCurrency(m.grossProfit, sym)}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={row.allowOversellOverride}
                          onCheckedChange={(checked) =>
                            updateRow(row.rowKey, {
                              allowOversellOverride: checked,
                            })
                          }
                          title={t("dailySales.overrideHint")}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {row.isSaved && row.entryId ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(row)}
                            className="text-destructive hover:text-destructive"
                            title={t("common.delete")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Extra Entry / Batch Modal */}
      <Dialog open={extraModalOpen} onOpenChange={setExtraModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("dailySales.extraEntryModalTitle")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveExtraEntry} className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t("dailySales.foodItem")}</Label>
              <Select value={extraItemId} onValueChange={handleExtraItemSelect}>
                <SelectTrigger>
                  <SelectValue placeholder={t("dailySales.selectFoodItem")} />
                </SelectTrigger>
                <SelectContent>
                  {foodItems.map((it) => (
                    <SelectItem key={it.id} value={String(it.id)}>
                      {it.name} ({formatCurrency(it.sellingPrice, sym)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("dailySales.batchLabel")}</Label>
                <Input
                  value={extraBatchLabel}
                  onChange={(e) => setExtraBatchLabel(e.target.value)}
                  placeholder={t("dailySales.batchPlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("common.date")}</Label>
                <Input value={selectedDate} disabled />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.producedQty")}</Label>
                <Input
                  type="number"
                  min={0}
                  value={extraProduced}
                  onChange={(e) =>
                    setExtraProduced(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.soldQty")}</Label>
                <Input
                  type="number"
                  min={0}
                  value={extraSold}
                  onChange={(e) =>
                    setExtraSold(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.discardedQty")}</Label>
                <Input
                  type="number"
                  min={0}
                  value={extraDiscarded}
                  onChange={(e) =>
                    setExtraDiscarded(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("dailySales.unitCost")}</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={extraUnitCost}
                  onChange={(e) =>
                    setExtraUnitCost(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t("dailySales.unitPrice")}</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={extraUnitPrice}
                  onChange={(e) =>
                    setExtraUnitPrice(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">
                  {t("dailySales.overrideLabel")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("dailySales.overrideHint")}
                </p>
              </div>
              <Switch
                checked={extraOverride}
                onCheckedChange={setExtraOverride}
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                {t("common.notes")} ({t("common.optional")})
              </Label>
              <Input
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder={t("dailySales.notesPlaceholder")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setExtraModalOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={savingExtra}>
                {savingExtra ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Entry Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t("dailySales.deleteEntryTitle")}
        description={t("dailySales.deleteEntryDesc", {
          name: deleteTarget?.itemName ?? "",
          date: formatDisplayDate(selectedDate, settings.dateFormat, language),
        })}
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDeleteEntry}
      />
    </div>
  );
}
