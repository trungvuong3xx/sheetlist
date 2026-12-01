import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSpreadsheetSnapshot } from "@/modules/google-connector";
import { runDeterministicAudit } from "@/modules/audit-engine";
import { calculateHealthScore } from "@/modules/health-score";

export async function POST() {
  const sheets = await prisma.monitoredSheet.findMany({
    where: { monitorSchedule: { not: "off" } },
    include: { googleAccount: true },
  });

  const results = [];
  for (const sheet of sheets) {
    try {
      const snapshot = await fetchSpreadsheetSnapshot(sheet, true);
      const factSheet = runDeterministicAudit(snapshot);
      const score = calculateHealthScore(factSheet);

      const prev = await prisma.monitorSnapshot.findFirst({
        where: { sheetId: sheet.id },
        orderBy: { createdAt: "desc" },
      });

      const diffSummary = prev
        ? `${prev.structureHash !== factSheet.structureHash ? "Có thay đổi công thức/cấu trúc. " : "Không đổi cấu trúc. "}Health Score: ${score.overall}/100 (lần trước ${prev.healthScore}).`
        : `Snapshot đầu tiên: Health Score ${score.overall}/100.`;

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

      results.push({ sheetId: sheet.id, title: sheet.title, healthScore: score.overall, diffSummary });
    } catch (err) {
      results.push({
        sheetId: sheet.id,
        title: sheet.title,
        error: err instanceof Error ? err.message : "Lỗi quét",
      });
    }
  }

  return NextResponse.json({ checked: results.length, results });
}
