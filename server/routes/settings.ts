import fs from "fs";
import path from "path";
import { Router } from "express";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { getDatabaseFilePath, prisma } from "../lib/prisma.js";
import { ensureDefaultSettings, seedDemoData } from "../lib/demoSeed.js";
import { getTodayDhaka } from "../lib/timezone.js";
import {
  ensureUploadDirs,
  removeUploadedFileByUrl,
  TEMP_DIR,
  uploadBackupFile,
  uploadLogoImage,
} from "../lib/upload.js";

const router = Router();

const settingsSchema = z.object({
  restaurantName: z.string().trim().min(1).max(120).optional(),
  address: z.string().trim().max(250).optional(),
  contactNumber: z.string().trim().max(60).optional(),
  currencyCode: z.string().trim().min(1).max(10).optional(),
  currencySymbol: z.string().trim().min(1).max(10).optional(),
  dateFormat: z.enum(["DD/MM/YYYY", "YYYY-MM-DD", "MMM DD, YYYY"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  language: z.enum(["en", "bn"]).optional(),
});

async function getSettingsWithDemoStatus() {
  const settings = await ensureDefaultSettings(prisma);
  const [demoFoodItems, demoDailyEntries, demoExpenses] = await Promise.all([
    prisma.foodItem.count({ where: { isDemo: true } }),
    prisma.dailyEntry.count({ where: { isDemo: true } }),
    prisma.expense.count({ where: { isDemo: true } }),
  ]);

  return {
    ...settings,
    updatedAt: settings.updatedAt.toISOString(),
    hasDemoData: demoFoodItems > 0 || demoDailyEntries > 0 || demoExpenses > 0,
    demoCounts: {
      foodItems: demoFoodItems,
      dailyEntries: demoDailyEntries,
      expenses: demoExpenses,
    },
  };
}

router.get("/", async (_req, res, next) => {
  try {
    res.json(await getSettingsWithDemoStatus());
  } catch (err) {
    next(err);
  }
});

router.put("/", uploadLogoImage.single("logo"), async (req, res, next) => {
  try {
    const existing = await ensureDefaultSettings(prisma);
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      if (req.file) {
        removeUploadedFileByUrl(`/uploads/logo/${req.file.filename}`);
      }
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const removeLogo =
      req.body.removeLogo === "true" || req.body.removeLogo === true;
    let logoUrl = existing.logoUrl;
    if (req.file) {
      if (existing.logoUrl) removeUploadedFileByUrl(existing.logoUrl);
      logoUrl = `/uploads/logo/${req.file.filename}`;
    } else if (removeLogo && existing.logoUrl) {
      removeUploadedFileByUrl(existing.logoUrl);
      logoUrl = null;
    }

    await prisma.appSettings.update({
      where: { id: 1 },
      data: {
        ...parsed.data,
        logoUrl,
      },
    });

    res.json(await getSettingsWithDemoStatus());
  } catch (err) {
    next(err);
  }
});

router.post("/demo/clear", async (req, res, next) => {
  try {
    const scope =
      req.body?.scope === "transactions_only" ? "transactions_only" : "all";

    await prisma.$transaction(async (tx) => {
      await tx.dailyEntry.deleteMany({ where: { isDemo: true } });
      await tx.expense.deleteMany({ where: { isDemo: true } });

      if (scope === "all") {
        // Delete demo food items that aren't referenced by non-demo entries
        const demoItems = await tx.foodItem.findMany({
          where: { isDemo: true },
          include: { _count: { select: { dailyEntries: true } } },
        });
        for (const item of demoItems) {
          if (item._count.dailyEntries === 0) {
            await tx.foodItem.delete({ where: { id: item.id } });
          } else {
            await tx.foodItem.update({
              where: { id: item.id },
              data: { isDemo: false },
            });
          }
        }
      }
    });

    res.json({ cleared: true, settings: await getSettingsWithDemoStatus() });
  } catch (err) {
    next(err);
  }
});

router.post("/demo/load", async (_req, res, next) => {
  try {
    const result = await seedDemoData(prisma);
    if (!result.seeded) {
      res.status(409).json({
        error: result.reason ?? "Cannot load demo data while records exist",
      });
      return;
    }
    res.json({ loaded: true, settings: await getSettingsWithDemoStatus() });
  } catch (err) {
    next(err);
  }
});

router.get("/backup", async (_req, res, next) => {
  ensureUploadDirs();
  const backupTempPath = path.join(TEMP_DIR, `backup-${Date.now()}.db`);
  try {
    const escaped = backupTempPath.replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${escaped}'`);
    const filename = `sardar-hotel-backup-${getTodayDhaka()}.db`;
    res.download(backupTempPath, filename, (err) => {
      try {
        if (fs.existsSync(backupTempPath)) fs.unlinkSync(backupTempPath);
      } catch {
        // ignore cleanup errors
      }
      if (err && !res.headersSent) {
        next(err);
      }
    });
  } catch (err) {
    try {
      if (fs.existsSync(backupTempPath)) fs.unlinkSync(backupTempPath);
    } catch {
      // ignore
    }
    next(err);
  }
});

function hasSqliteHeader(filePath: string): boolean {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(16);
    const read = fs.readSync(fd, buf, 0, 16, 0);
    if (read < 16) return false;
    return buf.toString("utf8") === "SQLite format 3\0";
  } finally {
    fs.closeSync(fd);
  }
}

async function copyFileWithRetry(src: string, dest: string): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      fs.copyFileSync(src, dest);
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }
  throw lastErr;
}

