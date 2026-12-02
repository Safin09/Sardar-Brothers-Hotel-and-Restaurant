import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  aggregateFinancialSummary,
  calculateExpectedProfitPerUnit,
  enrichDailyEntry,
  roundCurrency,
} from "../../shared/finance.js";
import { getTodayDhaka, isValidDateString } from "../lib/timezone.js";

const router = Router();

const entryPayloadSchema = z
  .object({
    id: z.number().int().positive().optional(),
    foodItemId: z.number().int().positive(),
    date: z
      .string()
      .refine(isValidDateString, "Invalid date format (expected YYYY-MM-DD)"),
    producedQuantity: z.coerce.number().int().min(0).max(1000000),
    soldQuantity: z.coerce.number().int().min(0).max(1000000),
    discardedQuantity: z.coerce.number().int().min(0).max(1000000).default(0),
    allowOversellOverride: z.boolean().default(false),
    unitProductionCost: z.coerce.number().min(0).max(1000000).optional(),
    unitSellingPrice: z.coerce.number().min(0).max(1000000).optional(),
    batchLabel: z.string().trim().max(80).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.allowOversellOverride && data.soldQuantity > data.producedQuantity) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["soldQuantity"],
        message: "Sold quantity cannot exceed produced quantity without override",
      });
    }
    const maxDiscard = Math.max(0, data.producedQuantity - data.soldQuantity);
    if (data.discardedQuantity > maxDiscard) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discardedQuantity"],
        message: "Discarded quantity cannot exceed unsold quantity",
      });
    }
  });

const batchSaveSchema = z.object({
  date: z
    .string()
    .refine(isValidDateString, "Invalid date format (expected YYYY-MM-DD)"),
  rows: z.array(
    z
      .object({
        id: z.number().int().positive().optional().nullable(),
        foodItemId: z.number().int().positive(),
        producedQuantity: z.coerce.number().int().min(0).max(1000000),
        soldQuantity: z.coerce.number().int().min(0).max(1000000),
        discardedQuantity: z.coerce.number().int().min(0).max(1000000).default(0),
        allowOversellOverride: z.boolean().default(false),
        unitProductionCost: z.coerce.number().min(0).max(1000000).optional(),
        unitSellingPrice: z.coerce.number().min(0).max(1000000).optional(),
        batchLabel: z.string().trim().max(80).optional().nullable(),
        notes: z.string().trim().max(500).optional().nullable(),
      })
      .superRefine((row, ctx) => {
        if (!row.allowOversellOverride && row.soldQuantity > row.producedQuantity) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["soldQuantity"],
            message:
              "Sold quantity cannot exceed produced quantity without override",
          });
        }
        const maxDiscard = Math.max(0, row.producedQuantity - row.soldQuantity);
        if (row.discardedQuantity > maxDiscard) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["discardedQuantity"],
            message: "Discarded quantity cannot exceed unsold quantity",
          });
        }
      })
  ),
});

