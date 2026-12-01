import { google } from "googleapis";
import type { GoogleAccount, MonitoredSheet } from "@prisma/client";
import { decryptText, encryptText } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { sheetCache } from "@/lib/cache";
import type { SpreadsheetSnapshot, TabSnapshot } from "./types";

const DEMO_SNAPSHOTS: Record<string, SpreadsheetSnapshot> = {
  "demo-finance-q4": {
    spreadsheetId: "demo-finance-q4",
    title: "Kế hoạch Tài chính & Thu Chi Q4 2026",
    url: "https://docs.google.com/spreadsheets/d/demo-finance-q4",
    fetchedAt: new Date().toISOString(),
    isDemo: true,
    tabs: [
      {
        sheetId: 0,
        title: "Thu_Chi",
        rowCount: 100,
        columnCount: 10,
        frozenRowCount: 1,
        frozenColumnCount: 0,
        hasFilter: true,
        conditionalFormatCount: 1,
        formattedValues: [
          ["Ngày", "Hạng mục", "Số lượng", "Đơn giá", "Thành tiền", "Thuế 10%", "Tổng cộng", "Trạng thái"],
          ["2026-10-05", "Doanh thu gói Enterprise", "5", "24000000", "120000000", "12000000", "132000000", "Đã thu"],
          ["2026-10-12", "Doanh thu gói Pro", "18", "5000000", "90000000", "9000000", "99000000", "Đã thu"],
          ["2026-10-20", "Chi phí Server Cloud", "1", "15000000", "15000000", "1500000", "16500000", "Đã chi"],
          ["15/11/2026", "Doanh thu tư vấn", "3", "18000000", "54000000", "5400000", "59400000", "Chờ duyệt"],
          ["2026-11-22", "Chi phí Ads Facebook", "0", "25000000", "#DIV/0!", "0", "#DIV/0!", "Lỗi"],
          ["2026-11-28", "Doanh thu gia hạn", "12", "5000000", "60000000", "", "60000000", "Đã thu"],
        ],
        formulas: [
          ["Ngày", "Hạng mục", "Số lượng", "Đơn giá", "Thành tiền", "Thuế 10%", "Tổng cộng", "Trạng thái"],
          ["2026-10-05", "Doanh thu gói Enterprise", "5", "24000000", "=C2*D2", "=E2*0.1", "=E2+F2", "Đã thu"],
          ["2026-10-12", "Doanh thu gói Pro", "18", "5000000", "=C3*D3", "=E3*0.1", "=E3+F3", "Đã thu"],
          ["2026-10-20", "Chi phí Server Cloud", "1", "15000000", "=C4*D4", "=E4*0.1", "=E4+F4", "Đã chi"],
          ["15/11/2026", "Doanh thu tư vấn", "3", "18000000", "=C5*D5", "=E5*0.1", "=E5+F5", "Chờ duyệt"],
          ["2026-11-22", "Chi phí Ads Facebook", "0", "25000000", "=D6/C6", "0", "=E6+F6", "Lỗi"],
          ["2026-11-28", "Doanh thu gia hạn", "12", "5000000", "60000000", "", "=E7+F7", "Đã thu"],
        ],
      },
      {
        sheetId: 1,
        title: "Tong_Hop",
        rowCount: 50,
        columnCount: 8,
        frozenRowCount: 0,
        frozenColumnCount: 0,
        hasFilter: false,
        conditionalFormatCount: 0,
        formattedValues: [
          ["Chỉ số", "Giá trị", "Ghi chú"],
          ["Tổng cộng Q4", "#DIV/0!", "Tham chiếu từ Thu_Chi"],
          ["Dữ liệu ngoài", "430000000", "Lấy từ file kế toán năm"],
          ["Cập nhật lúc", "2026-12-01", "Hàm NOW()"],
        ],
        formulas: [
          ["Chỉ số", "Giá trị", "Ghi chú"],
          ["Tổng cộng Q4", "=SUM(Thu_Chi!G2:G10000)", "Tham chiếu từ Thu_Chi"],
          ["Dữ liệu ngoài", "=IMPORTRANGE(\"https://docs.google.com/spreadsheets/d/ext123\",\"A1:B20\")", "Lấy từ file kế toán năm"],
          ["Cập nhật lúc", "=NOW()", "Hàm NOW()"],
        ],
      },
    ],
  },
  "demo-crm-vip": {
    spreadsheetId: "demo-crm-vip",
    title: "Danh sách Khách hàng VIP & Hợp đồng",
    url: "https://docs.google.com/spreadsheets/d/demo-crm-vip",
    fetchedAt: new Date().toISOString(),
    isDemo: true,
    tabs: [
      {
        sheetId: 0,
        title: "Khach_Hang",
        rowCount: 100,
        columnCount: 10,
        frozenRowCount: 1,
        frozenColumnCount: 1,
        hasFilter: true,
        conditionalFormatCount: 2,
        formattedValues: [
          ["Mã KH", "Doanh nghiệp", "Email", "Gói", "Giá trị HĐ", "Chiết khấu", "Thực thu"],
          ["KH001", "Công ty Công nghệ Sao Việt", "tuan@saoviet.vn", "Enterprise", "120000000", "10%", "108000000"],
          ["KH002", "Tập đoàn Phương Nam", "huong@phuongnam.vn", "Enterprise", "250000000", "15%", "212500000"],
          ["KH002", "Tập đoàn Phương Nam", "huong@phuongnam.vn", "Enterprise", "250000000", "15%", "212500000"],
          ["KH004", "Startup VnPayPlus", "", "Business Pro", "75000000", "0%", "75000000"],
        ],
        formulas: [
          ["Mã KH", "Doanh nghiệp", "Email", "Gói", "Giá trị HĐ", "Chiết khấu", "Thực thu"],
          ["KH001", "Công ty Công nghệ Sao Việt", "tuan@saoviet.vn", "Enterprise", "120000000", "0.1", "=E2*(1-F2)"],
          ["KH002", "Tập đoàn Phương Nam", "huong@phuongnam.vn", "Enterprise", "250000000", "0.15", "=E3*(1-F3)"],
          ["KH002", "Tập đoàn Phương Nam", "huong@phuongnam.vn", "Enterprise", "250000000", "0.15", "=E4*(1-F4)"],
          ["KH004", "Startup VnPayPlus", "", "Business Pro", "75000000", "0", "=E5*(1-F5)"],
        ],
      },
    ],
  },
  "demo-inventory": {
    spreadsheetId: "demo-inventory",
    title: "Theo dõi Nhập Xuất Tồn Kho 2026",
    url: "https://docs.google.com/spreadsheets/d/demo-inventory",
    fetchedAt: new Date().toISOString(),
    isDemo: true,
    tabs: [
      {
        sheetId: 0,
        title: "Ton_Kho",
        rowCount: 120,
        columnCount: 8,
        frozenRowCount: 1,
        frozenColumnCount: 0,
        hasFilter: true,
        conditionalFormatCount: 1,
        formattedValues: [
          ["SKU", "Tên sản phẩm", "Tồn đầu", "Nhập", "Xuất", "Tồn cuối", "Cảnh báo"],
          ["SP-101", "Màn hình Dell 27\"", "45", "20", "15", "50", "Đủ hàng"],
          ["SP-102", "Bàn phím Keychron K2", "120", "50", "85", "85", "Đủ hàng"],
          ["SP-103", "Chuột MX Master 3S", "60", "30", "42", "48", "Đủ hàng"],
          ["SP-104", "Ghế Ergonomic", "18", "10", "35", "-7", "Âm kho!"],
        ],
        formulas: [
          ["SKU", "Tên sản phẩm", "Tồn đầu", "Nhập", "Xuất", "Tồn cuối", "Cảnh báo"],
          ["SP-101", "Màn hình Dell 27\"", "45", "20", "15", "=C2+D2-E2", "=IF(F2<10,\"Cần nhập\",\"Đủ hàng\")"],
          ["SP-102", "Bàn phím Keychron K2", "120", "50", "85", "=C3+D3-E3", "=IF(F3<10,\"Cần nhập\",\"Đủ hàng\")"],
          ["SP-103", "Chuột MX Master 3S", "60", "30", "42", "=C4+D4-E4", "=IF(F4<10,\"Cần nhập\",\"Đủ hàng\")"],
          ["SP-104", "Ghế Ergonomic", "18", "10", "35", "=C5+D5-E5", "=IF(F5<0,\"Âm kho!\",\"Đủ hàng\")"],
        ],
      },
    ],
  },
};

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

