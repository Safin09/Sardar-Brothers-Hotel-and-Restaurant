import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import multer from "multer";
import { ensureUploadDirs, UPLOADS_ROOT } from "./lib/upload.js";
import dashboardRouter from "./routes/dashboard.js";
import foodItemsRouter from "./routes/foodItems.js";
import dailyEntriesRouter from "./routes/dailyEntries.js";
import transactionsRouter from "./routes/transactions.js";
import expensesRouter from "./routes/expenses.js";
import reportsRouter from "./routes/reports.js";
import menuRouter from "./routes/menu.js";
import settingsRouter from "./routes/settings.js";

export function createApp() {
  ensureUploadDirs();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.use("/uploads", express.static(UPLOADS_ROOT));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timezone: "Asia/Dhaka" });
  });

  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/food-items", foodItemsRouter);
  app.use("/api/daily-entries", dailyEntriesRouter);
  app.use("/api/transactions", transactionsRouter);
  app.use("/api/expenses", expensesRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/menu", menuRouter);
  app.use("/api/settings", settingsRouter);

  // Serve built frontend in production
  const distDir = path.resolve(process.cwd(), "dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  // Error handler
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof multer.MulterError) {
        res.status(400).json({ error: err.message, code: err.code });
        return;
      }
      if (err instanceof Error) {
        if (err.message === "INVALID_IMAGE_TYPE") {
          res.status(400).json({
            error: "Only JPG, JPEG, PNG, or WebP images are allowed",
            code: "INVALID_IMAGE_TYPE",
          });
          return;
        }
        if (err.message === "INVALID_MENU_FILE_TYPE") {
          res.status(400).json({
            error: "Only PDF, JPG, JPEG, or PNG files are allowed for the menu",
            code: "INVALID_MENU_FILE_TYPE",
          });
          return;
        }
        console.error("[API Error]", err);
        res.status(500).json({ error: err.message || "Internal server error" });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  );

  return app;
}
