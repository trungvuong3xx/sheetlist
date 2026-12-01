import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  ActivityLog,
  PermissionEntry,
  RevisionEntry,
  SheetFile,
  SheetGridData,
  SheetMetadata,
} from "./types";

interface DemoSheetRecord {
  file: Omit<SheetFile, "category" | "tags" | "notes" | "starred" | "lastExportedAt">;
  tabs: Record<string, string[][]>;
  permissions: PermissionEntry[];
  revisions: RevisionEntry[];
}

interface DatabaseSchema {
  metadata: Record<string, SheetMetadata>;
  categories: string[];
  activities: ActivityLog[];
  demoSheets: DemoSheetRecord[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

function createInitialData(): DatabaseSchema {
  const now = new Date();
  const iso = (hoursAgo: number) =>
    new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();

  return {
    categories: ["Tài chính", "Khách hàng", "Kho vận", "Marketing", "Nhân sự", "Chưa phân loại"],
    metadata: {
      "demo-finance-q4": {
        sheetId: "demo-finance-q4",
        category: "Tài chính",
        tags: ["Q4", "Ngân sách", "Quan trọng"],
        notes: "Tổng hợp thu chi dự kiến Quý 4/2026. Cập nhật số liệu mỗi thứ Sáu hàng tuần.",
        starred: true,
        updatedAt: iso(2),
      },
      "demo-crm-vip": {
        sheetId: "demo-crm-vip",
        category: "Khách hàng",
        tags: ["VIP", "CRM", "B2B"],
        notes: "Danh sách khách hàng doanh nghiệp đang sử dụng gói Enterprise.",
        starred: true,
        updatedAt: iso(12),
      },
      "demo-inventory": {
        sheetId: "demo-inventory",
        category: "Kho vận",
        tags: ["Tồn kho", "Hàng hóa"],
        notes: "Kiểm kê tồn kho định kỳ tại kho HCM và Hà Nội.",
        starred: false,
        updatedAt: iso(28),
      },
      "demo-marketing-plan": {
        sheetId: "demo-marketing-plan",
        category: "Marketing",
        tags: ["Campaign", "Social", "2026"],
        notes: "Lịch đăng bài và ngân sách chạy quảng cáo Facebook/Google Ads.",
        starred: false,
        updatedAt: iso(50),
      },
    },
    activities: [
      {
        id: "act-1",
        sheetId: "demo-finance-q4",
        sheetName: "Kế hoạch Tài chính Q4 2026",
        action: "edit_cells",
        actor: "demo@gsheetmanager.local",
        detail: "Cập nhật ngân sách tháng 12 tại tab Thu_Chi",
        timestamp: iso(2),
      },
      {
        id: "act-2",
        sheetId: "demo-crm-vip",
        sheetName: "Danh sách Khách hàng VIP",
        action: "share_add",
        actor: "demo@gsheetmanager.local",
        detail: "Chia sẻ quyền Xem (reader) cho sales@company.vn",
        timestamp: iso(8),
      },
      {
        id: "act-3",
        sheetId: "demo-inventory",
        sheetName: "Theo dõi Nhập Xuất Kho",
        action: "export",
        actor: "demo@gsheetmanager.local",
        detail: "Xuất bản sao lưu định dạng XLSX",
        timestamp: iso(24),
      },
    ],
    demoSheets: [
      {
        file: {
          id: "demo-finance-q4",
          name: "Kế hoạch Tài chính Q4 2026",
          webViewLink: "https://docs.google.com/spreadsheets",
          modifiedTime: iso(2),
          createdTime: iso(240),
          owners: [{ displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" }],
          shared: true,
          isDemo: true,
        },
        tabs: {
          Thu_Chi: [
            ["Hạng mục", "Tháng 10", "Tháng 11", "Tháng 12", "Trạng thái", "Ghi chú"],
            ["Doanh thu bán hàng", "450,000,000", "520,000,000", "680,000,000", "Đạt KPI", "Tăng trưởng mùa cuối năm"],
            ["Chi phí Marketing", "65,000,000", "80,000,000", "95,000,000", "Đã duyệt", "Tập trung Google & Meta Ads"],
            ["Chi phí Vận hành", "120,000,000", "125,000,000", "130,000,000", "Ổn định", "Bao gồm thuê mặt bằng & server"],
            ["Lương & Thưởng", "180,000,000", "185,000,000", "240,000,000", "Dự kiến", "Có thưởng tháng 13"],
            ["Lợi nhuận ròng", "85,000,000", "130,000,000", "215,000,000", "Tích cực", "Tỷ suất ~25%"],
          ],
          Tong_Hop: [
            ["Chỉ số", "Giá trị", "So với Q3"],
            ["Tổng doanh thu", "1,650,000,000", "+18.5%"],
            ["Tổng chi phí", "1,220,000,000", "+9.2%"],
            ["Lợi nhuận sau thuế", "430,000,000", "+32.1%"],
          ],
        },
        permissions: [
          {
            id: "perm-1",
            type: "user",
            role: "owner",
            emailAddress: "demo@gsheetmanager.local",
            displayName: "Bạn (Demo)",
          },
          {
            id: "perm-2",
            type: "user",
            role: "writer",
            emailAddress: "ketoan@company.vn",
            displayName: "Phòng Kế Toán",
          },
        ],
        revisions: [
          {
            id: "rev-3",
            modifiedTime: iso(2),
            lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
            source: "google_drive",
          },
          {
            id: "rev-2",
            modifiedTime: iso(36),
            lastModifyingUser: { displayName: "Phòng Kế Toán", emailAddress: "ketoan@company.vn" },
            source: "google_drive",
          },
          {
            id: "rev-1",
            modifiedTime: iso(240),
            lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
            source: "google_drive",
          },
        ],
      },
      {
        file: {
          id: "demo-crm-vip",
          name: "Danh sách Khách hàng VIP",
          webViewLink: "https://docs.google.com/spreadsheets",
          modifiedTime: iso(12),
          createdTime: iso(400),
          owners: [{ displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" }],
          shared: true,
          isDemo: true,
        },
        tabs: {
          Khach_Hang: [
            ["Mã KH", "Tên doanh nghiệp", "Người liên hệ", "Email", "Gói dịch vụ", "Giá trị HĐ (VNĐ)"],
            ["KH001", "Công ty Cổ phần Công nghệ Sao Việt", "Nguyễn Minh Tuấn", "tuan.nm@saoviet.vn", "Enterprise", "120,000,000"],
            ["KH002", "Tập đoàn Bán lẻ Phương Nam", "Trần Thị Hương", "huong.tt@phuongnam.vn", "Enterprise", "250,000,000"],
            ["KH003", "Hệ thống Logistics Toàn Cầu", "Lê Hoàng Nam", "nam.lh@toancau.vn", "Business Pro", "75,000,000"],
            ["KH004", "Startup FinTech VnPayPlus", "Phạm Thảo Vy", "vy.pt@vnpayplus.io", "Enterprise", "180,000,000"],
          ],
        },
        permissions: [
          {
            id: "perm-c1",
            type: "user",
            role: "owner",
            emailAddress: "demo@gsheetmanager.local",
            displayName: "Bạn (Demo)",
          },
          {
            id: "perm-c2",
            type: "user",
            role: "reader",
            emailAddress: "sales@company.vn",
            displayName: "Đội Kinh Doanh",
          },
        ],
        revisions: [
          {
            id: "rev-c1",
            modifiedTime: iso(12),
            lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
            source: "google_drive",
          },
        ],
      },
      {
        file: {
          id: "demo-inventory",
          name: "Theo dõi Nhập Xuất Kho",
          webViewLink: "https://docs.google.com/spreadsheets",
          modifiedTime: iso(28),
          createdTime: iso(500),
          owners: [{ displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" }],
          shared: false,
          isDemo: true,
        },
        tabs: {
          Ton_Kho: [
            ["SKU", "Tên sản phẩm", "Kho", "Tồn đầu", "Nhập", "Xuất", "Tồn cuối"],
            ["SP-101", "Màn hình Dell UltraSharp 27\"", "HCM", "45", "20", "15", "50"],
            ["SP-102", "Bàn phím cơ Keychron K2", "HCM", "120", "50", "85", "85"],
            ["SP-103", "Chuột Logitech MX Master 3S", "Hà Nội", "60", "30", "42", "48"],
            ["SP-104", "Ghế công thái học Ergonomic", "Hà Nội", "18", "10", "12", "16"],
          ],
        },
        permissions: [
          {
            id: "perm-i1",
            type: "user",
            role: "owner",
            emailAddress: "demo@gsheetmanager.local",
            displayName: "Bạn (Demo)",
          },
        ],
        revisions: [
          {
            id: "rev-i1",
            modifiedTime: iso(28),
            lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
            source: "google_drive",
          },
        ],
      },
      {
        file: {
          id: "demo-marketing-plan",
          name: "Lịch Trình Dự Án Marketing",
          webViewLink: "https://docs.google.com/spreadsheets",
          modifiedTime: iso(50),
          createdTime: iso(720),
          owners: [{ displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" }],
          shared: true,
          isDemo: true,
        },
        tabs: {
          Campaigns: [
            ["Tuần", "Kênh", "Nội dung", "Người phụ trách", "Ngân sách", "Trạng thái"],
            ["Tuần 1", "Facebook Ads", "Ra mắt tính năng mới v2.0", "Minh Anh", "15,000,000", "Hoàn thành"],
            ["Tuần 2", "Google Search", "Từ khóa quản lý dữ liệu", "Quốc Bảo", "20,000,000", "Đang chạy"],
            ["Tuần 3", "Email Marketing", "Gửi newsletter khách hàng cũ", "Minh Anh", "2,000,000", "Chuẩn bị"],
            ["Tuần 4", "YouTube", "Video hướng dẫn chi tiết", "Hoàng Long", "25,000,000", "Lên kịch bản"],
          ],
        },
        permissions: [
          {
            id: "perm-m1",
            type: "user",
            role: "owner",
            emailAddress: "demo@gsheetmanager.local",
            displayName: "Bạn (Demo)",
          },
        ],
        revisions: [
          {
            id: "rev-m1",
            modifiedTime: iso(50),
            lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
            source: "google_drive",
          },
        ],
      },
    ],
  };
}

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialData();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw) as DatabaseSchema;
  } catch {
    const initial = createInitialData();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
}

function saveDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf-8");
  fs.renameSync(tmpPath, DB_PATH);
}

export function getCategories(): string[] {
  return ensureDb().categories;
}

export function addCategory(name: string): string[] {
  const db = ensureDb();
  const trimmed = name.trim();
  if (trimmed && !db.categories.includes(trimmed)) {
    db.categories.push(trimmed);
    saveDb(db);
  }
  return db.categories;
}

export function getMetadataMap(): Record<string, SheetMetadata> {
  return ensureDb().metadata;
}

export function upsertMetadata(
  sheetId: string,
  patch: Partial<Omit<SheetMetadata, "sheetId" | "updatedAt">>
): SheetMetadata {
  const db = ensureDb();
  const existing = db.metadata[sheetId] ?? {
    sheetId,
    category: "Chưa phân loại",
    tags: [],
    notes: "",
    starred: false,
    updatedAt: new Date().toISOString(),
  };
  const updated: SheetMetadata = {
    ...existing,
    ...patch,
    sheetId,
    updatedAt: new Date().toISOString(),
  };
  db.metadata[sheetId] = updated;
  if (updated.category && !db.categories.includes(updated.category)) {
    db.categories.push(updated.category);
  }
  saveDb(db);
  return updated;
}

export function mergeFilesWithMetadata(
  files: Omit<SheetFile, "category" | "tags" | "notes" | "starred" | "lastExportedAt">[]
): SheetFile[] {
  const metaMap = getMetadataMap();
  return files.map((file) => {
    const meta = metaMap[file.id];
    return {
      ...file,
      category: meta?.category || "Chưa phân loại",
      tags: meta?.tags || [],
      notes: meta?.notes || "",
      starred: meta?.starred || false,
      lastExportedAt: meta?.lastExportedAt,
    };
  });
}

export function addActivityLog(entry: Omit<ActivityLog, "id" | "timestamp">): ActivityLog {
  const db = ensureDb();
  const log: ActivityLog = {
    ...entry,
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
  };
  db.activities.unshift(log);
  if (db.activities.length > 300) {
    db.activities = db.activities.slice(0, 300);
  }
  saveDb(db);
  return log;
}

export function getActivityLogs(sheetId?: string): ActivityLog[] {
  const db = ensureDb();
  if (!sheetId) return db.activities;
  return db.activities.filter((a) => a.sheetId === sheetId);
}

// --- Demo Mode Helpers ---

export function listDemoSheets(): SheetFile[] {
  const db = ensureDb();
  return mergeFilesWithMetadata(db.demoSheets.map((d) => d.file));
}

export function getDemoSheetGrid(sheetId: string, tabName?: string): SheetGridData | null {
  const db = ensureDb();
  const record = db.demoSheets.find((d) => d.file.id === sheetId);
  if (!record) return null;

  const tabNames = Object.keys(record.tabs);
  const activeTab = tabName && record.tabs[tabName] ? tabName : tabNames[0];
  const values = record.tabs[activeTab] || [[]];

  return {
    spreadsheetId: record.file.id,
    title: record.file.name,
    tabs: tabNames.map((title, idx) => ({
      sheetId: idx,
      title,
      rowCount: record.tabs[title].length,
      columnCount: Math.max(...record.tabs[title].map((r) => r.length), 1),
    })),
    activeTab,
    values,
  };
}

export function updateDemoSheetValues(
  sheetId: string,
  tabName: string,
  values: string[][]
): boolean {
  const db = ensureDb();
  const record = db.demoSheets.find((d) => d.file.id === sheetId);
  if (!record) return false;
  record.tabs[tabName] = values;
  record.file.modifiedTime = new Date().toISOString();
  record.revisions.unshift({
    id: `rev-${crypto.randomUUID().slice(0, 6)}`,
    modifiedTime: record.file.modifiedTime,
    lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
    source: "google_drive",
  });
  saveDb(db);
  return true;
}

export function createDemoSheet(name: string, category: string): SheetFile {
  const db = ensureDb();
  const id = `demo-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const record: DemoSheetRecord = {
    file: {
      id,
      name,
      webViewLink: "https://docs.google.com/spreadsheets",
      modifiedTime: now,
      createdTime: now,
      owners: [{ displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" }],
      shared: false,
      isDemo: true,
    },
    tabs: {
      Sheet1: [
        ["Cột A", "Cột B", "Cột C", "Ghi chú"],
        ["Dữ liệu mẫu 1", "100", "Hoạt động", ""],
        ["Dữ liệu mẫu 2", "200", "Chờ duyệt", ""],
      ],
    },
    permissions: [
      {
        id: `perm-${crypto.randomUUID().slice(0, 6)}`,
        type: "user",
        role: "owner",
        emailAddress: "demo@gsheetmanager.local",
        displayName: "Bạn (Demo)",
      },
    ],
    revisions: [
      {
        id: `rev-${crypto.randomUUID().slice(0, 6)}`,
        modifiedTime: now,
        lastModifyingUser: { displayName: "Bạn (Demo)", emailAddress: "demo@gsheetmanager.local" },
        source: "google_drive",
      },
    ],
  };
  db.demoSheets.unshift(record);
  db.metadata[id] = {
    sheetId: id,
    category: category || "Chưa phân loại",
    tags: [],
    notes: "",
    starred: false,
    updatedAt: now,
  };
  saveDb(db);
  return mergeFilesWithMetadata([record.file])[0];
}

export function getDemoPermissions(sheetId: string): PermissionEntry[] {
  const db = ensureDb();
  return db.demoSheets.find((d) => d.file.id === sheetId)?.permissions ?? [];
}

export function addDemoPermission(
  sheetId: string,
  email: string,
  role: PermissionEntry["role"]
): PermissionEntry[] {
  const db = ensureDb();
  const record = db.demoSheets.find((d) => d.file.id === sheetId);
  if (!record) return [];
  const entry: PermissionEntry = {
    id: `perm-${crypto.randomUUID().slice(0, 6)}`,
    type: "user",
    role,
    emailAddress: email,
    displayName: email.split("@")[0],
  };
  record.permissions.push(entry);
  record.file.shared = record.permissions.length > 1;
  saveDb(db);
  return record.permissions;
}

export function removeDemoPermission(sheetId: string, permId: string): PermissionEntry[] {
  const db = ensureDb();
  const record = db.demoSheets.find((d) => d.file.id === sheetId);
  if (!record) return [];
  record.permissions = record.permissions.filter((p) => p.id !== permId || p.role === "owner");
  record.file.shared = record.permissions.length > 1;
  saveDb(db);
  return record.permissions;
}

export function getDemoRevisions(sheetId: string): RevisionEntry[] {
  const db = ensureDb();
  return db.demoSheets.find((d) => d.file.id === sheetId)?.revisions ?? [];
}

export function getDemoSheetRecord(sheetId: string): DemoSheetRecord | undefined {
  const db = ensureDb();
  return db.demoSheets.find((d) => d.file.id === sheetId);
}