export function isGoogleOAuthConfigured(): boolean {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return Boolean(
    id &&
      secret &&
      !id.includes("your-google-client-id") &&
      !secret.includes("your-google-client-secret")
  );
}

export function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID || "",
    process.env.GOOGLE_CLIENT_SECRET || "",
    process.env.GOOGLE_REDIRECT_URI || "http://localhost:3000/api/auth/callback"
  );
}

export function generateGoogleAuthUrl(accessMode: "readonly" | "write" = "write"): string {
  const client = createOAuthClient();
  const scopes = [
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    accessMode === "readonly"
      ? "https://www.googleapis.com/auth/drive.readonly"
      : "https://www.googleapis.com/auth/drive",
    accessMode === "readonly"
      ? "https://www.googleapis.com/auth/spreadsheets.readonly"
      : "https://www.googleapis.com/auth/spreadsheets",
  ];
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: scopes,
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: unknown) {
      attempt++;
      const status = (err as { code?: number; status?: number })?.code ?? (err as { status?: number })?.status;
      if (attempt >= retries || (status && status !== 429 && status < 500)) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
    }
  }
}

export async function getAuthorizedClientsForAccount(account: GoogleAccount) {
  const client = createOAuthClient();
  const accessToken = decryptText(account.encryptedAccessToken) || "";
  const refreshToken = account.encryptedRefreshToken
    ? decryptText(account.encryptedRefreshToken) || undefined
    : undefined;

  client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: account.tokenExpiry ? account.tokenExpiry.getTime() : undefined,
  });

  client.on("tokens", async (tokens) => {
    if (tokens.access_token) {
      await prisma.googleAccount.update({
        where: { id: account.id },
        data: {
          encryptedAccessToken: encryptText(tokens.access_token),
          ...(tokens.refresh_token
            ? { encryptedRefreshToken: encryptText(tokens.refresh_token) }
            : {}),
          ...(tokens.expiry_date ? { tokenExpiry: new Date(tokens.expiry_date) } : {}),
        },
      });
    }
  });

  return {
    drive: google.drive({ version: "v3", auth: client }),
    sheets: google.sheets({ version: "v4", auth: client }),
  };
}

