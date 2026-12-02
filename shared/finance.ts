import type {
  DailyEntryDTO,
  EntryComputedMetrics,
  FinancialTotals,
  ItemBreakdownRow,
} from "./types.js";

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateExpectedProfitPerUnit(
  sellingPrice: number,
  productionCost: number
): number {
  return roundCurrency(sellingPrice - productionCost);
}

export interface EntryMetricInput {
  producedQuantity: number;
  soldQuantity: number;
  discardedQuantity?: number;
  unitProductionCost: number;
  unitSellingPrice: number;
}

export function calculateEntryMetrics(
  input: EntryMetricInput
): EntryComputedMetrics {
  const produced = Math.max(0, Math.trunc(input.producedQuantity));
  const sold = Math.max(0, Math.trunc(input.soldQuantity));
  const discarded = Math.max(0, Math.trunc(input.discardedQuantity ?? 0));
  const unitCost = Math.max(0, input.unitProductionCost);
  const unitPrice = Math.max(0, input.unitSellingPrice);

  const totalProductionCost = roundCurrency(produced * unitCost);
  const totalRevenue = roundCurrency(sold * unitPrice);
  const costOfGoodsSold = roundCurrency(sold * unitCost);
  const grossProfit = roundCurrency(totalRevenue - costOfGoodsSold);

  const unsoldQuantity = Math.max(0, produced - sold);
  const overSoldQuantity = Math.max(0, sold - produced);
  const cappedDiscarded = Math.min(unsoldQuantity, discarded);
  const remainingUnsoldQuantity = Math.max(0, unsoldQuantity - cappedDiscarded);

  const wastageCost = roundCurrency(cappedDiscarded * unitCost);
  const remainingUnsoldValue = roundCurrency(remainingUnsoldQuantity * unitCost);
  const unsoldInventoryValue = roundCurrency(unsoldQuantity * unitCost);

  return {
    totalProductionCost,
    totalRevenue,
    costOfGoodsSold,
    grossProfit,
    unsoldQuantity,
    overSoldQuantity,
    remainingUnsoldQuantity,
    wastageCost,
    remainingUnsoldValue,
    unsoldInventoryValue,
  };
}

export function enrichDailyEntry<
  T extends EntryMetricInput & {
    id: number;
    date: string;
    foodItemId: number | null;
    itemNameSnapshot: string;
    categorySnapshot: string;
    discardedQuantity: number;
    allowOversellOverride: boolean;
    batchLabel: string | null;
    notes: string | null;
    isDemo: boolean;
    createdAt: Date | string;
    updatedAt: Date | string;
  },
>(entry: T): DailyEntryDTO {
  const metrics = calculateEntryMetrics(entry);
  return {
    id: entry.id,
    date: entry.date,
    foodItemId: entry.foodItemId,
    itemNameSnapshot: entry.itemNameSnapshot,
    categorySnapshot: entry.categorySnapshot,
    unitProductionCost: roundCurrency(entry.unitProductionCost),
    unitSellingPrice: roundCurrency(entry.unitSellingPrice),
    producedQuantity: entry.producedQuantity,
    soldQuantity: entry.soldQuantity,
    discardedQuantity: entry.discardedQuantity,
    allowOversellOverride: entry.allowOversellOverride,
    batchLabel: entry.batchLabel,
    notes: entry.notes,
    isDemo: entry.isDemo,
    createdAt:
      entry.createdAt instanceof Date
        ? entry.createdAt.toISOString()
        : entry.createdAt,
    updatedAt:
      entry.updatedAt instanceof Date
        ? entry.updatedAt.toISOString()
        : entry.updatedAt,
    ...metrics,
  };
}

