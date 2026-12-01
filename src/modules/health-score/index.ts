import type { AuditFactSheet, DetectedIssue } from "@/modules/audit-engine";

export interface HealthScoreBreakdown {
  overall: number;
  formula: number;
  data: number;
  structure: number;
  performance: number;
  format: number;
}

const SEVERITY_PENALTY: Record<DetectedIssue["severity"], number> = {
  critical: 25,
  high: 14,
  medium: 7,
  low: 3,
};

function computeCategoryScore(issues: DetectedIssue[], category: DetectedIssue["category"]): number {
  let score = 100;
  for (const issue of issues) {
    if (issue.category === category) {
      score -= SEVERITY_PENALTY[issue.severity] ?? 5;
    }
  }
  return Math.max(0, Math.min(100, score));
}

export function calculateHealthScore(factSheet: AuditFactSheet): HealthScoreBreakdown {
  const formula = computeCategoryScore(factSheet.issues, "formula");
  const data = computeCategoryScore(factSheet.issues, "data");
  const structure = computeCategoryScore(factSheet.issues, "structure");
  const performance = computeCategoryScore(factSheet.issues, "performance");
  const format = computeCategoryScore(factSheet.issues, "format");

  const overall = Math.round(
    formula * 0.3 +
      data * 0.25 +
      structure * 0.15 +
      performance * 0.15 +
      format * 0.15
  );

  return {
    overall,
    formula,
    data,
    structure,
    performance,
    format,
  };
}
