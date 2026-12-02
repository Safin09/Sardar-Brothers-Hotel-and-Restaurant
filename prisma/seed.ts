import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seedDemoData } from "../server/lib/demoSeed.js";

const prisma = new PrismaClient();

async function main() {
  const result = await seedDemoData(prisma);
  if (result.seeded) {
    console.log("Seeded initial demo data and settings successfully.");
  } else {
    console.log(`Seed skipped: ${result.reason}`);
  }
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