export function aggregateFinancialSummary(
  entries: Array<EntryMetricInput & { discardedQuantity?: number }>,
  expenses: Array<{ amount: number }>
): FinancialTotals {
  let totalProducedQuantity = 0;
  let totalSoldQuantity = 0;
  let totalUnsoldQuantity = 0;
  let totalDiscardedQuantity = 0;
  let totalRemainingUnsoldQuantity = 0;
  let totalProductionCost = 0;
  let totalRevenue = 0;
  let totalCostOfSoldItems = 0;
  let grossProfit = 0;
  let totalWastageCost = 0;
  let totalRemainingUnsoldValue = 0;
  let totalUnsoldInventoryValue = 0;

  for (const entry of entries) {
    const m = calculateEntryMetrics(entry);
    totalProducedQuantity += Math.max(0, Math.trunc(entry.producedQuantity));
    totalSoldQuantity += Math.max(0, Math.trunc(entry.soldQuantity));
    totalUnsoldQuantity += m.unsoldQuantity;
    totalDiscardedQuantity += Math.min(
      m.unsoldQuantity,
      Math.max(0, Math.trunc(entry.discardedQuantity ?? 0))
    );
    totalRemainingUnsoldQuantity += m.remainingUnsoldQuantity;
    totalProductionCost += m.totalProductionCost;
    totalRevenue += m.totalRevenue;
    totalCostOfSoldItems += m.costOfGoodsSold;
    grossProfit += m.grossProfit;
    totalWastageCost += m.wastageCost;
    totalRemainingUnsoldValue += m.remainingUnsoldValue;
    totalUnsoldInventoryValue += m.unsoldInventoryValue;
  }

  const additionalExpenses = roundCurrency(
    expenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  );

  const roundedGrossProfit = roundCurrency(grossProfit);
  const netProfit = roundCurrency(roundedGrossProfit - additionalExpenses);

  return {
    totalProducedQuantity,
    totalSoldQuantity,
    totalUnsoldQuantity,
    totalDiscardedQuantity,
    totalRemainingUnsoldQuantity,
    totalProductionCost: roundCurrency(totalProductionCost),
    totalRevenue: roundCurrency(totalRevenue),
    totalCostOfSoldItems: roundCurrency(totalCostOfSoldItems),
    grossProfit: roundedGrossProfit,
    additionalExpenses,
    netProfit,
    totalWastageCost: roundCurrency(totalWastageCost),
    totalRemainingUnsoldValue: roundCurrency(totalRemainingUnsoldValue),
    totalUnsoldInventoryValue: roundCurrency(totalUnsoldInventoryValue),
    entryCount: entries.length,
    expenseCount: expenses.length,
  };
}

export function buildItemBreakdown(
  entries: Array<{
    foodItemId: number | null;
    itemNameSnapshot: string;
    categorySnapshot: string;
    producedQuantity: number;
    soldQuantity: number;
    discardedQuantity: number;
    unitProductionCost: number;
    unitSellingPrice: number;
  }>
): ItemBreakdownRow[] {
  const map = new Map<
    string,
    {
      foodItemId: number | null;
      itemName: string;
      category: string;
      totalProduced: number;
      totalSold: number;
      totalUnsold: number;
      totalDiscarded: number;
      totalRemainingUnsold: number;
      totalRevenue: number;
      totalProductionCost: number;
      totalCostOfSoldItems: number;
      grossProfit: number;
      wastageCost: number;
    }
  >();

  for (const entry of entries) {
    const key = entry.foodItemId
      ? `item-${entry.foodItemId}`
      : `snapshot-${entry.itemNameSnapshot}`;
    const m = calculateEntryMetrics(entry);
    const existing = map.get(key) ?? {
      foodItemId: entry.foodItemId,
      itemName: entry.itemNameSnapshot,
      category: entry.categorySnapshot,
      totalProduced: 0,
      totalSold: 0,
      totalUnsold: 0,
      totalDiscarded: 0,
      totalRemainingUnsold: 0,
      totalRevenue: 0,
      totalProductionCost: 0,
      totalCostOfSoldItems: 0,
      grossProfit: 0,
      wastageCost: 0,
    };

    const cappedDiscarded = Math.min(
      m.unsoldQuantity,
      Math.max(0, Math.trunc(entry.discardedQuantity ?? 0))
    );

    existing.totalProduced += Math.max(0, Math.trunc(entry.producedQuantity));
    existing.totalSold += Math.max(0, Math.trunc(entry.soldQuantity));
    existing.totalUnsold += m.unsoldQuantity;
    existing.totalDiscarded += cappedDiscarded;
    existing.totalRemainingUnsold += m.remainingUnsoldQuantity;
    existing.totalRevenue = roundCurrency(existing.totalRevenue + m.totalRevenue);
    existing.totalProductionCost = roundCurrency(
      existing.totalProductionCost + m.totalProductionCost
    );
    existing.totalCostOfSoldItems = roundCurrency(
      existing.totalCostOfSoldItems + m.costOfGoodsSold
    );
    existing.grossProfit = roundCurrency(existing.grossProfit + m.grossProfit);
    existing.wastageCost = roundCurrency(existing.wastageCost + m.wastageCost);

    map.set(key, existing);
  }

  return Array.from(map.entries())
    .map(([key, row]) => ({
      key,
      ...row,
      avgUnitSellingPrice:
        row.totalSold > 0 ? roundCurrency(row.totalRevenue / row.totalSold) : 0,
      avgUnitProductionCost:
        row.totalProduced > 0
          ? roundCurrency(row.totalProductionCost / row.totalProduced)
          : 0,
    }))
    .sort((a, b) => b.totalSold - a.totalSold || b.totalRevenue - a.totalRevenue);
}
