import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  getMonthlyReport,
  getPeriodReport,
  getYearlyReport,
} from "../services/analytics.js";
import {
  getCurrentDhakaYearMonth,
  getMonthBounds,
  isValidDateString,
} from "../lib/timezone.js";
import { enrichDailyEntry } from "../../shared/finance.js";
import type { DashboardPreset } from "../../shared/types.js";

const router = Router();

const periodPresetSchema = z.enum([
  "today",
  "yesterday",
  "this_week",
  "last_7_days",
  "this_month",
  "last_month",
  "this_year",
  "custom",
]);

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

router.get("/period", async (req, res, next) => {
  try {
    const parsedPreset = periodPresetSchema.safeParse(
      typeof req.query.preset === "string" ? req.query.preset : "today"
    );
    const preset: DashboardPreset = parsedPreset.success
      ? parsedPreset.data
      : "today";
    const from =
      typeof req.query.from === "string" ? req.query.from : undefined;
    const to = typeof req.query.to === "string" ? req.query.to : undefined;
    const report = await getPeriodReport(prisma, preset, from, to);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

router.get("/period/csv", async (req, res, next) => {
  try {
    const parsedPreset = periodPresetSchema.safeParse(
      typeof req.query.preset === "string" ? req.query.preset : "today"
    );
    const preset: DashboardPreset = parsedPreset.success
      ? parsedPreset.data
      : "today";
    const from =
      typeof req.query.from === "string" ? req.query.from : undefined;
    const to = typeof req.query.to === "string" ? req.query.to : undefined;
    const report = await getPeriodReport(prisma, preset, from, to);

    const headers = [
      "Food Item",
      "Category",
      "Total Produced",
      "Total Sold",
      "Remaining / Unsold",
      "Wasted / Discarded",
      "Production Cost (BDT)",
      "Cost of Sold Food (BDT)",
      "Money Earned / Revenue (BDT)",
      "Profit Before Expenses (BDT)",
    ];

    const rows = report.itemBreakdown.map((item) => [
      item.itemName,
      item.category,
      item.totalProduced,
      item.totalSold,
      item.totalUnsold,
      item.totalDiscarded,
      item.totalProductionCost,
      item.totalCostOfSoldItems,
      item.totalRevenue,
      item.grossProfit,
    ]);

    rows.push([]);
    rows.push(["PERIOD SUMMARY", `${report.from} to ${report.to}`]);
    rows.push(["Food Production Cost", report.totals.totalProductionCost]);
    rows.push(["Total Money Earned (Revenue)", report.totals.totalRevenue]);
    rows.push(["Cost of Sold Food", report.totals.totalCostOfSoldItems]);
    rows.push(["Profit Before Expenses (Gross)", report.totals.grossProfit]);
    rows.push(["Money Spent (Expenses)", report.totals.additionalExpenses]);
    rows.push(["Profit After Expenses (Net)", report.totals.netProfit]);

    const csv = toCsv(headers, rows);
    const filename = `report-${report.from}-to-${report.to}.csv`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get("/monthly", async (req, res, next) => {
  try {
    const now = getCurrentDhakaYearMonth();
    const year = Number(req.query.year) || now.year;
    const month = Number(req.query.month) || now.month;

    if (year < 2000 || year > 2100 || month < 1 || month > 12) {
      res.status(400).json({ error: "Invalid year or month" });
      return;
    }

    const report = await getMonthlyReport(prisma, year, month);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

router.get("/monthly/csv", async (req, res, next) => {
  try {
    const now = getCurrentDhakaYearMonth();
    const year = Number(req.query.year) || now.year;
    const month = Number(req.query.month) || now.month;
    const report = await getMonthlyReport(prisma, year, month);

    const headers = [
      "Food Item",
      "Category",
      "Total Produced",
      "Total Sold",
      "Total Unsold",
      "Discarded / Wastage",
      "Total Production Cost (BDT)",
      "Cost of Sold Items (BDT)",
      "Total Revenue (BDT)",
      "Gross Profit (BDT)",
    ];

    const rows = report.itemBreakdown.map((item) => [
      item.itemName,
      item.category,
      item.totalProduced,
      item.totalSold,
      item.totalUnsold,
      item.totalDiscarded,
      item.totalProductionCost,
      item.totalCostOfSoldItems,
      item.totalRevenue,
      item.grossProfit,
    ]);

    rows.push([]);
    rows.push(["MONTHLY SUMMARY", "", "", "", "", "", "", "", "", ""]);
    rows.push(["Total Production Cost", report.totals.totalProductionCost]);
    rows.push(["Total Revenue", report.totals.totalRevenue]);
    rows.push(["Cost of Sold Items (COGS)", report.totals.totalCostOfSoldItems]);
    rows.push(["Gross Profit", report.totals.grossProfit]);
    rows.push(["Additional Expenses", report.totals.additionalExpenses]);
    rows.push(["Net Profit", report.totals.netProfit]);

    const csv = toCsv(headers, rows);
    const filename = `monthly-report-${year}-${String(month).padStart(2, "0")}.csv`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get("/yearly", async (req, res, next) => {
  try {
    const now = getCurrentDhakaYearMonth();
    const year = Number(req.query.year) || now.year;
    if (year < 2000 || year > 2100) {
      res.status(400).json({ error: "Invalid year" });
      return;
    }
    const report = await getYearlyReport(prisma, year);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

router.get("/yearly/csv", async (req, res, next) => {
  try {
    const now = getCurrentDhakaYearMonth();
    const year = Number(req.query.year) || now.year;
    const report = await getYearlyReport(prisma, year);

    const monthNames = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];

    const headers = [
      "Month",
      "Produced Qty",
      "Sold Qty",
      "Unsold Qty",
      "Revenue (BDT)",
      "Production Cost (BDT)",
      "Cost of Sold Items (BDT)",
      "Gross Profit (BDT)",
      "Additional Expenses (BDT)",
      "Net Profit (BDT)",
    ];

    const rows = report.months.map((m) => [
      monthNames[m.month - 1],
      m.totalProducedQuantity,
      m.totalSoldQuantity,
      m.totalUnsoldQuantity,
      m.revenue,
      m.productionCost,
      m.costOfSoldItems,
      m.grossProfit,
      m.expenses,
      m.netProfit,
    ]);

    rows.push([
      "TOTAL",
      report.totals.totalProducedQuantity,
      report.totals.totalSoldQuantity,
      report.totals.totalUnsoldQuantity,
      report.totals.totalRevenue,
      report.totals.totalProductionCost,
      report.totals.totalCostOfSoldItems,
      report.totals.grossProfit,
      report.totals.additionalExpenses,
      report.totals.netProfit,
    ]);

    const csv = toCsv(headers, rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="yearly-report-${year}.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get("/transactions/csv", async (req, res, next) => {
  try {
    const date =
      typeof req.query.date === "string" && isValidDateString(req.query.date)
        ? req.query.date
        : "";
    const monthParam = req.query.month ? Number(req.query.month) : 0;
    const yearParam = req.query.year ? Number(req.query.year) : 0;
    const search =
      typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const where: Record<string, unknown> = {};
    if (date) {
      where.date = date;
    } else if (yearParam >= 2000 && yearParam <= 2100) {
      if (monthParam >= 1 && monthParam <= 12) {
        const bounds = getMonthBounds(yearParam, monthParam);
        where.date = { gte: bounds.from, lte: bounds.to };
      } else {
        where.date = { gte: `${yearParam}-01-01`, lte: `${yearParam}-12-31` };
      }
    }

    let entries = await prisma.dailyEntry.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });

    if (search) {
      entries = entries.filter(
        (e) =>
          e.itemNameSnapshot.toLowerCase().includes(search) ||
          e.categorySnapshot.toLowerCase().includes(search)
      );
    }

    const enriched = entries.map(enrichDailyEntry);
    const headers = [
      "ID",
      "Date",
      "Food Item",
      "Category",
      "Batch",
      "Produced Qty",
      "Sold Qty",
      "Unsold Qty",
      "Discarded Qty",
      "Unit Production Cost (BDT)",
      "Unit Selling Price (BDT)",
      "Total Production Cost (BDT)",
      "Cost of Sold Items (BDT)",
      "Sales Revenue (BDT)",
      "Gross Profit (BDT)",
      "Oversell Override",
      "Notes",
    ];

    const rows = enriched.map((e) => [
      e.id,
      e.date,
      e.itemNameSnapshot,
      e.categorySnapshot,
      e.batchLabel ?? "",
      e.producedQuantity,
      e.soldQuantity,
      e.unsoldQuantity,
      e.discardedQuantity,
      e.unitProductionCost,
      e.unitSellingPrice,
      e.totalProductionCost,
      e.costOfGoodsSold,
      e.totalRevenue,
      e.grossProfit,
      e.allowOversellOverride ? "Yes" : "No",
      e.notes ?? "",
    ]);

    const csv = toCsv(headers, rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="transactions-export.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get("/expenses/csv", async (req, res, next) => {
  try {
    const monthParam = req.query.month ? Number(req.query.month) : 0;
    const yearParam = req.query.year ? Number(req.query.year) : 0;
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";

    const where: Record<string, unknown> = {};
    if (category && category !== "ALL") {
      where.category = category;
    }
    if (yearParam >= 2000 && yearParam <= 2100) {
      if (monthParam >= 1 && monthParam <= 12) {
        const bounds = getMonthBounds(yearParam, monthParam);
        where.date = { gte: bounds.from, lte: bounds.to };
      } else {
        where.date = { gte: `${yearParam}-01-01`, lte: `${yearParam}-12-31` };
      }
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });

    const headers = ["ID", "Date", "Expense Name", "Category", "Amount (BDT)", "Notes"];
    const rows = expenses.map((e) => [
      e.id,
      e.date,
      e.title,
      e.category,
      e.amount,
      e.notes ?? "",
    ]);

    const csv = toCsv(headers, rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="expenses-export.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
