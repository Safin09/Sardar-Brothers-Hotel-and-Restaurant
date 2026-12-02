import type { PrismaClient } from "@prisma/client";
import { addDays, getCurrentDhakaYearMonth, getTodayDhaka } from "./timezone.js";

export async function ensureDefaultSettings(prisma: PrismaClient) {
  return prisma.appSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      restaurantName: "Sardar Hotel",
      address: "Dhaka, Bangladesh",
      contactNumber: "+880 1700-000000",
      currencyCode: "BDT",
      currencySymbol: "৳",
      dateFormat: "DD/MM/YYYY",
      theme: "light",
      language: "en",
    },
  });
}

export async function seedDemoData(prisma: PrismaClient): Promise<{
  seeded: boolean;
  reason?: string;
}> {
  await ensureDefaultSettings(prisma);

  const existingItems = await prisma.foodItem.count();
  const existingEntries = await prisma.dailyEntry.count();
  const existingExpenses = await prisma.expense.count();

  if (existingItems > 0 || existingEntries > 0 || existingExpenses > 0) {
    return {
      seeded: false,
      reason: "Database already contains existing records.",
    };
  }

  const samosa = await prisma.foodItem.create({
    data: {
      name: "Chicken Samosa",
      category: "Snacks",
      productionCost: 15,
      sellingPrice: 25,
      status: "AVAILABLE",
      description: "Crispy golden pastry filled with spiced minced chicken.",
      isDemo: true,
    },
  });

  const singara = await prisma.foodItem.create({
    data: {
      name: "Normal Singara",
      category: "Snacks",
      productionCost: 8,
      sellingPrice: 15,
      status: "AVAILABLE",
      description: "Traditional Bangladeshi spiced potato and lentil singara.",
      isDemo: true,
    },
  });

  const vegRoll = await prisma.foodItem.create({
    data: {
      name: "Vegetable Roll",
      category: "Snacks",
      productionCost: 12,
      sellingPrice: 20,
      status: "AVAILABLE",
      description: "Crispy breadcrumb roll stuffed with seasoned vegetables.",
      isDemo: true,
    },
  });

  const today = getTodayDhaka();
  const { year: curYear, month: curMonth } = getCurrentDhakaYearMonth();

  const dailyRecords: Array<{
    date: string;
    item: typeof samosa;
    produced: number;
    sold: number;
    discarded: number;
    batchLabel?: string;
    notes?: string;
  }> = [];

  // Today + past 14 days for crisp daily trends
  for (let offset = 0; offset <= 13; offset++) {
    const d = addDays(today, -offset);
    const wave = (offset % 4) * 5;
    if (offset === 0) {
      dailyRecords.push(
        {
          date: d,
          item: samosa,
          produced: 100,
          sold: 80,
          discarded: 5,
          batchLabel: "Morning Batch",
          notes: "Sample demo entry",
        },
        {
          date: d,
          item: singara,
          produced: 150,
          sold: 120,
          discarded: 6,
          batchLabel: "Morning Batch",
          notes: "Sample demo entry",
        },
        {
          date: d,
          item: vegRoll,
          produced: 80,
          sold: 60,
          discarded: 4,
          batchLabel: "Afternoon Batch",
          notes: "Sample demo entry",
        }
      );
    } else {
      dailyRecords.push(
        {
          date: d,
          item: samosa,
          produced: 95 + wave,
          sold: 78 + wave,
          discarded: 3,
        },
        {
          date: d,
          item: singara,
          produced: 140 + wave * 2,
          sold: 118 + wave,
          discarded: 4,
        },
        {
          date: d,
          item: vegRoll,
          produced: 75 + wave,
          sold: 58 + Math.floor(wave / 2),
          discarded: 2,
        }
      );
    }
  }

  // Earlier months in current year for realistic monthly/yearly comparison charts
  for (let m = 1; m < curMonth; m++) {
    const mm = String(m).padStart(2, "0");
    const sampleDays = ["05", "12", "19", "25"];
    for (let idx = 0; idx < sampleDays.length; idx++) {
      const date = `${curYear}-${mm}-${sampleDays[idx]}`;
      const factor = 1 + ((m + idx) % 3) * 0.15;
      dailyRecords.push(
        {
          date,
          item: samosa,
          produced: Math.round(240 * factor),
          sold: Math.round(210 * factor),
          discarded: 8,
        },
        {
          date,
          item: singara,
          produced: Math.round(350 * factor),
          sold: Math.round(310 * factor),
          discarded: 10,
        },
        {
          date,
          item: vegRoll,
          produced: Math.round(180 * factor),
          sold: Math.round(150 * factor),
          discarded: 5,
        }
      );
    }
  }

  await prisma.dailyEntry.createMany({
    data: dailyRecords.map((r) => ({
      date: r.date,
      foodItemId: r.item.id,
      itemNameSnapshot: r.item.name,
      categorySnapshot: r.item.category,
      unitProductionCost: r.item.productionCost,
      unitSellingPrice: r.item.sellingPrice,
      producedQuantity: r.produced,
      soldQuantity: r.sold,
      discardedQuantity: r.discarded,
      allowOversellOverride: false,
      batchLabel: r.batchLabel ?? null,
      notes: r.notes ?? null,
      isDemo: true,
    })),
  });

  // Operating expenses for current month & prior months
  const expensesData: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
    notes?: string;
    isDemo: boolean;
  }> = [
    {
      title: "Kitchen Staff Salaries",
      category: "EMPLOYEE_SALARIES",
      amount: 12000,
      date: `${curYear}-${String(curMonth).padStart(2, "0")}-01`,
      notes: "Sample monthly staff payroll",
      isDemo: true,
    },
    {
      title: "Shop Rent",
      category: "RENT",
      amount: 8000,
      date: `${curYear}-${String(curMonth).padStart(2, "0")}-01`,
      notes: "Sample monthly shop rent",
      isDemo: true,
    },
    {
      title: "Electricity & Gas Bill",
      category: "GAS_BILLS",
      amount: 2400,
      date: addDays(today, -2),
      notes: "Cooking gas cylinder & utilities",
      isDemo: true,
    },
    {
      title: "Food Packaging Boxes & Bags",
      category: "PACKAGING",
      amount: 1200,
      date: today,
      notes: "Takeaway paper bags & boxes",
      isDemo: true,
    },
    {
      title: "Market Delivery Transport",
      category: "TRANSPORTATION",
      amount: 650,
      date: addDays(today, -1),
      notes: "Local delivery rickshaw/van fare",
      isDemo: true,
    },
  ];

  for (let m = 1; m < curMonth; m++) {
    const mm = String(m).padStart(2, "0");
    expensesData.push(
      {
        title: "Staff Salaries",
        category: "EMPLOYEE_SALARIES",
        amount: 12000,
        date: `${curYear}-${mm}-01`,
        isDemo: true,
      },
      {
        title: "Shop Rent",
        category: "RENT",
        amount: 8000,
        date: `${curYear}-${mm}-02`,
        isDemo: true,
      },
      {
        title: "Electricity Bill",
        category: "ELECTRICITY_BILLS",
        amount: 2100 + (m % 3) * 200,
        date: `${curYear}-${mm}-10`,
        isDemo: true,
      },
      {
        title: "Gas Bill",
        category: "GAS_BILLS",
        amount: 2400,
        date: `${curYear}-${mm}-12`,
        isDemo: true,
      },
      {
        title: "Packaging Supplies",
        category: "PACKAGING",
        amount: 1100,
        date: `${curYear}-${mm}-18`,
        isDemo: true,
      }
    );
  }

  await prisma.expense.createMany({ data: expensesData });

  return { seeded: true };
}
