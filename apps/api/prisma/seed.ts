import { z } from "zod";
import { loadEnvFileIfPresent } from "../src/config/load-env-file.js";
import { createPrismaClient } from "../src/db/prisma-client.js";
import { todayInTimeZone } from "../src/lib/calendar-date.js";
import { DEMO_EMAIL, seedDemoData } from "./seed/demo-seed.js";

const MIN_PASSWORD_LENGTH = 12;
const DEMO_TIME_ZONE = "Asia/Kathmandu";

const seedEnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  SEED_DEMO_PASSWORD: z.string().min(MIN_PASSWORD_LENGTH),
});

async function main(): Promise<void> {
  loadEnvFileIfPresent();
  const env = seedEnvSchema.parse(process.env);
  const prisma = createPrismaClient(env.DATABASE_URL);
  try {
    await seedDemoData(prisma, {
      password: env.SEED_DEMO_PASSWORD,
      today: todayInTimeZone(DEMO_TIME_ZONE),
    });
    console.info(`Seeded demo data for ${DEMO_EMAIL}`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
