import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSpreadsheetSnapshot } from "@/modules/google-connector";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sheet = await prisma.monitoredSheet.findUnique({
    where: { id },
    include: {
      group: true,
      googleAccount: { select: { id: true, email: true, name: true } },
      auditReports: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          issues: { orderBy: { createdAt: "asc" } },
        },
      },
      chatMessages: {
        orderBy: { createdAt: "asc" },
        take: 60,
      },
      actionProposals: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      monitorSnapshots: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!sheet) {
    return NextResponse.json({ error: "Không tìm thấy bảng tính" }, { status: 404 });
  }

  let snapshot = null;
  try {
    const fullSheet = await prisma.monitoredSheet.findUnique({
      where: { id },
      include: { googleAccount: true },
    });
    if (fullSheet) {
      snapshot = await fetchSpreadsheetSnapshot(fullSheet, false);
    }
  } catch {
    // non-fatal if offline
  }

  return NextResponse.json({ sheet, snapshot });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (typeof body.purposeNote === "string") data.purposeNote = body.purposeNote;
    if (typeof body.starred === "boolean") data.starred = body.starred;
    if (typeof body.maskSensitiveData === "boolean")
      data.maskSensitiveData = body.maskSensitiveData;
    if (typeof body.groupId === "string" || body.groupId === null)
      data.groupId = body.groupId;
    if (Array.isArray(body.tags)) data.tagsJson = JSON.stringify(body.tags);
    if (["readonly", "suggestion", "execute"].includes(body.aiPermissionLevel)) {
      data.aiPermissionLevel = body.aiPermissionLevel;
    }
    if (["off", "daily", "weekly"].includes(body.monitorSchedule)) {
      data.monitorSchedule = body.monitorSchedule;
    }

    const updated = await prisma.monitoredSheet.update({
      where: { id },
      data,
    });

    return NextResponse.json({ sheet: updated });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cập nhật thất bại" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await prisma.monitoredSheet.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
