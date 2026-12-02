import type { PrismaClient } from "@prisma/client";
import {
  aggregateFinancialSummary,
  buildItemBreakdown,
  calculateEntryMetrics,
  roundCurrency,
} from "../../shared/finance.js";
import type {
  DashboardPreset,
  DashboardSummaryResponse,
  ExpenseCategory,
  MonthlyReportResponse,
  PeriodReportResponse,
  YearlyReportResponse,
} from "../../shared/types.js";
import {
  addDays,
  enumerateDates,
  getMonthBounds,
  getYearBounds,
  resolveDashboardRange,
} from "../lib/timezone.js";

function buildDailySeriesFromData(
  dates: string[],
  entries: Array<{
    date: string;
    producedQuantity: number;
    soldQuantity: number;
    discardedQuantity: number;
    unitProductionCost: number;
    unitSellingPrice: number;
  }>,
  expenses: Array<{ date: string; amount: number }>
) {
  const byDate = new Map<
    string,
    {
      revenue: number;
      productionCost: number;
      costOfSoldItems: number;
      grossProfit: number;
      expenses: number;
      soldQuantity: number;
      producedQuantity: number;
    }
  >();

  for (const d of dates) {
    byDate.set(d, {
      revenue: 0,
      productionCost: 0,
      costOfSoldItems: 0,
      grossProfit: 0,
      expenses: 0,
      soldQuantity: 0,
      producedQuantity: 0,
    });
  }

  for (const entry of entries) {
    const existing = byDate.get(entry.date) ?? {
      revenue: 0,
      productionCost: 0,
      costOfSoldItems: 0,
      grossProfit: 0,
      expenses: 0,
      soldQuantity: 0,
      producedQuantity: 0,
    };
    const m = calculateEntryMetrics(entry);
    existing.revenue = roundCurrency(existing.revenue + m.totalRevenue);
    existing.productionCost = roundCurrency(
      existing.productionCost + m.totalProductionCost
    );
    existing.costOfSoldItems = roundCurrency(
      existing.costOfSoldItems + m.costOfGoodsSold
    );
    existing.grossProfit = roundCurrency(existing.grossProfit + m.grossProfit);
    existing.soldQuantity += Math.max(0, Math.trunc(entry.soldQuantity));
    existing.producedQuantity += Math.max(0, Math.trunc(entry.producedQuantity));
    byDate.set(entry.date, existing);
  }

  for (const exp of expenses) {
    const existing = byDate.get(exp.date) ?? {
      revenue: 0,
      productionCost: 0,
      costOfSoldItems: 0,
      grossProfit: 0,
      expenses: 0,
      soldQuantity: 0,
      producedQuantity: 0,
    };
    existing.expenses = roundCurrency(existing.expenses + Math.max(0, exp.amount));
    byDate.set(exp.date, existing);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, row]) => ({
      date,
      ...row,
      netProfit: roundCurrency(row.grossProfit - row.expenses),
    }));
}

function buildExpenseBreakdown(
  expenses: Array<{ category: string; amount: number }>
) {
  const map = new Map<ExpenseCategory, { amount: number; count: number }>();
  for (const exp of expenses) {
    const cat = exp.category as ExpenseCategory;
    const prev = map.get(cat) ?? { amount: 0, count: 0 };
    map.set(cat, {
      amount: roundCurrency(prev.amount + Math.max(0, exp.amount)),
      count: prev.count + 1,
    });
  }
  return Array.from(map.entries())
    .map(([category, val]) => ({ category, ...val }))
    .sort((a, b) => b.amount - a.amount);
}

export async function getDashboardSummary(
  prisma: PrismaClient,
  preset: DashboardPreset,
  customFrom?: string,
  customTo?: string
): Promise<DashboardSummaryResponse> {
  const range = resolveDashboardRange(preset, customFrom, customTo);
  const monthBounds = getMonthBounds(range.year, range.month);
  const yearBounds = getYearBounds(range.year);

  const isSingleDay = range.from === range.to;
  const trendFrom = isSingleDay ? addDays(range.to, -6) : range.from;
  const trendTo = range.to;

  const [
    periodEntries,
    periodExpenses,
    todayEntries,
    todayExpenses,
    monthEntries,
    monthExpenses,
    yearEntries,
    yearExpenses,
    trendEntries,
    trendExpenses,
  ] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { date: { gte: range.from, lte: range.to } },
    }),
    prisma.expense.findMany({
      where: { date: { gte: range.from, lte: range.to } },
    }),
    prisma.dailyEntry.findMany({ where: { date: range.today } }),
    prisma.expense.findMany({ where: { date: range.today } }),
    prisma.dailyEntry.findMany({
      where: { date: { gte: monthBounds.from, lte: monthBounds.to } },
    }),
    prisma.expense.findMany({
      where: { date: { gte: monthBounds.from, lte: monthBounds.to } },
    }),
    prisma.dailyEntry.findMany({
      where: { date: { gte: yearBounds.from, lte: yearBounds.to } },
    }),
    prisma.expense.findMany({
      where: { date: { gte: yearBounds.from, lte: yearBounds.to } },
    }),
    prisma.dailyEntry.findMany({
      where: { date: { gte: trendFrom, lte: trendTo } },
    }),
    prisma.expense.findMany({
      where: { date: { gte: trendFrom, lte: trendTo } },
    }),
  ]);

  const periodTotals = aggregateFinancialSummary(periodEntries, periodExpenses);
  const todayTotals = aggregateFinancialSummary(todayEntries, todayExpenses);
  const monthlyTotals = aggregateFinancialSummary(monthEntries, monthExpenses);
  const yearlyTotals = aggregateFinancialSummary(yearEntries, yearExpenses);

  const allTrendDates = enumerateDates(trendFrom, trendTo, 92);
  const dailyTrend =
    allTrendDates.length > 0 && allTrendDates.length < 92
      ? buildDailySeriesFromData(allTrendDates, trendEntries, trendExpenses)
      : buildDailySeriesFromData([], trendEntries, trendExpenses);

  const monthlyComparison = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const prefix = `${range.year}-${String(m).padStart(2, "0")}-`;
    const mEntries = yearEntries.filter((e) => e.date.startsWith(prefix));
    const mExpenses = yearExpenses.filter((e) => e.date.startsWith(prefix));
    const summary = aggregateFinancialSummary(mEntries, mExpenses);
    return {
      month: m,
      revenue: summary.totalRevenue,
      productionCost: summary.totalProductionCost,
      costOfSoldItems: summary.totalCostOfSoldItems,
      grossProfit: summary.grossProfit,
      expenses: summary.additionalExpenses,
      netProfit: summary.netProfit,
    };
  });

  const bestSellingItems = buildItemBreakdown(periodEntries).slice(0, 8);

  return {
    preset,
    range,
    periodTotals,
    todayTotals,
    monthlyTotals,
    yearlyTotals,
    dailyTrend,
    monthlyComparison,
    bestSellingItems,
  };
}