router.post(
  "/restore",
  uploadBackupFile.single("backup"),
  async (req, res, next) => {
    const uploadedPath = req.file?.path;
    const rollbackPath = path.join(TEMP_DIR, `rollback-${Date.now()}.db`);

    try {
      if (!uploadedPath || !fs.existsSync(uploadedPath)) {
        res.status(400).json({ error: "Backup .db file is required" });
        return;
      }

      if (!hasSqliteHeader(uploadedPath)) {
        res
          .status(400)
          .json({ error: "Invalid file: not a valid SQLite database" });
        return;
      }

      // Validate expected schema tables using an isolated PrismaClient
      const probeClient = new PrismaClient({
        datasources: { db: { url: `file:${uploadedPath}` } },
      });
      try {
        await probeClient.$connect();
        await probeClient.foodItem.count();
        await probeClient.dailyEntry.count();
        await probeClient.expense.count();
        await probeClient.appSettings.count();
      } catch {
        res.status(400).json({
          error:
            "Backup file does not match the required restaurant database schema",
        });
        return;
      } finally {
        await probeClient.$disconnect();
      }

      const dbPath = getDatabaseFilePath();
      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, rollbackPath);
      }

      await prisma.$disconnect();

      // Remove stale SQLite sidecar files if present
      for (const suffix of ["-wal", "-shm", "-journal"]) {
        const sidecar = `${dbPath}${suffix}`;
        if (fs.existsSync(sidecar)) {
          try {
            fs.unlinkSync(sidecar);
          } catch {
            // best effort
          }
        }
      }

      try {
        await copyFileWithRetry(uploadedPath, dbPath);
        await prisma.$connect();
        await prisma.foodItem.count();
      } catch (swapErr) {
        // Roll back to previous DB if restore failed
        if (fs.existsSync(rollbackPath)) {
          await prisma.$disconnect().catch(() => undefined);
          await copyFileWithRetry(rollbackPath, dbPath);
          await prisma.$connect();
        }
        throw swapErr;
      }

      const settings = await getSettingsWithDemoStatus();
      res.json({ restored: true, settings });
    } catch (err) {
      next(err);
    } finally {
      for (const p of [uploadedPath, rollbackPath]) {
        if (p && fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
          } catch {
            // ignore
          }
        }
      }
    }
  }
);

export default router;
