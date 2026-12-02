import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import {
  aggregateFinancialSummary,
  enrichDailyEntry,
} from "../../shared/finance.js";
import { getMonthBounds, isValidDateString } from "../lib/timezone.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const date =
      typeof req.query.date === "string" && isValidDateString(req.query.date)
        ? req.query.date
        : "";
    const monthParam = req.query.month ? Number(req.query.month) : 0;
    const yearParam = req.query.year ? Number(req.query.year) : 0;
    const foodItemId = req.query.foodItemId ? Number(req.query.foodItemId) : 0;
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize ?? 25) || 25));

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

    if (foodItemId > 0) {
      where.foodItemId = foodItemId;
    }

    let allMatched = await prisma.dailyEntry.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });

    if (search) {
      const q = search.toLowerCase();
      allMatched = allMatched.filter(
        (e) =>
          e.itemNameSnapshot.toLowerCase().includes(q) ||
          e.categorySnapshot.toLowerCase().includes(q) ||
          (e.batchLabel?.toLowerCase().includes(q) ?? false) ||
          (e.notes?.toLowerCase().includes(q) ?? false)
      );
    }

    const total = allMatched.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const paged = allMatched.slice(
      (safePage - 1) * pageSize,
      safePage * pageSize
    );

    const totals = aggregateFinancialSummary(allMatched, []);

    res.json({
      items: paged.map(enrichDailyEntry),
      totals,
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid transaction ID" });
      return;
    }
    const entry = await prisma.dailyEntry.findUnique({ where: { id } });
    if (!entry) {
      res.status(404).json({ error: "Transaction not found" });
      return;
    }
    res.json(enrichDailyEntry(entry));
  } catch (err) {
    next(err);
  }
});

export default router;
