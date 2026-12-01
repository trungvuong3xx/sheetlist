"use client";

import React from "react";

export default function HealthScoreBadge({
  score,
  size = "sm",
}: {
  score: number | null | undefined;
  size?: "sm" | "lg";
}) {
  if (score === null || score === undefined) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
        Chưa Audit
      </span>
    );
  }

  let colorClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
  let label = "Tốt";
  if (score < 50) {
    colorClass = "bg-rose-50 text-rose-700 border-rose-200";
    label = "Nguy cấp";
  } else if (score < 80) {
    colorClass = "bg-amber-50 text-amber-700 border-amber-200";
    label = "Cần chú ý";
  }

  if (size === "lg") {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 ${colorClass}`}
      >
        <span className="text-xl font-bold leading-none">{score}</span>
        <div className="text-left leading-tight">
          <div className="text-[10px] uppercase tracking-wider opacity-75">
            Health Score
          </div>
          <div className="text-xs font-semibold">{label}</div>
        </div>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}
    >
      <span>{score}/100</span>
      <span className="font-normal opacity-80">• {label}</span>
    </span>
  );
}
