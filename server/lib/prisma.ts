import { PrismaClient } from "@prisma/client";
import path from "path";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    process.env.VERCEL === "1" ? "file:/tmp/dev.db" : "file:./dev.db";
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export function getDatabaseFilePath(): string {
  const url = process.env.DATABASE_URL ?? "file:./dev.db";
  const cleaned = url.replace(/^file:/, "");
  if (path.isAbsolute(cleaned)) {
    return cleaned;
  }
  return path.resolve(process.cwd(), "prisma", cleaned);
}
