import { describe, expect, it } from "vitest";
import {
  aggregateFinancialSummary,
  buildItemBreakdown,
  calculateEntryMetrics,
  calculateExpectedProfitPerUnit,
  roundCurrency,
} from "../shared/finance.js";
import {
  getMonthBounds,
  getTodayDhaka,
  resolveDashboardRange,
} from "../server/lib/timezone.js";

describe("Financial Calculations (Section 4 & 12)", () => {
  it("computes the exact Section 12 Chicken Samosa example accurately", () => {
    // 100 Chicken Samosas produced, cost 15, selling price 25, 80 sold
    const metrics = calculateEntryMetrics({
      producedQuantity: 100,
      soldQuantity: 80,
      discardedQuantity: 0,
      unitProductionCost: 15,
      unitSellingPrice: 25,
    });

    expect(metrics.totalProductionCost).toBe(1500);
    expect(metrics.totalRevenue).toBe(2000);
    expect(metrics.costOfGoodsSold).toBe(1200);
    expect(metrics.grossProfit).toBe(800);
    expect(metrics.unsoldQuantity).toBe(20);
    expect(metrics.unsoldInventoryValue).toBe(300);
    expect(metrics.remainingUnsoldQuantity).toBe(20);
    expect(metrics.remainingUnsoldValue).toBe(300);
    expect(metrics.wastageCost).toBe(0);
  });

  it("tracks discarded wastage separately from remaining unsold inventory", () => {
    const metrics = calculateEntryMetrics({
      producedQuantity: 100,
      soldQuantity: 80,
      discardedQuantity: 5,
      unitProductionCost: 15,
      unitSellingPrice: 25,
    });

    expect(metrics.unsoldQuantity).toBe(20);
    expect(metrics.remainingUnsoldQuantity).toBe(15);
    expect(metrics.wastageCost).toBe(75);
    expect(metrics.remainingUnsoldValue).toBe(225);
    expect(metrics.unsoldInventoryValue).toBe(300);
    expect(metrics.grossProfit).toBe(800);
  });

  it("calculates net profit = gross profit - additional expenses without double counting production cost", () => {
    const summary = aggregateFinancialSummary(
      [
        {
          producedQuantity: 100,
          soldQuantity: 80,
          discardedQuantity: 5,
          unitProductionCost: 15,
          unitSellingPrice: 25,
        },
        {
          producedQuantity: 150,
          soldQuantity: 120,
          discardedQuantity: 0,
          unitProductionCost: 8,
          unitSellingPrice: 15,
        },
      ],
      [{ amount: 500 }, { amount: 200 }]
    );

    // Item 1: Rev=2000, COGS=1200, Gross=800, ProdCost=1500
    // Item 2: Rev=1800, COGS=960, Gross=840, ProdCost=1200
    expect(summary.totalRevenue).toBe(3800);
    expect(summary.totalCostOfSoldItems).toBe(2160);
    expect(summary.totalProductionCost).toBe(2700);
    expect(summary.grossProfit).toBe(1640);
    expect(summary.additionalExpenses).toBe(700);
    expect(summary.netProfit).toBe(940);
  });

  it("calculates expected profit per unit and avoids float noise", () => {
    expect(calculateExpectedProfitPerUnit(25.3, 15.1)).toBe(10.2);
    expect(roundCurrency(10.125)).toBe(10.13);
  });

  it("builds dynamic item-wise breakdown across differing historical unit prices", () => {
    const breakdown = buildItemBreakdown([
      {
        foodItemId: 1,
        itemNameSnapshot: "Chicken Samosa",
        categorySnapshot: "Snacks",
        producedQuantity: 100,
        soldQuantity: 80,
        discardedQuantity: 0,
        unitProductionCost: 15,
        unitSellingPrice: 25,
      },
      {
        foodItemId: 1,
        itemNameSnapshot: "Chicken Samosa",
        categorySnapshot: "Snacks",
        producedQuantity: 50,
        soldQuantity: 50,
        discardedQuantity: 0,
        unitProductionCost: 18,
        unitSellingPrice: 30,
      },
    ]);

    expect(breakdown).toHaveLength(1);
    expect(breakdown[0].totalProduced).toBe(150);
    expect(breakdown[0].totalSold).toBe(130);
    expect(breakdown[0].totalRevenue).toBe(2000 + 1500);
    expect(breakdown[0].totalProductionCost).toBe(1500 + 900);
    expect(breakdown[0].totalCostOfSoldItems).toBe(1200 + 900);
    expect(breakdown[0].grossProfit).toBe(3500 - 2100);
  });
});

describe("Asia/Dhaka Timezone Helpers", () => {
  it("computes Asia/Dhaka date accurately across UTC midnight boundary", () => {
    // 2026-12-01T20:00:00Z is 2026-12-02 02:00:00 in Asia/Dhaka (UTC+6)
    const utcEvening = new Date("2026-12-01T20:00:00Z");
    expect(getTodayDhaka(utcEvening)).toBe("2026-12-02");

    const bounds = getMonthBounds(2026, 2);
    expect(bounds.from).toBe("2026-02-01");
    expect(bounds.to).toBe("2026-02-28");

    const range7 = resolveDashboardRange("last_7_days", undefined, undefined, utcEvening);
    expect(range7.to).toBe("2026-12-02");
    expect(range7.from).toBe("2026-11-26");
  });
});
