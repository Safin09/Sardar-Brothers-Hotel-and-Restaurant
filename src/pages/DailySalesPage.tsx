import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Calendar,
  Save,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  Zap,
  ClipboardList,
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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface SheetRow {
  rowKey: string;
  entryId: number | null;
  foodItemId: number;
  itemName: string;
  category: string;
  imageUrl: string | null;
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

type EntryMode = "production" | "sales";

function shiftDateString(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

interface QuantityStepperProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  hasError?: boolean;
  testId?: string;
}

function QuantityStepper({
  label,
  value,
  onChange,
  hasError,
  testId,
}: QuantityStepperProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium text-muted-foreground">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`Decrease ${label}`}
          className="h-12 w-12 shrink-0 rounded-xl border-2 text-lg font-bold"
        >
          <Minus className="h-5 w-5" />
        </Button>

        <Input
          type="number"
          inputMode="numeric"
          min={0}
          value={value}
          data-testid={testId}
          onChange={(e) => {
            const parsed = parseInt(e.target.value || "0", 10);
            onChange(Number.isNaN(parsed) ? 0 : Math.max(0, parsed));
          }}
          className={cn(
            "h-12 text-center text-lg font-bold tabular-nums rounded-xl",
            hasError && "border-rose-500 focus-visible:ring-rose-500"
          )}
        />

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onChange(value + 1)}
          aria-label={`Increase ${label}`}
          className="h-12 w-12 shrink-0 rounded-xl border-2 text-lg font-bold"
        >
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}

