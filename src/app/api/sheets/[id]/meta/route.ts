import { NextRequest, NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/google";
import { addActivityLog, upsertMetadata } from "@/lib/store";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSessionFromCookies();

  try {
    const body = await request.json();
    const patch: {
      category?: string;
      tags?: string[];
      notes?: string;
      starred?: boolean;
    } = {};

    if (typeof body.category === "string") patch.category = body.category;
    if (Array.isArray(body.tags)) patch.tags = body.tags.map((t: unknown) => String(t).trim()).filter(Boolean);
    if (typeof body.notes === "string") patch.notes = body.notes;
    if (typeof body.starred === "boolean") patch.starred = body.starred;

    const updated = upsertMetadata(id, patch);

    const changedParts: string[] = [];
    if (patch.category !== undefined) changedParts.push(`Danh mục: ${patch.category}`);
    if (patch.tags !== undefined) changedParts.push(`Tags: ${patch.tags.join(", ") || "trống"}`);
    if (patch.notes !== undefined) changedParts.push("Cập nhật ghi chú");
    if (patch.starred !== undefined) changedParts.push(patch.starred ? "Đánh dấu sao" : "Bỏ dấu sao");

    if (changedParts.length > 0) {
      addActivityLog({
        sheetId: id,
        sheetName: String(body.sheetName || id),
        action: "update_meta",
        actor: session?.user.email || "demo@gsheetmanager.local",
        detail: changedParts.join(" • "),
      });
    }

    return NextResponse.json({ metadata: updated });
  } catch (err: unknown) {
    console.error("Update meta error:", err);
    return NextResponse.json({ error: "Không thể cập nhật thông tin" }, { status: 500 });
  }
}
