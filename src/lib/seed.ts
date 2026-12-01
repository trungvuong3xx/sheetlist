import { prisma } from "./prisma";

export async function ensureInitialSeed(): Promise<void> {
  const count = await prisma.monitoredSheet.count();
  if (count > 0) return;

  const groups = await Promise.all([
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

  await prisma.monitoredSheet.createMany({
    data: [
      {
        spreadsheetId: "demo-finance-q4",
        title: "Kế hoạch Tài chính & Thu Chi Q4 2026",
        url: "https://docs.google.com/spreadsheets/d/demo-finance-q4",
        ownerEmail: "demo@gsheetauditor.local",
        accessLevel: "owner",
        aiPermissionLevel: "suggestion",
        healthScore: 58,
        tagsJson: JSON.stringify(["Q4", "ThuChi", "Cần kiểm tra"]),
        purposeNote:
          "Tổng hợp thu chi và thuế GTGT Quý 4/2026. Chứa công thức tính thành tiền, thuế và IMPORTRANGE.",
        starred: true,
        shared: true,
        isDemo: true,
        monitorSchedule: "daily",
        groupId: groups[0].id,
      },
      {
        spreadsheetId: "demo-crm-vip",
        title: "Danh sách Khách hàng VIP & Hợp đồng",
        url: "https://docs.google.com/spreadsheets/d/demo-crm-vip",
        ownerEmail: "demo@gsheetauditor.local",
        accessLevel: "owner",
        aiPermissionLevel: "suggestion",
        healthScore: 76,
        tagsJson: JSON.stringify(["VIP", "CRM", "B2B"]),
        purposeNote:
          "Theo dõi danh sách khách hàng Enterprise, chiết khấu và giá trị thực thu.",
        starred: true,
        shared: true,
        isDemo: true,
        monitorSchedule: "weekly",
        groupId: groups[1].id,
      },
      {
        spreadsheetId: "demo-inventory",
        title: "Theo dõi Nhập Xuất Tồn Kho 2026",
        url: "https://docs.google.com/spreadsheets/d/demo-inventory",
        ownerEmail: "demo@gsheetauditor.local",
        accessLevel: "owner",
        aiPermissionLevel: "readonly",
        healthScore: 88,
        tagsJson: JSON.stringify(["Kho", "SKU"]),
        purposeNote: "Quản lý tồn đầu, nhập, xuất, tồn cuối và cảnh báo âm kho.",
        starred: false,
        shared: false,
        isDemo: true,
        monitorSchedule: "off",
        groupId: groups[2].id,
      },
    ],
  });
}
