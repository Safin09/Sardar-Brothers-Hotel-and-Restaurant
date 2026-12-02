import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { removeUploadedFileByUrl, uploadMenuFile } from "../lib/upload.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const activeMenu = await prisma.restaurantMenu.findFirst({
      where: { isActive: true },
      orderBy: { uploadedAt: "desc" },
    });
    res.json({
      menu: activeMenu
        ? {
            ...activeMenu,
            uploadedAt: activeMenu.uploadedAt.toISOString(),
            updatedAt: activeMenu.updatedAt.toISOString(),
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", uploadMenuFile.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Menu file (PDF, JPG, JPEG, or PNG) is required" });
      return;
    }

    const title =
      typeof req.body.title === "string" && req.body.title.trim()
        ? req.body.title.trim()
        : "Restaurant Menu";
    const notes =
      typeof req.body.notes === "string" && req.body.notes.trim()
        ? req.body.notes.trim()
        : null;

    const existingMenus = await prisma.restaurantMenu.findMany();
    for (const old of existingMenus) {
      removeUploadedFileByUrl(old.fileUrl);
    }
    await prisma.restaurantMenu.deleteMany();

    const fileUrl = `/uploads/menu/${req.file.filename}`;
    const created = await prisma.restaurantMenu.create({
      data: {
        title,
        fileName: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        fileUrl,
        notes,
        isActive: true,
      },
    });

    res.status(201).json({
      menu: {
        ...created,
        uploadedAt: created.uploadedAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid menu ID" });
      return;
    }
    const existing = await prisma.restaurantMenu.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Menu not found" });
      return;
    }
    await prisma.restaurantMenu.delete({ where: { id } });
    removeUploadedFileByUrl(existing.fileUrl);
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