export async function getMonthlyReport(
  prisma: PrismaClient,
  year: number,
  month: number
): Promise<MonthlyReportResponse> {
  const bounds = getMonthBounds(year, month);
  const [entries, expenses] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { date: { gte: bounds.from, lte: bounds.to } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
    prisma.expense.findMany({
      where: { date: { gte: bounds.from, lte: bounds.to } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
  ]);

  const totals = aggregateFinancialSummary(entries, expenses);
  const itemBreakdown = buildItemBreakdown(entries);
  const expenseBreakdown = buildExpenseBreakdown(expenses);
  const dates = enumerateDates(bounds.from, bounds.to);
  const dailySeries = buildDailySeriesFromData(dates, entries, expenses).map(
    ({
      date,
      revenue,
      productionCost,
      costOfSoldItems,
      grossProfit,
      expenses: dayExpenses,
      netProfit,
      soldQuantity,
    }) => ({
      date,
      revenue,
      productionCost,
      costOfSoldItems,
      grossProfit,
      expenses: dayExpenses,
      netProfit,
      soldQuantity,
    })
  );

  return {
    year,
    month,
    from: bounds.from,
    to: bounds.to,
    totals,
    itemBreakdown,
    expenseBreakdown,
    dailySeries,
  };
}

export async function getYearlyReport(
  prisma: PrismaClient,
  year: number
): Promise<YearlyReportResponse> {
  const bounds = getYearBounds(year);
  const [entries, expenses] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { date: { gte: bounds.from, lte: bounds.to } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
    prisma.expense.findMany({
      where: { date: { gte: bounds.from, lte: bounds.to } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
  ]);

  const totals = aggregateFinancialSummary(entries, expenses);
  const itemBreakdown = buildItemBreakdown(entries);
  const expenseBreakdown = buildExpenseBreakdown(expenses);

  const months = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const prefix = `${year}-${String(m).padStart(2, "0")}-`;
    const mEntries = entries.filter((e) => e.date.startsWith(prefix));
    const mExpenses = expenses.filter((e) => e.date.startsWith(prefix));
    const s = aggregateFinancialSummary(mEntries, mExpenses);
    return {
      month: m,
      totalProducedQuantity: s.totalProducedQuantity,
      totalSoldQuantity: s.totalSoldQuantity,
      totalUnsoldQuantity: s.totalUnsoldQuantity,
      totalDiscardedQuantity: s.totalDiscardedQuantity,
      revenue: s.totalRevenue,
      productionCost: s.totalProductionCost,
      costOfSoldItems: s.totalCostOfSoldItems,
      grossProfit: s.grossProfit,
      expenses: s.additionalExpenses,
      netProfit: s.netProfit,
    };
  });

  return {
    year,
    totals,
    months,
    itemBreakdown,
    expenseBreakdown,
  };
}

export async function getPeriodReport(
  prisma: PrismaClient,
  preset: DashboardPreset,
  customFrom?: string,
  customTo?: string
): Promise<PeriodReportResponse> {
  const range = resolveDashboardRange(preset, customFrom, customTo);
  const [entries, expenses] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { date: { gte: range.from, lte: range.to } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
    prisma.expense.findMany({
      where: { date: { gte: range.from, lte: range.to } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
  ]);

  const totals = aggregateFinancialSummary(entries, expenses);
  const itemBreakdown = buildItemBreakdown(entries);
  const expenseBreakdown = buildExpenseBreakdown(expenses);
  const allDates = enumerateDates(range.from, range.to, 95);
  const dailySeries =
    allDates.length > 0 && allDates.length < 95
      ? buildDailySeriesFromData(allDates, entries, expenses)
      : buildDailySeriesFromData([], entries, expenses);

  return {
    preset,
    from: range.from,
    to: range.to,
    totals,
    itemBreakdown,
    expenseBreakdown,
    dailySeries: dailySeries.map(
      ({
        date,
        revenue,
        productionCost,
        costOfSoldItems,
        grossProfit,
        expenses: dayExpenses,
        netProfit,
        soldQuantity,
      }) => ({
        date,
        revenue,
        productionCost,
        costOfSoldItems,
        grossProfit,
        expenses: dayExpenses,
        netProfit,
        soldQuantity,
      })
    ),
  };
}
