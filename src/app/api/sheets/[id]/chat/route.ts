import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSpreadsheetSnapshot } from "@/modules/google-connector";
import { runSheetAIChat } from "@/modules/ai-orchestrator";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Nội dung tin nhắn trống" }, { status: 400 });
    }

    const sheet = await prisma.monitoredSheet.findUnique({
      where: { id },
      include: {
        googleAccount: true,
        auditReports: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { issues: { take: 10 } },
        },
      },
    });

    if (!sheet) {
      return NextResponse.json({ error: "Không tìm thấy bảng tính" }, { status: 404 });
    }

    await prisma.chatMessage.create({
      data: {
        sheetId: sheet.id,
        role: "user",
        content: message,
      },
    });

    const snapshot = await fetchSpreadsheetSnapshot(sheet, false);
    const latestIssues = sheet.auditReports[0]?.issues || [];
    const latestIssuesSummary =
      latestIssues.length > 0
        ? latestIssues.map((i) => `[${i.severity}] ${i.location}: ${i.problem}`).join("; ")
        : "Chưa có báo cáo lỗi gần đây.";

    const aiRes = await runSheetAIChat({
      sheetId: sheet.id,
      aiPermissionLevel: sheet.aiPermissionLevel,
      maskSensitive: sheet.maskSensitiveData,
      snapshot,
      userMessage: message,
      latestIssuesSummary,
    });

    const assistantMsg = await prisma.chatMessage.create({
      data: {
        sheetId: sheet.id,
        role: "assistant",
        content: aiRes.reply,
        toolCallsJson: JSON.stringify(aiRes.toolCalls),
        proposalId: aiRes.proposalId,
      },
    });

    const proposal = aiRes.proposalId
      ? await prisma.actionProposal.findUnique({ where: { id: aiRes.proposalId } })
      : null;

    return NextResponse.json({
      message: assistantMsg,
      proposal,
    });
  } catch (err: unknown) {
    console.error("Chat error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xử lý Chat AI" },
      { status: 500 }
    );
  }
}