export async function fetchSpreadsheetSnapshot(
  sheet: MonitoredSheet & { googleAccount?: GoogleAccount | null },
  forceRefresh = false
): Promise<SpreadsheetSnapshot> {
  const cacheKey = `snapshot:${sheet.spreadsheetId}`;
  if (!forceRefresh) {
    const cached = sheetCache.get<SpreadsheetSnapshot>(cacheKey);
    if (cached) return cached;
  }

  if (sheet.isDemo || !sheet.googleAccount) {
    const demo =
      DEMO_SNAPSHOTS[sheet.spreadsheetId] || {
        spreadsheetId: sheet.spreadsheetId,
        title: sheet.title,
        url: sheet.url,
        fetchedAt: new Date().toISOString(),
        isDemo: true,
        tabs: [
          {
            sheetId: 0,
            title: "Sheet1",
            rowCount: 50,
            columnCount: 6,
            frozenRowCount: 1,
            frozenColumnCount: 0,
            hasFilter: false,
            conditionalFormatCount: 0,
            formattedValues: [
              ["ID", "Tên", "Số lượng", "Đơn giá", "Thành tiền"],
              ["1", "Sản phẩm A", "10", "50000", "500000"],
              ["2", "Sản phẩm B", "5", "120000", "600000"],
            ],
            formulas: [
              ["ID", "Tên", "Số lượng", "Đơn giá", "Thành tiền"],
              ["1", "Sản phẩm A", "10", "50000", "=C2*D2"],
              ["2", "Sản phẩm B", "5", "120000", "=C3*D3"],
            ],
          },
        ],
      };
    sheetCache.set(cacheKey, demo);
    return demo;
  }

  const { sheets } = await getAuthorizedClientsForAccount(sheet.googleAccount);

  const meta = await withRetry(() =>
    sheets.spreadsheets.get({
      spreadsheetId: sheet.spreadsheetId,
      fields:
        "spreadsheetId,properties.title,spreadsheetUrl,sheets(properties(sheetId,title,gridProperties),basicFilter,conditionalFormats)",
    })
  );

  const tabMetaList = meta.data.sheets || [];
  const rangesFormatted = tabMetaList.map(
    (s) => `'${(s.properties?.title || "Sheet1").replace(/'/g, "''")}'!A1:Z300`
  );

  const [formattedRes, formulaRes] = await Promise.all([
    withRetry(() =>
      sheets.spreadsheets.values.batchGet({
        spreadsheetId: sheet.spreadsheetId,
        ranges: rangesFormatted,
        valueRenderOption: "FORMATTED_VALUE",
      })
    ),
    withRetry(() =>
      sheets.spreadsheets.values.batchGet({
        spreadsheetId: sheet.spreadsheetId,
        ranges: rangesFormatted,
        valueRenderOption: "FORMULA",
      })
    ),
  ]);

  const tabs: TabSnapshot[] = tabMetaList.map((s, idx) => {
    const props = s.properties;
    const fValues = (formattedRes.data.valueRanges?.[idx]?.values || []).map((r) =>
      r.map((c) => (c === null || c === undefined ? "" : String(c)))
    );
    const fFormulas = (formulaRes.data.valueRanges?.[idx]?.values || []).map((r) =>
      r.map((c) => (c === null || c === undefined ? "" : String(c)))
    );

    return {
      sheetId: props?.sheetId ?? idx,
      title: props?.title || `Sheet${idx + 1}`,
      rowCount: props?.gridProperties?.rowCount ?? fValues.length,
      columnCount: props?.gridProperties?.columnCount ?? 26,
      frozenRowCount: props?.gridProperties?.frozenRowCount ?? 0,
      frozenColumnCount: props?.gridProperties?.frozenColumnCount ?? 0,
      hasFilter: Boolean(s.basicFilter),
      conditionalFormatCount: (s.conditionalFormats || []).length,
      formattedValues: fValues.length > 0 ? fValues : [[""]],
      formulas: fFormulas.length > 0 ? fFormulas : [[""]],
    };
  });

  const snapshot: SpreadsheetSnapshot = {
    spreadsheetId: sheet.spreadsheetId,
    title: meta.data.properties?.title || sheet.title,
    url: meta.data.spreadsheetUrl || sheet.url,
    tabs,
    fetchedAt: new Date().toISOString(),
    isDemo: false,
  };

  sheetCache.set(cacheKey, snapshot);
  return snapshot;
}

