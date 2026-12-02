import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { calculateExpectedProfitPerUnit, roundCurrency } from "../../shared/finance.js";
import { removeUploadedFileByUrl, uploadFoodImage } from "../lib/upload.js";
import type { FoodItemDTO, FoodItemStatus } from "../../shared/types.js";

const router = Router();

const foodItemSchema = z.object({
  name: z.string().trim().min(1, "Food item name is required").max(120),
  category: z.string().trim().min(1, "Category is required").max(60),
  productionCost: z.coerce
    .number()
    .min(0, "Production cost must be 0 or greater")
    .max(1000000),
  sellingPrice: z.coerce
    .number()
    .min(0, "Selling price must be 0 or greater")
    .max(1000000),
  status: z.enum(["AVAILABLE", "UNAVAILABLE"]).default("AVAILABLE"),
  description: z.string().trim().max(500).optional().nullable(),
});

function toFoodItemDTO(item: {
  id: number;
  name: string;
  category: string;
  productionCost: number;
  sellingPrice: number;
  status: string;
  description: string | null;
  imageUrl: string | null;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}): FoodItemDTO {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    productionCost: roundCurrency(item.productionCost),
    sellingPrice: roundCurrency(item.sellingPrice),
    expectedProfitPerUnit: calculateExpectedProfitPerUnit(
      item.sellingPrice,
      item.productionCost
    ),
    status: item.status as FoodItemStatus,
    description: item.description,
    imageUrl: item.imageUrl,
    isDemo: item.isDemo,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

router.get("/", async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";

    const where: Record<string, unknown> = {};
    if (category && category !== "ALL") {
      where.category = category;
    }
    if (status === "AVAILABLE" || status === "UNAVAILABLE") {
      where.status = status;
    }

    let items = await prisma.foodItem.findMany({
      where,
      orderBy: [{ status: "asc" }, { name: "asc" }],
    });

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q) ||
          (it.description?.toLowerCase().includes(q) ?? false)
      );
    }

    const allCategoriesRows = await prisma.foodItem.findMany({
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    });

    res.json({
      items: items.map(toFoodItemDTO),
      categories: allCategoriesRows.map((c) => c.category),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", uploadFoodImage.single("image"), async (req, res, next) => {
  try {
    const parsed = foodItemSchema.safeParse(req.body);
    if (!parsed.success) {
      if (req.file) {
        removeUploadedFileByUrl(`/uploads/food-items/${req.file.filename}`);
      }
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const imageUrl = req.file
      ? `/uploads/food-items/${req.file.filename}`
      : null;

    const created = await prisma.foodItem.create({
      data: {
        name: parsed.data.name,
        category: parsed.data.category,
        productionCost: roundCurrency(parsed.data.productionCost),
        sellingPrice: roundCurrency(parsed.data.sellingPrice),
        status: parsed.data.status,
        description: parsed.data.description || null,
        imageUrl,
        isDemo: false,
      },
    });

    res.status(201).json(toFoodItemDTO(created));
  } catch (err) {
    next(err);
  }
});

router.put("/:id", uploadFoodImage.single("image"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid food item ID" });
      return;
    }

    const existing = await prisma.foodItem.findUnique({ where: { id } });
    if (!existing) {
      if (req.file) {
        removeUploadedFileByUrl(`/uploads/food-items/${req.file.filename}`);
      }
      res.status(404).json({ error: "Food item not found" });
      return;
    }

    const parsed = foodItemSchema.safeParse(req.body);
    if (!parsed.success) {
      if (req.file) {
        removeUploadedFileByUrl(`/uploads/food-items/${req.file.filename}`);
      }
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const removeImage =
      req.body.removeImage === "true" || req.body.removeImage === true;

    let imageUrl = existing.imageUrl;
    if (req.file) {
      if (existing.imageUrl) removeUploadedFileByUrl(existing.imageUrl);
      imageUrl = `/uploads/food-items/${req.file.filename}`;
    } else if (removeImage && existing.imageUrl) {
      removeUploadedFileByUrl(existing.imageUrl);
      imageUrl = null;
    }

    const updated = await prisma.foodItem.update({
      where: { id },
      data: {
        name: parsed.data.name,
        category: parsed.data.category,
        productionCost: roundCurrency(parsed.data.productionCost),
        sellingPrice: roundCurrency(parsed.data.sellingPrice),
        status: parsed.data.status,
        description: parsed.data.description || null,
        imageUrl,
        isDemo: false,
      },
    });

    res.json(toFoodItemDTO(updated));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/status", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = z
      .object({ status: z.enum(["AVAILABLE", "UNAVAILABLE"]) })
      .safeParse(req.body);

    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }

    const updated = await prisma.foodItem.update({
      where: { id },
      data: { status: parsed.data.status },
    });

    res.json(toFoodItemDTO(updated));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid food item ID" });
      return;
    }

    const existing = await prisma.foodItem.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Food item not found" });
      return;
    }

    await prisma.foodItem.delete({ where: { id } });
    if (existing.imageUrl) {
      removeUploadedFileByUrl(existing.imageUrl);
    }

    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
