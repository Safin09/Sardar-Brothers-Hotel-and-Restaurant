import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { roundCurrency } from "../../shared/finance.js";
import { getMonthBounds, isValidDateString } from "../lib/timezone.js";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "../../shared/types.js";

const router = Router();

const expenseSchema = z.object({
  title: z.string().trim().min(1, "Expense name is required").max(140),
  category: z.enum(EXPENSE_CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(100000000),
  date: z
    .string()
    .refine(isValidDateString, "Invalid date format (expected YYYY-MM-DD)"),
  notes: z.string().trim().max(500).optional().nullable(),
});

router.get("/", async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    const date =
      typeof req.query.date === "string" && isValidDateString(req.query.date)
        ? req.query.date
        : "";
    const from =
      typeof req.query.from === "string" && isValidDateString(req.query.from)
        ? req.query.from
        : "";
    const to =
      typeof req.query.to === "string" && isValidDateString(req.query.to)
        ? req.query.to
        : "";
    const monthParam = req.query.month ? Number(req.query.month) : 0;
    const yearParam = req.query.year ? Number(req.query.year) : 0;

    const where: Record<string, unknown> = {};
    if (category && category !== "ALL") {
      where.category = category;
    }

    if (date) {
      where.date = date;
    } else if (from || to) {
      where.date = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    } else if (yearParam >= 2000 && yearParam <= 2100) {
      if (monthParam >= 1 && monthParam <= 12) {
        const bounds = getMonthBounds(yearParam, monthParam);
        where.date = { gte: bounds.from, lte: bounds.to };
      } else {
        where.date = { gte: `${yearParam}-01-01`, lte: `${yearParam}-12-31` };
      }
    }

    let items = await prisma.expense.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.notes?.toLowerCase().includes(q) ?? false)
      );
    }

    const totalAmount = roundCurrency(
      items.reduce((sum, e) => sum + e.amount, 0)
    );

    const categoryTotalsMap = new Map<ExpenseCategory, number>();
    for (const exp of items) {
      const cat = exp.category as ExpenseCategory;
      categoryTotalsMap.set(
        cat,
        roundCurrency((categoryTotalsMap.get(cat) ?? 0) + exp.amount)
      );
    }

    res.json({
      items: items.map((e) => ({
        ...e,
        amount: roundCurrency(e.amount),
        category: e.category as ExpenseCategory,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
      totalAmount,
      count: items.length,
      categoryBreakdown: Array.from(categoryTotalsMap.entries()).map(
        ([cat, amount]) => ({ category: cat, amount })
      ),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const created = await prisma.expense.create({
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        amount: roundCurrency(parsed.data.amount),
        date: parsed.data.date,
        notes: parsed.data.notes || null,
        isDemo: false,
      },
    });

    res.status(201).json({
      ...created,
      amount: roundCurrency(created.amount),
      category: created.category as ExpenseCategory,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid expense ID" });
      return;
    }
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Expense not found" });
      return;
    }

    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        amount: roundCurrency(parsed.data.amount),
        date: parsed.data.date,
        notes: parsed.data.notes || null,
        isDemo: false,
      },
    });

    res.json({
      ...updated,
      amount: roundCurrency(updated.amount),
      category: updated.category as ExpenseCategory,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid expense ID" });
      return;
    }
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Expense not found" });
      return;
    }
    await prisma.expense.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
