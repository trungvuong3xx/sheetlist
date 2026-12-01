import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import { getAuthorizedGoogleClients, getSessionFromCookies } from "@/lib/google";
import {
  addActivityLog,
  getDemoSheetRecord,
  upsertMetadata,
} from "@/lib/store";

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").trim() || "spreadsheet";
}

function buildWorkbookBuffer(tabs: Record<string, string[][]>, format: "xlsx" | "csv"): Buffer {
  const wb = XLSX.utils.book_new();
  const tabNames = Object.keys(tabs);
  for (const tabName of tabNames) {
    const ws = XLSX.utils.aoa_to_sheet(tabs[tabName] || [[]]);
    XLSX.utils.book_append_sheet(wb, ws, tabName.slice(0, 31));
  }
  if (format === "csv") {
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const csv = XLSX.utils.sheet_to_csv(firstSheet);
    return Buffer.from("\uFEFF" + csv, "utf-8");
  }
  const arr = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return Buffer.from(arr);
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromCookies();

  try {
    const body = await request.json();
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
    const format: "xlsx" | "csv" = body.format === "csv" ? "csv" : "xlsx";

    if (ids.length === 0) {
      return NextResponse.json({ error: "Chưa chọn file nào để xuất" }, { status: 400 });
    }

    const exportedFiles: { filename: string; buffer: Buffer }[] = [];
    const now = new Date().toISOString();

    for (const id of ids) {
      if (!session || id.startsWith("demo-")) {
        const record = getDemoSheetRecord(id);
        if (!record) continue;
        const buffer = buildWorkbookBuffer(record.tabs, format);
        const filename = `${sanitizeFilename(record.file.name)}.${format}`;
        exportedFiles.push({ filename, buffer });

        upsertMetadata(id, { lastExportedAt: now });
        addActivityLog({
          sheetId: id,
          sheetName: record.file.name,
          action: "export",
          actor: "demo@gsheetmanager.local",
          detail: `Xuất bản sao lưu định dạng ${format.toUpperCase()}`,
        });
      } else {
        const { drive } = getAuthorizedGoogleClients(session);
        const meta = await drive.files.get({ fileId: id, fields: "name" });
        const name = meta.data.name || id;
        const mimeType =
          format === "csv"
            ? "text/csv"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

        const res = await drive.files.export(
          { fileId: id, mimeType },
          { responseType: "arraybuffer" }
        );
        const buffer = Buffer.from(res.data as ArrayBuffer);
        const filename = `${sanitizeFilename(name)}.${format}`;
        exportedFiles.push({ filename, buffer });

        upsertMetadata(id, { lastExportedAt: now });
        addActivityLog({
          sheetId: id,
          sheetName: name,
          action: "export",
          actor: session.user.email,
          detail: `Xuất bản sao lưu định dạng ${format.toUpperCase()}`,
        });
      }
    }

    if (exportedFiles.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy file hợp lệ để xuất" }, { status: 404 });
    }

    if (exportedFiles.length === 1) {
      const single = exportedFiles[0];
      const contentType =
        format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      return new NextResponse(new Uint8Array(single.buffer), {
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(single.filename)}`,
        },
      });
    }

    const zip = new JSZip();
    for (const f of exportedFiles) {
      zip.file(f.filename, f.buffer);
    }
    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });
    const zipName = `gsheets-backup-${new Date().toISOString().slice(0, 10)}.zip`;

    return new NextResponse(new Uint8Array(zipBuffer), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipName}"`,
      },
    });
  } catch (err: unknown) {
    console.error("Export sheets error:", err);
    const message = err instanceof Error ? err.message : "Lỗi khi xuất dữ liệu";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
