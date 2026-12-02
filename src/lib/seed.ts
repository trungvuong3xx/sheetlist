import { prisma } from "./prisma";

const SEED_DEMO_IDS = ["demo-finance-q4", "demo-crm-vip", "demo-inventory"];

export async function ensureInitialSeed(): Promise<void> {
  // Remove legacy seeded demo sheets if present
  await prisma.monitoredSheet.deleteMany({
    where: { spreadsheetId: { in: SEED_DEMO_IDS } },
  });

  const groupCount = await prisma.sheetGroup.count();
  if (groupCount > 0) return;

  await Promise.all([
    prisma.sheetGroup.upsert({
      where: { name: "Tài chính" },
      update: {},
      create: { name: "Tài chính", color: "#10b981" },
    }),
    prisma.sheetGroup.upsert({
      where: { name: "Khách hàng & CRM" },
      update: {},
      create: { name: "Khách hàng & CRM", color: "#3b82f6" },
    }),
    prisma.sheetGroup.upsert({
      where: { name: "Kho vận" },
      update: {},
      create: { name: "Kho vận", color: "#f59e0b" },
    }),
  ]);
}
