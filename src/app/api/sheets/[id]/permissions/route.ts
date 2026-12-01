import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedGoogleClients, getSessionFromCookies } from "@/lib/google";
import {
  addActivityLog,
  addDemoPermission,
  getDemoPermissions,
  removeDemoPermission,
} from "@/lib/store";
import type { PermissionEntry } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSessionFromCookies();

  try {
    if (!session || id.startsWith("demo-")) {
      return NextResponse.json({ permissions: getDemoPermissions(id) });
    }

    const { drive } = getAuthorizedGoogleClients(session);
    const res = await drive.permissions.list({
      fileId: id,
      fields: "permissions(id,type,role,emailAddress,displayName,photoLink)",
    });

    const permissions: PermissionEntry[] = (res.data.permissions || []).map((p) => ({
      id: p.id || "",
      type: (p.type as PermissionEntry["type"]) || "user",
      role: (p.role as PermissionEntry["role"]) || "reader",
      emailAddress: p.emailAddress || undefined,
      displayName: p.displayName || undefined,
      photoLink: p.photoLink || undefined,
    }));

    return NextResponse.json({ permissions });
  } catch (err: unknown) {
    console.error("List permissions error:", err);
    const message = err instanceof Error ? err.message : "Không thể tải danh sách quyền";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSessionFromCookies();

  try {
    const body = await request.json();
    const email = String(body.email || "").trim();
    const role = String(body.role || "reader") as PermissionEntry["role"];
    const sheetName = String(body.sheetName || id);

    if (!email) {
      return NextResponse.json({ error: "Vui lòng nhập email" }, { status: 400 });
    }

    if (!session || id.startsWith("demo-")) {
      const permissions = addDemoPermission(id, email, role);
      addActivityLog({
        sheetId: id,
        sheetName,
        action: "share_add",
        actor: "demo@gsheetmanager.local",
        detail: `Cấp quyền "${role}" cho ${email}`,
      });
      return NextResponse.json({ permissions });
    }

    const { drive } = getAuthorizedGoogleClients(session);
    await drive.permissions.create({
      fileId: id,
      sendNotificationEmail: true,
      requestBody: {
        type: "user",
        role,
        emailAddress: email,
      },
    });

    const res = await drive.permissions.list({
      fileId: id,
      fields: "permissions(id,type,role,emailAddress,displayName,photoLink)",
    });

    addActivityLog({
      sheetId: id,
      sheetName,
      action: "share_add",
      actor: session.user.email,
      detail: `Cấp quyền "${role}" cho ${email}`,
    });

    return NextResponse.json({ permissions: res.data.permissions || [] });
  } catch (err: unknown) {
    console.error("Add permission error:", err);
    const message = err instanceof Error ? err.message : "Không thể chia sẻ quyền";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const permissionId = searchParams.get("permissionId") || "";
  const sheetName = searchParams.get("sheetName") || id;
  const session = await getSessionFromCookies();

  if (!permissionId) {
    return NextResponse.json({ error: "Thiếu permissionId" }, { status: 400 });
  }

  try {
    if (!session || id.startsWith("demo-")) {
      const permissions = removeDemoPermission(id, permissionId);
      addActivityLog({
        sheetId: id,
        sheetName,
        action: "share_remove",
        actor: "demo@gsheetmanager.local",
        detail: `Thu hồi quyền chia sẻ (${permissionId})`,
      });
      return NextResponse.json({ permissions });
    }

    const { drive } = getAuthorizedGoogleClients(session);
    await drive.permissions.delete({
      fileId: id,
      permissionId,
    });

    const res = await drive.permissions.list({
      fileId: id,
      fields: "permissions(id,type,role,emailAddress,displayName,photoLink)",
    });

    addActivityLog({
      sheetId: id,
      sheetName,
      action: "share_remove",
      actor: session.user.email,
      detail: `Thu hồi quyền chia sẻ (${permissionId})`,
    });

    return NextResponse.json({ permissions: res.data.permissions || [] });
  } catch (err: unknown) {
    console.error("Delete permission error:", err);
    const message = err instanceof Error ? err.message : "Không thể xóa quyền";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
