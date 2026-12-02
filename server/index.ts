import "dotenv/config";
import { createApp } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { ensureDefaultSettings } from "./lib/demoSeed.js";

const PORT = Number(process.env.PORT ?? 4000);

async function bootstrap() {
  await ensureDefaultSettings(prisma);
  const app = createApp();
  app.listen(PORT, () => {
    console.log(
      `Sardar Hotel API server running on http://localhost:${PORT} (Asia/Dhaka)`
    );
  });
}

bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
