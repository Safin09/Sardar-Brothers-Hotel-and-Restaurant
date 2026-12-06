import { beforeAll, afterAll, describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import request from "supertest";

const testDbPath = path.resolve(process.cwd(), "prisma", "test-api.db");

// Point DATABASE_URL to isolated test database BEFORE importing app/prisma
process.env.DATABASE_URL = `file:${testDbPath}`;

describe("Restaurant Management API End-to-End", () => {
  let app: ReturnType<typeof import("../server/app.js").createApp>;
  let prisma: typeof import("../server/lib/prisma.js").prisma;

  beforeAll(async () => {
    for (const suffix of ["", "-wal", "-shm", "-journal"]) {
      const target = `${testDbPath}${suffix}`;
      if (fs.existsSync(target)) fs.unlinkSync(target);
    }

    execSync("node node_modules/prisma/build/index.js migrate deploy", {
      env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
      stdio: "pipe",
    });

    const appMod = await import("../server/app.js");
    const prismaMod = await import("../server/lib/prisma.js");
    app = appMod.createApp();
    prisma = prismaMod.prisma;
    await prisma.$connect();
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
    for (const suffix of ["", "-wal", "-shm", "-journal"]) {
      const target = `${testDbPath}${suffix}`;
      if (fs.existsSync(target)) {
        try {
          fs.unlinkSync(target);
        } catch {
          // best effort
        }
      }
    }
  });

  it("supports Food Items CRUD with Bangla Unicode preserved verbatim", async () => {
    const createRes = await request(app).post("/api/food-items").send({
      name: "চিকেন সমুচা",
      category: "Snacks",
      productionCost: 15,
      sellingPrice: 25,
      status: "AVAILABLE",
      description: "Spicy chicken pastry",
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.name).toBe("চিকেন সমুচা");
    expect(createRes.body.expectedProfitPerUnit).toBe(10);

    const itemId = createRes.body.id;

    const listRes = await request(app).get("/api/food-items?search=চিকেন");
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].id).toBe(itemId);
  });

  it("enforces oversell validation, allows override, avoids duplicates, and preserves historical pricing", async () => {
    const itemRes = await request(app).post("/api/food-items").send({
      name: "Chicken Samosa",
      category: "Snacks",
      productionCost: 15,
      sellingPrice: 25,
      status: "AVAILABLE",
    });
    const itemId = itemRes.body.id as number;

    // Should reject sold > produced without override
    const badBatch = await request(app).post("/api/daily-entries/batch").send({
      date: "2026-12-01",
      rows: [
        {
          foodItemId: itemId,
          producedQuantity: 50,
          soldQuantity: 60,
          discardedQuantity: 0,
          allowOversellOverride: false,
        },
      ],
    });
    expect(badBatch.status).toBe(400);

    // Valid batch save
    const okBatch = await request(app).post("/api/daily-entries/batch").send({
      date: "2026-12-01",
      rows: [
        {
          foodItemId: itemId,
          producedQuantity: 100,
          soldQuantity: 80,
          discardedQuantity: 5,
          allowOversellOverride: false,
        },
      ],
    });
    expect(okBatch.status).toBe(200);
    expect(okBatch.body.entries).toHaveLength(1);
    const entryId = okBatch.body.entries[0].id;
    expect(okBatch.body.entries[0].totalProductionCost).toBe(1500);
    expect(okBatch.body.entries[0].totalRevenue).toBe(2000);
    expect(okBatch.body.entries[0].costOfGoodsSold).toBe(1200);
    expect(okBatch.body.entries[0].grossProfit).toBe(800);

    // Re-saving same date without entry id must update existing primary entry instead of duplicating
    const reSave = await request(app).post("/api/daily-entries/batch").send({
      date: "2026-12-01",
      rows: [
        {
          foodItemId: itemId,
          producedQuantity: 100,
          soldQuantity: 80,
          discardedQuantity: 5,
          allowOversellOverride: false,
        },
      ],
    });
    expect(reSave.status).toBe(200);

    const dayCheck = await request(app).get(
      "/api/daily-entries?date=2026-12-01"
    );
    expect(dayCheck.body.entries).toHaveLength(1);
    expect(dayCheck.body.entries[0].id).toBe(entryId);

    // Adding an extra batch entry on the same date works cleanly
    const extraBatch = await request(app).post("/api/daily-entries").send({
      foodItemId: itemId,
      date: "2026-12-01",
      producedQuantity: 20,
      soldQuantity: 25,
      discardedQuantity: 0,
      allowOversellOverride: true,
      batchLabel: "Evening Batch",
    });
    expect(extraBatch.status).toBe(201);

    // Change food item price & cost later — historical report for 2026-12-01 must NOT change!
    await request(app).put(`/api/food-items/${itemId}`).send({
      name: "Chicken Samosa",
      category: "Snacks",
      productionCost: 22,
      sellingPrice: 40,
      status: "AVAILABLE",
    });

    const monthlyBeforeExpense = await request(app).get(
      "/api/reports/monthly?year=2026&month=12"
    );
    expect(monthlyBeforeExpense.status).toBe(200);
    // Entry 1: Rev=2000, COGS=1200, ProdCost=1500; Entry 2: Rev=625, COGS=375, ProdCost=300
    expect(monthlyBeforeExpense.body.totals.totalRevenue).toBe(2625);
    expect(monthlyBeforeExpense.body.totals.totalCostOfSoldItems).toBe(1575);
    expect(monthlyBeforeExpense.body.totals.totalProductionCost).toBe(1800);
    expect(monthlyBeforeExpense.body.totals.grossProfit).toBe(1050);

    // Add operating expense and confirm Net Profit = Gross Profit - Additional Expenses
    const expRes = await request(app).post("/api/expenses").send({
      title: "Gas Bill",
      category: "GAS_BILLS",
      amount: 350,
      date: "2026-12-02",
    });
    expect(expRes.status).toBe(201);

    const monthlyAfterExpense = await request(app).get(
      "/api/reports/monthly?year=2026&month=12"
    );
    expect(monthlyAfterExpense.body.totals.additionalExpenses).toBe(350);
    expect(monthlyAfterExpense.body.totals.netProfit).toBe(700);
  });

  it("persists language and settings across requests and exports CSV with UTF-8 BOM", async () => {
    const putRes = await request(app)
      .put("/api/settings")
      .send({ language: "bn", restaurantName: "সরদার হোটেল" });
    expect(putRes.status).toBe(200);
    expect(putRes.body.language).toBe("bn");
    expect(putRes.body.restaurantName).toBe("সরদার হোটেল");

    const getRes = await request(app).get("/api/settings");
    expect(getRes.body.language).toBe("bn");

    const csvRes = await request(app).get(
      "/api/reports/monthly/csv?year=2026&month=12"
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.text.startsWith("\uFEFF")).toBe(true);
  });

  it("uploads, retrieves, and deletes restaurant menu files", async () => {
    const fakePdf = Buffer.from("%PDF-1.4\n%Mock Menu PDF\n", "utf8");
    const uploadRes = await request(app)
      .post("/api/menu")
      .field("title", "Dinner Menu")
      .attach("file", fakePdf, {
        filename: "menu.pdf",
        contentType: "application/pdf",
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.menu.title).toBe("Dinner Menu");
    const menuId = uploadRes.body.menu.id;

    const getRes = await request(app).get("/api/menu");
    expect(getRes.body.menu.id).toBe(menuId);

    const delRes = await request(app).delete(`/api/menu/${menuId}`);
    expect(delRes.status).toBe(200);
  });

  it("creates an atomic SQLite backup and restores it cleanly on Windows", async () => {
    // Download a binary .db backup
    const backupRes = await request(app)
      .get("/api/settings/backup")
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });

    expect(backupRes.status).toBe(200);
    const backupBuf = backupRes.body as Buffer;
    expect(backupBuf.subarray(0, 15).toString("utf8")).toBe("SQLite format 3");

    // Create a temporary item AFTER taking the backup
    const afterRes = await request(app).post("/api/food-items").send({
      name: "Temporary Post-Backup Item",
      category: "Snacks",
      productionCost: 10,
      sellingPrice: 20,
      status: "AVAILABLE",
    });
    expect(afterRes.status).toBe(201);

    const beforeRestoreList = await request(app).get(
      "/api/food-items?search=Temporary%20Post-Backup"
    );
    expect(beforeRestoreList.body.items).toHaveLength(1);

    // Restore from the backup — Temporary item must disappear
    const restoreRes = await request(app)
      .post("/api/settings/restore")
      .attach("backup", backupBuf, {
        filename: "backup.db",
        contentType: "application/octet-stream",
      });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.restored).toBe(true);

    const afterRestoreList = await request(app).get(
      "/api/food-items?search=Temporary%20Post-Backup"
    );
    expect(afterRestoreList.body.items).toHaveLength(0);
  });

  it("supports period report endpoint and CSV export for custom and preset ranges", async () => {
    const periodRes = await request(app).get(
      "/api/reports/period?preset=custom&from=2026-12-01&to=2026-12-02"
    );
    expect(periodRes.status).toBe(200);
    expect(periodRes.body.totals.totalRevenue).toBe(2625);
    expect(periodRes.body.totals.netProfit).toBe(700);

    const weekRes = await request(app).get("/api/reports/period?preset=this_week");
    expect(weekRes.status).toBe(200);

    const csvRes = await request(app).get(
      "/api/reports/period/csv?preset=custom&from=2026-12-01&to=2026-12-02"
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.text.startsWith("\uFEFF")).toBe(true);
  });
});
