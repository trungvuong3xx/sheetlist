import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSpreadsheetSnapshot } from "@/modules/google-connector";
import { runDeterministicAudit } from "@/modules/audit-engine";
import { calculateHealthScore } from "@/modules/health-score";
import { generateAuditExecutiveSummary } from "@/modules/ai-orchestrator";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sheet = await prisma.monitoredSheet.findUnique({
    where: { id },
    include: { googleAccount: true },
  });

  if (!sheet) {
    return NextResponse.json({ error: "Không tìm thấy bảng tính" }, { status: 404 });
  }

  try {
    const snapshot = await fetchSpreadsheetSnapshot(sheet, true);
    const factSheet = runDeterministicAudit(snapshot);
    const score = calculateHealthScore(factSheet);
    const { summary, aiMode } = await generateAuditExecutiveSummary(
      snapshot,
      factSheet,
      score,
      sheet.maskSensitiveData
    );

    const counts = {
      critical: factSheet.issues.filter((i) => i.severity === "critical").length,
      high: factSheet.issues.filter((i) => i.severity === "high").length,
      medium: factSheet.issues.filter((i) => i.severity === "medium").length,
      low: factSheet.issues.filter((i) => i.severity === "low").length,
    };

    const prevSnapshot = await prisma.monitorSnapshot.findFirst({
      where: { sheetId: sheet.id },
      orderBy: { createdAt: "desc" },
    });

    let diffSummary = "Lần kiểm toán đầu tiên.";
    if (prevSnapshot) {
      const scoreDiff = score.overall - prevSnapshot.healthScore;
      const errDiff = factSheet.totalErrors - prevSnapshot.errorCount;
      const hashChanged = prevSnapshot.structureHash !== factSheet.structureHash;
      diffSummary = [
        hashChanged ? "Cấu trúc/công thức có thay đổi." : "Cấu trúc không đổi.",
        `Health Score ${scoreDiff >= 0 ? `+${scoreDiff}` : scoreDiff} điểm.`,
        `Số lỗi công thức ${errDiff >= 0 ? `+${errDiff}` : errDiff}.`,
      ].join(" ");
    }

    const report = await prisma.auditReport.create({
      data: {
        sheetId: sheet.id,
        healthScore: score.overall,
        scoreBreakdownJson: JSON.stringify(score),
        structureSummaryJson: JSON.stringify({
          tabCount: factSheet.tabCount,
          totalRows: factSheet.totalRows,
          totalCols: factSheet.totalCols,
          tabs: factSheet.tabs,
        }),
        aiExecutiveSummary: summary,
        aiMode,
        criticalCount: counts.critical,
        highCount: counts.high,
        mediumCount: counts.medium,
        lowCount: counts.low,
        formulaCount: factSheet.totalFormulas,
        errorCount: factSheet.totalErrors,
        issues: {
          create: factSheet.issues.map((iss) => ({
            category: iss.category,
            severity: iss.severity,
            certainty: iss.certainty,
            location: iss.location,
            problem: iss.problem,
            cause: iss.cause,
            impact: iss.impact,
            recommendation: iss.recommendation,
            expectedBenefit: iss.expectedBenefit,
            difficulty: iss.difficulty,
            status: "open",
          })),
        },
      },
      include: { issues: true },
    });

    await prisma.monitorSnapshot.create({
      data: {
        sheetId: sheet.id,
        structureHash: factSheet.structureHash,
        formulaCount: factSheet.totalFormulas,
        errorCount: factSheet.totalErrors,
        healthScore: score.overall,
        diffSummary,
      },
    });

    await prisma.monitoredSheet.update({
      where: { id: sheet.id },
      data: {
        healthScore: score.overall,
        structureHash: factSheet.structureHash,
        lastAuditedAt: new Date(),
      },
    });

    return NextResponse.json({ report, diffSummary });
  } catch (err: unknown) {
    console.error("Audit run error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi chạy AI Audit" },
      { status: 500 }
    );
  }
}
