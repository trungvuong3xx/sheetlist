import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedGoogleClients, getSessionFromCookies } from "@/lib/google";
import { getActivityLogs, getDemoRevisions } from "@/lib/store";
import type { RevisionEntry } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSessionFromCookies();

  try {
    const localLogs = getActivityLogs(id);
    let revisions: RevisionEntry[] = [];

    if (!session || id.startsWith("demo-")) {
      revisions = getDemoRevisions(id);
    } else {
      const { drive } = getAuthorizedGoogleClients(session);
      const res = await drive.revisions.list({
        fileId: id,
        pageSize: 30,
        fields: "revisions(id,modifiedTime,lastModifyingUser(displayName,emailAddress))",
      });
      revisions = (res.data.revisions || [])
        .map((r) => ({
          id: r.id || "",
          modifiedTime: r.modifiedTime || "",
          lastModifyingUser: r.lastModifyingUser
            ? {
                displayName: r.lastModifyingUser.displayName || undefined,
                emailAddress: r.lastModifyingUser.emailAddress || undefined,
              }
            : undefined,
          source: "google_drive" as const,
        }))
        .reverse();
    }

    return NextResponse.json({ revisions, logs: localLogs });
  } catch (err: unknown) {
    console.error("Get history error:", err);
    const message = err instanceof Error ? err.message : "Không thể tải lịch sử thay đổi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
