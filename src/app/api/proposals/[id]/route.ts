import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeSheetUpdate } from "@/modules/google-connector";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const action = body.action === "reject" ? "reject" : "execute";

    const proposal = await prisma.actionProposal.findUnique({
      where: { id },
      include: {
        sheet: { include: { googleAccount: true } },
      },
    });

    if (!proposal) {
      return NextResponse.json({ error: "Không tìm thấy đề xuất" }, { status: 404 });
    }

    if (action === "reject") {
      const updated = await prisma.actionProposal.update({
        where: { id },
        data: { status: "rejected" },
      });
      return NextResponse.json({ proposal: updated });
    }

    // Level 3 Guard check
    if (proposal.sheet.aiPermissionLevel !== "execute") {
      return NextResponse.json(
        {
          error:
            "File này đang ở chế độ Read-Only hoặc Suggestion (Cấp 1/2). Hãy chuyển sang Cấp 3 (Execute) để cho phép ghi dữ liệu sau khi xác nhận.",
        },
        { status: 403 }
      );
    }

    const values = JSON.parse(proposal.afterValueJson) as string[][];
    await executeSheetUpdate(proposal.sheet, proposal.targetRange, values);

    const updated = await prisma.actionProposal.update({
      where: { id },
      data: {
        status: "executed",
        executedAt: new Date(),
      },
    });

    return NextResponse.json({ proposal: updated });
  } catch (err: unknown) {
    console.error("Proposal execution error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể thực thi đề xuất" },
      { status: 500 }
    );
  }
}