export function DailySalesPage() {
  const { t, language } = useTranslation();
  const { settings, refreshSettings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = settings.currencySymbol || "৳";

  const initialMode: EntryMode =
    searchParams.get("mode") === "sales" ? "sales" : "production";
  const [mode, setMode] = useState<EntryMode>(initialMode);

  useEffect(() => {
    const paramMode = searchParams.get("mode");
    if (paramMode === "sales" || paramMode === "production") {
      setMode(paramMode);
    }
  }, [searchParams]);

  const switchMode = (next: EntryMode) => {
    setMode(next);
    setSearchParams({ mode: next }, { replace: true });
  };

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDhakaClient);
  const [foodItems, setFoodItems] = useState<FoodItemDTO[]>([]);
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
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
      const imageMap = new Map(res.foodItems.map((it) => [it.id, it.imageUrl]));

      const savedRows: SheetRow[] = res.entries.map((e) => ({
        rowKey: `entry-${e.id}`,
        entryId: e.id,
        foodItemId: e.foodItemId ?? 0,
        itemName: e.itemNameSnapshot,
        category: e.categorySnapshot,
        imageUrl: e.foodItemId ? imageMap.get(e.foodItemId) ?? null : null,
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

      const enteredPrimaryFoodIds = new Set(
        res.entries
          .filter((e) => e.foodItemId && !e.batchLabel)
          .map((e) => e.foodItemId!)
      );

      const blankRows: SheetRow[] = res.foodItems
        .filter(
          (it) => it.status === "AVAILABLE" && !enteredPrimaryFoodIds.has(it.id)
        )
        .map((it) => ({
          rowKey: `new-${it.id}`,
          entryId: null,
          foodItemId: it.id,
          itemName: it.name,
          category: it.category,
          imageUrl: it.imageUrl,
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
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

  const toggleExpanded = (rowKey: string) => {
    setExpandedKeys((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }));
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setSavingBatch(false);
    }
  };

  const openExtraModal = () => {
    const first =
      foodItems.find((f) => f.status === "AVAILABLE") ?? foodItems[0];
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header, Date Picker & Entry Mode Switch */}
      <div className="rounded-2xl border bg-card p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
              {t("dailySales.title")}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              {t("dailySales.subtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border bg-background p-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() =>
                  setSelectedDate(shiftDateString(selectedDate, -1))
                }
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="relative flex items-center">
                <Calendar className="ml-2 h-4 w-4 text-muted-foreground shrink-0" />
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) =>
                    e.target.value && setSelectedDate(e.target.value)
                  }
                  className="min-h-9 h-9 w-36 border-0 shadow-none text-sm focus-visible:ring-0"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() =>
                  setSelectedDate(shiftDateString(selectedDate, 1))
                }
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedDate(getTodayDhakaClient())}
            >
              {t("dailySales.loadToday")}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={openExtraModal}
              disabled={foodItems.length === 0}
            >
              <Plus className="h-4 w-4" />
              {t("dailySales.addExtraBatch")}
            </Button>
          </div>
        </div>

        {/* Mode Switcher: Production & Sales vs Quick Sales Mode */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t pt-4">
          <div className="grid grid-cols-2 gap-2 sm:inline-flex rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => switchMode("production")}
              data-testid="mode-production"
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-semibold transition-all",
                mode === "production"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ClipboardList className="h-4 w-4 shrink-0" />
              <span>{t("dailySales.fullMode")}</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode("sales")}
              data-testid="mode-sales"
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-semibold transition-all",
                mode === "sales"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Zap className="h-4 w-4 shrink-0" />
              <span>{t("dailySales.quickSalesMode")}</span>
            </button>
          </div>

          <p className="text-xs sm:text-sm text-muted-foreground">
            {mode === "sales"
              ? t("dailySales.quickSalesHint")
              : t("dailySales.fullModeHint")}
          </p>
        </div>
      </div>

      {/* Live Totals Bar */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dailySales.summary.producedQty")} / {t("dailySales.summary.soldQty")}
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-bold tabular-nums">
              {formatNumber(liveSummary.totalProducedQuantity)} /{" "}
              <span className="text-primary">
                {formatNumber(liveSummary.totalSoldQuantity)}
              </span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("dailySales.summary.unsoldQty")}:{" "}
              {formatNumber(liveSummary.totalUnsoldQuantity)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dailySales.summary.totalProductionCost")}
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {formatCurrency(liveSummary.totalProductionCost, sym)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("dailySales.summary.costOfSoldItems")}:{" "}
              {formatCurrency(liveSummary.totalCostOfSoldItems, sym)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dailySales.summary.totalSalesRevenue")}
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
              {formatCurrency(liveSummary.totalRevenue, sym)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {formatDisplayDate(selectedDate, settings.dateFormat, language)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dailySales.summary.grossProfit")}
            </p>
            <p
              className={cn(
                "mt-1 text-xl sm:text-2xl font-bold tabular-nums flex items-center gap-1.5",
                liveSummary.grossProfit < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {liveSummary.grossProfit < 0 ? (
                <TrendingDown className="h-5 w-5 shrink-0" />
              ) : (
                <TrendingUp className="h-5 w-5 shrink-0" />
              )}
              <span>
                {liveSummary.grossProfit > 0 ? "+" : ""}
                {formatCurrency(liveSummary.grossProfit, sym)}
              </span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("dailySales.summary.wastageValue")}:{" "}
              {formatCurrency(liveSummary.totalWastageCost, sym)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Food Item Cards */}
      {!loading && foodItems.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title={t("dailySales.noFoodItems")}
          description={t("dailySales.noFoodItemsDesc")}
          action={
            <Button asChild size="lg">
              <Link to="/food-items">
                <Plus className="h-5 w-5" />
                {t("dailySales.goToFoodItems")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((row) => {
            const m = calculateEntryMetrics(row);
            const err = rowErrors.get(row.rowKey);
            const isExpanded = Boolean(expandedKeys[row.rowKey]);
            const needsProductionHint =
              mode === "sales" &&
              row.producedQuantity === 0 &&
              !row.allowOversellOverride;

            return (
              <Card
                key={row.rowKey}
                className={cn(
                  "overflow-hidden transition-colors",
                  err && "border-rose-500 bg-rose-50/40 dark:bg-rose-950/15"
                )}
              >
                <CardContent className="p-4 sm:p-5 space-y-4">
                  {/* Item Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {row.imageUrl ? (
                        <img
                          src={row.imageUrl}
                          alt={row.itemName}
                          className="h-12 w-12 rounded-xl object-cover border shrink-0"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <UtensilsCrossed className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-lg font-bold leading-snug truncate">
                            {row.itemName}
                          </h3>
                          {row.batchLabel && (
                            <Badge variant="outline">{row.batchLabel}</Badge>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          {t("dailySales.unitCost")}:{" "}
                          <strong className="text-foreground">
                            {formatCurrency(row.unitProductionCost, sym)}
                          </strong>{" "}
                          · {t("dailySales.unitPrice")}:{" "}
                          <strong className="text-foreground">
                            {formatCurrency(row.unitSellingPrice, sym)}
                          </strong>
                        </p>
                      </div>
                    </div>

                    {row.isSaved && row.entryId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(row)}
                        className="text-destructive hover:text-destructive shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="hidden sm:inline">
                          {t("common.delete")}
                        </span>
                      </Button>
                    )}
                  </div>

                  {/* Quantity Steppers */}
                  {mode === "production" ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <QuantityStepper
                        label={t("dailySales.producedQty")}
                        value={row.producedQuantity}
                        testId={`produced-${row.rowKey}`}
                        onChange={(next) =>
                          updateRow(row.rowKey, { producedQuantity: next })
                        }
                      />
                      <QuantityStepper
                        label={t("dailySales.soldQty")}
                        value={row.soldQuantity}
                        hasError={Boolean(err)}
                        testId={`sold-${row.rowKey}`}
                        onChange={(next) =>
                          updateRow(row.rowKey, { soldQuantity: next })
                        }
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm">
                        <span className="text-muted-foreground font-medium">
                          {t("dailySales.producedQty")}:{" "}
                          <strong className="text-foreground text-base tabular-nums">
                            {formatNumber(row.producedQuantity)}
                          </strong>
                        </span>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => switchMode("production")}
                          className="min-h-8 h-8 px-2 text-xs font-semibold"
                        >
                          {t("dailySales.setProductionAction")}
                        </Button>
                      </div>

                      <QuantityStepper
                        label={t("dailySales.soldQty")}
                        value={row.soldQuantity}
                        hasError={Boolean(err)}
                        testId={`quick-sold-${row.rowKey}`}
                        onChange={(next) =>
                          updateRow(row.rowKey, { soldQuantity: next })
                        }
                      />

                      {needsProductionHint && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30 p-3 text-xs sm:text-sm space-y-2">
                          <p className="text-amber-900 dark:text-amber-200">
                            {t("dailySales.needProductionHint")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => switchMode("production")}
                            >
                              {t("dailySales.setProductionAction")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                updateRow(row.rowKey, {
                                  allowOversellOverride: true,
                                })
                              }
                            >
                              {t("dailySales.overrideLabel")}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Friendly Validation Error */}
                  {err && (
                    <div className="flex items-start gap-2 rounded-xl bg-rose-100/90 dark:bg-rose-950/50 p-3 text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{err}</span>
                    </div>
                  )}

                  {/* Auto-calculated Remaining / Revenue / Profit Strip */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl border bg-muted/35 p-3 text-center">
                    <div>
                      <p className="text-[11px] sm:text-xs text-muted-foreground">
                        {t("dailySales.remainingQty")}
                      </p>
                      <p className="text-base sm:text-lg font-bold tabular-nums">
                        {formatNumber(m.unsoldQuantity)}
                      </p>
                    </div>
                    <div className="border-x px-1">
                      <p className="text-[11px] sm:text-xs text-muted-foreground">
                        {t("dailySales.revenueLabel")}
                      </p>
                      <p className="text-base sm:text-lg font-bold tabular-nums text-sky-700 dark:text-sky-300">
                        {formatCurrency(m.totalRevenue, sym)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] sm:text-xs text-muted-foreground">
                        {t("dailySales.profitLabel")}
                      </p>
                      <p
                        className={cn(
                          "text-base sm:text-lg font-bold tabular-nums",
                          m.grossProfit < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        {m.grossProfit > 0 ? "+" : ""}
                        {formatCurrency(m.grossProfit, sym)}
                      </p>
                    </div>
                  </div>

                  {/* Collapsible Wastage & Snapshot Details */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleExpanded(row.rowKey)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-muted/50 min-h-[40px]"
                    >
                      <span>
                        {isExpanded
                          ? t("dailySales.hideDetails")
                          : t("dailySales.moreDetails")}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-2 space-y-3 rounded-xl border bg-background p-3.5">
                        <QuantityStepper
                          label={t("dailySales.discardedQty")}
                          value={row.discardedQuantity}
                          onChange={(next) =>
                            updateRow(row.rowKey, { discardedQuantity: next })
                          }
                        />

                        <div className="grid gap-3 grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs">
                              {t("dailySales.unitCost")}
                            </Label>
                            <Input
                              type="number"
                              inputMode="decimal"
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
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">
                              {t("dailySales.unitPrice")}
                            </Label>
                            <Input
                              type="number"
                              inputMode="decimal"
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
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 rounded-lg border p-2.5">
                          <div>
                            <p className="text-xs sm:text-sm font-medium">
                              {t("dailySales.overrideLabel")}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {t("dailySales.overrideHint")}
                            </p>
                          </div>
                          <Switch
                            checked={row.allowOversellOverride}
                            onCheckedChange={(checked) =>
                              updateRow(row.rowKey, {
                                allowOversellOverride: checked,
                              })
                            }
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">
                            {t("common.notes")} ({t("common.optional")})
                          </Label>
                          <Input
                            value={row.notes}
                            placeholder={t("dailySales.notesPlaceholder")}
                            onChange={(e) =>
                              updateRow(row.rowKey, { notes: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Prominent One-Tap Save Bar */}
      {rows.length > 0 && (
        <div className="sticky bottom-[4.5rem] lg:bottom-4 z-20 rounded-2xl border bg-card/95 p-3 sm:p-4 shadow-lg backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span>
                {t("dailySales.revenueLabel")}:{" "}
                <strong className="text-sky-700 dark:text-sky-300 tabular-nums">
                  {formatCurrency(liveSummary.totalRevenue, sym)}
                </strong>
              </span>
              <span>
                {t("dailySales.profitLabel")}:{" "}
                <strong
                  className={cn(
                    "tabular-nums",
                    liveSummary.grossProfit < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  {liveSummary.grossProfit > 0 ? "+" : ""}
                  {formatCurrency(liveSummary.grossProfit, sym)}
                </strong>
              </span>
            </div>

            <Button
              type="button"
              size="lg"
              onClick={handleSaveBatch}
              disabled={savingBatch}
              data-testid="save-daily-entries-btn"
              className="w-full sm:w-auto min-w-[210px] h-12 text-base font-bold shadow-md"
            >
              <Save className="h-5 w-5" />
              {savingBatch
                ? t("common.saving")
                : t("dailySales.saveAllEntries")}
            </Button>
          </div>
        </div>
      )}

      {/* Extra Batch Modal */}
      <Dialog open={extraModalOpen} onOpenChange={setExtraModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {t("dailySales.extraEntryModalTitle")}
            </DialogTitle>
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
                  inputMode="numeric"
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
                  inputMode="numeric"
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
                  inputMode="numeric"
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
                  inputMode="decimal"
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
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={extraUnitPrice}
                  onChange={(e) =>
                    setExtraUnitPrice(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border p-3">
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