export async function executeSheetUpdate(
  sheet: MonitoredSheet & { googleAccount?: GoogleAccount | null },
  targetRange: string,
  values: string[][]
): Promise<{ ok: boolean; mode: "google" | "demo" }> {
  if (sheet.isDemo || !sheet.googleAccount) {
    const demo = DEMO_SNAPSHOTS[sheet.spreadsheetId];
    if (demo) {
      const [tabPart, cellPart] = targetRange.includes("!")
        ? targetRange.split("!")
        : [demo.tabs[0]?.title || "Sheet1", targetRange];
      const cleanTab = tabPart.replace(/^'|'$/g, "");
      const tab = demo.tabs.find((t) => t.title === cleanTab) || demo.tabs[0];
      const match = cellPart.match(/^([A-Z]+)(\d+)/i);
      if (tab && match) {
        const colIdx = match[1]
          .toUpperCase()
          .split("")
          .reduce((acc, ch) => acc * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const rowIdx = parseInt(match[2], 10) - 1;
        for (let r = 0; r < values.length; r++) {
          while (tab.formulas.length <= rowIdx + r) tab.formulas.push([]);
          while (tab.formattedValues.length <= rowIdx + r) tab.formattedValues.push([]);
          for (let c = 0; c < values[r].length; c++) {
            tab.formulas[rowIdx + r][colIdx + c] = values[r][c];
            tab.formattedValues[rowIdx + r][colIdx + c] = values[r][c];
          }
        }
      }
    }
    sheetCache.invalidate(`snapshot:${sheet.spreadsheetId}`);
    return { ok: true, mode: "demo" };
  }

  const { sheets } = await getAuthorizedClientsForAccount(sheet.googleAccount);
  await withRetry(() =>
    sheets.spreadsheets.values.update({
      spreadsheetId: sheet.spreadsheetId,
      range: targetRange,
      valueInputOption: "USER_ENTERED",
      requestBody: { values },
    })
  );

  sheetCache.invalidate(`snapshot:${sheet.spreadsheetId}`);
  return { ok: true, mode: "google" };
}
