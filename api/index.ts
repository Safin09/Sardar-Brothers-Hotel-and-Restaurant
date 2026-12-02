import type { Request, Response } from "express";
import { createApp } from "../server/app";
import { prisma } from "../server/lib/prisma";
import { ensureDefaultSettings } from "../server/lib/demoSeed";

const app = createApp();
let initialized = false;

export default async function handler(
  req: Request,
  res: Response
) {
  if (!initialized) {
    await ensureDefaultSettings(prisma);
    initialized = true;
  }

  app(req, res);
}
