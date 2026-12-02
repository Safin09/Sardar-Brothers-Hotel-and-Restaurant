import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { getDashboardSummary } from "../services/analytics.js";
import type { DashboardPreset } from "../../shared/types.js";

const router = Router();

const presetSchema = z.enum([
  "today",
  "yesterday",
  "this_week",
  "last_7_days",
  "this_month",
  "last_month",
  "this_year",
  "custom",
]);

router.get("/", async (req, res, next) => {
  try {
    const parsedPreset = presetSchema.safeParse(
      typeof req.query.preset === "string" ? req.query.preset : "today"
    );
    const preset: DashboardPreset = parsedPreset.success
      ? parsedPreset.data
      : "today";
    const from =
      typeof req.query.from === "string" ? req.query.from : undefined;
    const to = typeof req.query.to === "string" ? req.query.to : undefined;

    const summary = await getDashboardSummary(prisma, preset, from, to);
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

export default router;
