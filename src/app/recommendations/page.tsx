"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Sparkles, Loader2, ArrowRight, CheckCircle2 } from "lucide-react";

interface OpenIssue {
  id: string;
  category: string;
  severity: string;
  location: string;
  problem: string;
  recommendation: string;
  difficulty: string;
  report: {
    sheetId: string;
    sheet: { id: string; title: string };
  };
}

export default function RecommendationsPage() {
  const [issues, setIssues] = useState<OpenIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sheets");
      const data = await res.json();
      setIssues(data.openIssues || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = issues.filter(
    (i) => severityFilter === "all" || i.severity === severityFilter
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Đề xuất cải tiến từ AI</h1>
            <p className="text-xs text-slate-500">
              Tổng hợp toàn bộ vấn đề đang mở và phương án tối ưu từ tất cả Google Sheets.
            </p>
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            {["all", "critical", "high", "medium", "low"].map((sev) => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                  severityFilter === sev
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                {sev === "all" ? "Tất cả" : sev}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
            Đang tải đề xuất...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
            <div className="text-sm font-medium text-slate-800">
              Không có đề xuất nào đang mở!
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Hãy chạy AI Audit trên các file Google Sheets để AI phân tích và gợi ý cải tiến.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((iss) => (
              <div
                key={iss.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-bold uppercase text-rose-700">
                      {iss.severity}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                      {iss.location}
                    </span>
                    <span className="text-xs text-slate-500">
                      • {iss.report.sheet.title}
                    </span>
                  </div>
                  <Link
                    href={`/sheets/${iss.report.sheet.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Xem file <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="text-sm font-medium text-slate-900">{iss.problem}</div>
                <div className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900">
                  <strong>Đề xuất: </strong>
                  {iss.recommendation}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
