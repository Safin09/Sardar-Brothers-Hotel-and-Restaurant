import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { createApp } from "../server/app";
import { prisma } from "../server/lib/prisma";
import { ensureDefaultSettings } from "../server/lib/demoSeed";

const app = createApp();
let initialized = false;

async function ensureSqliteSchema() {
  const migrationPath = path.resolve(
    process.cwd(),
    "prisma/migrations/20261202073803_init/migration.sql"
  );
  if (!fs.existsSync(migrationPath)) return;

  const migration = fs.readFileSync(migrationPath, "utf8");
  const statements = migration
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    const safeStatement = statement
      .replace(/^CREATE TABLE /i, "CREATE TABLE IF NOT EXISTS ")
      .replace(/^CREATE INDEX /i, "CREATE INDEX IF NOT EXISTS ");
    await prisma.$executeRawUnsafe(safeStatement);
  }
}

export default async function handler(
  req: Request,
  res: Response
) {
  if (!initialized) {
    await ensureSqliteSchema();
    await ensureDefaultSettings(prisma);
    initialized = true;
  }

  app(req, res);
}
