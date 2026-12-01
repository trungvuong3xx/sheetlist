import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureInitialSeed } from "@/lib/seed";
import {
  extractSpreadsheetId,
  getAuthorizedClientsForAccount,
} from "@/modules/google-connector";

export async function GET() {
  await ensureInitialSeed();

  const [sheets, groups, accounts, openIssues, recentReports] = await Promise.all([
    prisma.monitoredSheet.findMany({
      include: {
        group: true,
        googleAccount: { select: { id: true, email: true, name: true } },
        auditReports: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            healthScore: true,
            criticalCount: true,
            highCount: true,
            mediumCount: true,
            lowCount: true,
            errorCount: true,
            formulaCount: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ starred: "desc" }, { updatedAt: "desc" }],
    }),
    prisma.sheetGroup.findMany({ orderBy: { name: "asc" } }),
    prisma.googleAccount.findMany({
      select: { id: true, email: true, name: true },
    }),
    prisma.auditIssue.findMany({
      where: { status: "open" },
      include: {
        report: {
          select: {
            sheetId: true,
            sheet: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.auditReport.findMany({
      include: {
        sheet: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  const auditedSheets = sheets.filter((s) => s.healthScore !== null);
  const avgHealthScore =
    auditedSheets.length > 0
      ? Math.round(
          auditedSheets.reduce((acc, s) => acc + (s.healthScore || 0), 0) /
            auditedSheets.length
        )
      : 0;

  const criticalOpen = openIssues.filter((i) => i.severity === "critical").length;

  return NextResponse.json({
    sheets,
    groups,
    accounts,
    kpis: {
      totalSheets: sheets.length,
      auditedCount: auditedSheets.length,
      totalOpenIssues: openIssues.length,
      criticalOpen,
      avgHealthScore,
    },
    openIssues,
    recentReports,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Create new group
    if (body.action === "create_group") {
      const name = String(body.name || "").trim();
      if (!name) return NextResponse.json({ error: "Thiếu tên nhóm" }, { status: 400 });
      const group = await prisma.sheetGroup.upsert({
        where: { name },
        update: { color: String(body.color || "#10b981") },
        create: { name, color: String(body.color || "#10b981") },
      });
      return NextResponse.json({ group });
    }

    // Sync sheets from connected Google Drive account
    if (body.action === "sync_drive") {
      const accountId = String(body.googleAccountId || "");
      const account = await prisma.googleAccount.findUnique({ where: { id: accountId } });
      if (!account) {
        return NextResponse.json({ error: "Không tìm thấy tài khoản Google" }, { status: 404 });
      }
      const { drive } = await getAuthorizedClientsForAccount(account);
      const res = await drive.files.list({
        q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
        pageSize: 50,
        orderBy: "modifiedTime desc",
        fields: "files(id,name,webViewLink,modifiedTime,owners(emailAddress),shared)",
      });

      let importedCount = 0;
      for (const f of res.data.files || []) {
        if (!f.id) continue;
        await prisma.monitoredSheet.upsert({
          where: { spreadsheetId: f.id },
          update: {
            title: f.name || "Untitled",
            url: f.webViewLink || `https://docs.google.com/spreadsheets/d/${f.id}`,
            shared: Boolean(f.shared),
            googleModifiedAt: f.modifiedTime ? new Date(f.modifiedTime) : new Date(),
            googleAccountId: account.id,
            isDemo: false,
          },
          create: {
            spreadsheetId: f.id,
            title: f.name || "Untitled",
            url: f.webViewLink || `https://docs.google.com/spreadsheets/d/${f.id}`,
            ownerEmail: f.owners?.[0]?.emailAddress || account.email,
            accessLevel: "writer",
            aiPermissionLevel: "suggestion",
            shared: Boolean(f.shared),
            googleModifiedAt: f.modifiedTime ? new Date(f.modifiedTime) : new Date(),
            googleAccountId: account.id,
            isDemo: false,
          },
        });
        importedCount++;
      }

      return NextResponse.json({ ok: true, importedCount });
    }

    // Add sheet by URL or ID
    const urlInput = String(body.url || "").trim();
    const spreadsheetId = extractSpreadsheetId(urlInput);
    if (!spreadsheetId) {
      return NextResponse.json(
        { error: "URL hoặc Spreadsheet ID không hợp lệ" },
        { status: 400 }
      );
    }

    let title = String(body.title || "").trim();
    let ownerEmail = "";
    let shared = false;
    let isDemo = true;
    let googleAccountId: string | null = body.googleAccountId || null;

    if (googleAccountId) {
      const account = await prisma.googleAccount.findUnique({
        where: { id: googleAccountId },
      });
      if (account) {
        try {
          const { drive } = await getAuthorizedClientsForAccount(account);
          const fileMeta = await drive.files.get({
            fileId: spreadsheetId,
            fields: "id,name,webViewLink,owners(emailAddress),shared,modifiedTime",
          });
          title = title || fileMeta.data.name || "Google Sheet";
          ownerEmail = fileMeta.data.owners?.[0]?.emailAddress || account.email;
          shared = Boolean(fileMeta.data.shared);
          isDemo = false;
        } catch {
          return NextResponse.json(
            { error: "Tài khoản Google này không có quyền truy cập file URL trên." },
            { status: 403 }
          );
        }
      }
    } else {
      googleAccountId = null;
    }

    const sheet = await prisma.monitoredSheet.upsert({
      where: { spreadsheetId },
      update: {
        title: title || `Sheet ${spreadsheetId.slice(0, 8)}`,
        purposeNote: String(body.purposeNote || ""),
        groupId: body.groupId || null,
        aiPermissionLevel: String(body.aiPermissionLevel || "suggestion"),
      },
      create: {
        spreadsheetId,
        title: title || `Sheet ${spreadsheetId.slice(0, 8)}`,
        url: urlInput.startsWith("http")
          ? urlInput
          : `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
        ownerEmail: ownerEmail || "demo@gsheetauditor.local",
        purposeNote: String(body.purposeNote || ""),
        groupId: body.groupId || null,
        aiPermissionLevel: String(body.aiPermissionLevel || "suggestion"),
        googleAccountId,
        shared,
        isDemo,
      },
    });

    return NextResponse.json({ sheet });
  } catch (err: unknown) {
    console.error("Sheets POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xử lý yêu cầu" },
      { status: 500 }
    );
  }
}