router.get("/", async (req, res, next) => {
  try {
    const requestedDate =
      typeof req.query.date === "string" && isValidDateString(req.query.date)
        ? req.query.date
        : getTodayDhaka();

    const [entries, expenses, foodItems] = await Promise.all([
      prisma.dailyEntry.findMany({
        where: { date: requestedDate },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
      prisma.expense.findMany({ where: { date: requestedDate } }),
      prisma.foodItem.findMany({
        orderBy: [{ status: "asc" }, { name: "asc" }],
      }),
    ]);

    const enrichedEntries = entries.map(enrichDailyEntry);
    const summary = aggregateFinancialSummary(entries, expenses);

    res.json({
      date: requestedDate,
      entries: enrichedEntries,
      summary,
      foodItems: foodItems.map((it) => ({
        ...it,
        productionCost: roundCurrency(it.productionCost),
        sellingPrice: roundCurrency(it.sellingPrice),
        expectedProfitPerUnit: calculateExpectedProfitPerUnit(
          it.sellingPrice,
          it.productionCost
        ),
        createdAt: it.createdAt.toISOString(),
        updatedAt: it.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/batch", async (req, res, next) => {
  try {
    const parsed = batchSaveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten(),
      });
      return;
    }

    const { date, rows } = parsed.data;
    const itemIds = Array.from(new Set(rows.map((r) => r.foodItemId)));
    const foodItems = await prisma.foodItem.findMany({
      where: { id: { in: itemIds } },
    });
    const itemMap = new Map(foodItems.map((it) => [it.id, it]));

    for (const row of rows) {
      if (!itemMap.has(row.foodItemId)) {
        res.status(404).json({
          error: `Food item #${row.foodItemId} not found`,
        });
        return;
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const row of rows) {
        const item = itemMap.get(row.foodItemId)!;

        // If row has an explicit ID, update that exact entry without duplicating
        if (row.id) {
          const existing = await tx.dailyEntry.findUnique({
            where: { id: row.id },
          });
          if (existing && existing.date === date) {
            const updated = await tx.dailyEntry.update({
              where: { id: row.id },
              data: {
                producedQuantity: row.producedQuantity,
                soldQuantity: row.soldQuantity,
                discardedQuantity: row.discardedQuantity,
                allowOversellOverride: row.allowOversellOverride,
                unitProductionCost: roundCurrency(
                  row.unitProductionCost ?? existing.unitProductionCost
                ),
                unitSellingPrice: roundCurrency(
                  row.unitSellingPrice ?? existing.unitSellingPrice
                ),
                batchLabel: row.batchLabel ?? existing.batchLabel,
                notes: row.notes !== undefined ? row.notes || null : existing.notes,
                isDemo: false,
              },
            });
            results.push(updated);
            continue;
          }
        }

        // Skip empty new rows
        if (
          row.producedQuantity === 0 &&
          row.soldQuantity === 0 &&
          row.discardedQuantity === 0
        ) {
          continue;
        }

        // Prevent accidental duplicate primary entry if user creates without id on same date & no batchLabel
        const existingPrimary = !row.batchLabel
          ? await tx.dailyEntry.findFirst({
              where: {
                date,
                foodItemId: row.foodItemId,
                batchLabel: null,
              },
            })
          : null;

        if (existingPrimary) {
          const updated = await tx.dailyEntry.update({
            where: { id: existingPrimary.id },
            data: {
              producedQuantity: row.producedQuantity,
              soldQuantity: row.soldQuantity,
              discardedQuantity: row.discardedQuantity,
              allowOversellOverride: row.allowOversellOverride,
              unitProductionCost: roundCurrency(
                row.unitProductionCost ?? existingPrimary.unitProductionCost
              ),
              unitSellingPrice: roundCurrency(
                row.unitSellingPrice ?? existingPrimary.unitSellingPrice
              ),
              notes: row.notes !== undefined ? row.notes || null : existingPrimary.notes,
              isDemo: false,
            },
          });
          results.push(updated);
        } else {
          const created = await tx.dailyEntry.create({
            data: {
              date,
              foodItemId: item.id,
              itemNameSnapshot: item.name,
              categorySnapshot: item.category,
              unitProductionCost: roundCurrency(
                row.unitProductionCost ?? item.productionCost
              ),
              unitSellingPrice: roundCurrency(
                row.unitSellingPrice ?? item.sellingPrice
              ),
              producedQuantity: row.producedQuantity,
              soldQuantity: row.soldQuantity,
              discardedQuantity: row.discardedQuantity,
              allowOversellOverride: row.allowOversellOverride,
              batchLabel: row.batchLabel || null,
              notes: row.notes || null,
              isDemo: false,
            },
          });
          results.push(created);
        }
      }
      return results;
    });

    res.json({
      date,
      entries: saved.map(enrichDailyEntry),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = entryPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const data = parsed.data;
    const item = await prisma.foodItem.findUnique({
      where: { id: data.foodItemId },
    });
    if (!item) {
      res.status(404).json({ error: "Food item not found" });
      return;
    }

    const created = await prisma.dailyEntry.create({
      data: {
        date: data.date,
        foodItemId: item.id,
        itemNameSnapshot: item.name,
        categorySnapshot: item.category,
        unitProductionCost: roundCurrency(
          data.unitProductionCost ?? item.productionCost
        ),
        unitSellingPrice: roundCurrency(
          data.unitSellingPrice ?? item.sellingPrice
        ),
        producedQuantity: data.producedQuantity,
        soldQuantity: data.soldQuantity,
        discardedQuantity: data.discardedQuantity,
        allowOversellOverride: data.allowOversellOverride,
        batchLabel: data.batchLabel || null,
        notes: data.notes || null,
        isDemo: false,
      },
    });

    res.status(201).json(enrichDailyEntry(created));
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid entry ID" });
      return;
    }

    const existing = await prisma.dailyEntry.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Daily entry not found" });
      return;
    }

    const editSchema = z
      .object({
        date: z
          .string()
          .refine(isValidDateString, "Invalid date format")
          .optional(),
        producedQuantity: z.coerce.number().int().min(0).max(1000000),
        soldQuantity: z.coerce.number().int().min(0).max(1000000),
        discardedQuantity: z.coerce.number().int().min(0).max(1000000).default(0),
        allowOversellOverride: z.boolean().default(false),
        unitProductionCost: z.coerce.number().min(0).max(1000000).optional(),
        unitSellingPrice: z.coerce.number().min(0).max(1000000).optional(),
        batchLabel: z.string().trim().max(80).optional().nullable(),
        notes: z.string().trim().max(500).optional().nullable(),
      })
      .superRefine((d, ctx) => {
        if (!d.allowOversellOverride && d.soldQuantity > d.producedQuantity) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["soldQuantity"],
            message:
              "Sold quantity cannot exceed produced quantity without override",
          });
        }
        const maxDiscard = Math.max(0, d.producedQuantity - d.soldQuantity);
        if (d.discardedQuantity > maxDiscard) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["discardedQuantity"],
            message: "Discarded quantity cannot exceed unsold quantity",
          });
        }
      });

    const parsed = editSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const d = parsed.data;
    const updated = await prisma.dailyEntry.update({
      where: { id },
      data: {
        date: d.date ?? existing.date,
        producedQuantity: d.producedQuantity,
        soldQuantity: d.soldQuantity,
        discardedQuantity: d.discardedQuantity,
        allowOversellOverride: d.allowOversellOverride,
        unitProductionCost: roundCurrency(
          d.unitProductionCost ?? existing.unitProductionCost
        ),
        unitSellingPrice: roundCurrency(
          d.unitSellingPrice ?? existing.unitSellingPrice
        ),
        batchLabel: d.batchLabel !== undefined ? d.batchLabel || null : existing.batchLabel,
        notes: d.notes !== undefined ? d.notes || null : existing.notes,
        isDemo: false,
      },
    });

    res.json(enrichDailyEntry(updated));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid entry ID" });
      return;
    }
    const existing = await prisma.dailyEntry.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Daily entry not found" });
      return;
    }

    await prisma.dailyEntry.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
