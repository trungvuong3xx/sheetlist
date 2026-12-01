"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import HealthScoreBadge from "@/components/HealthScoreBadge";
import { Activity, Play, Loader2, ArrowRight } from "lucide-react";

interface ReportItem {
  id: string;
  healthScore: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  formulaCount: number;
  errorCount: number;
  createdAt: string;
  sheet: { id: string; title: string };
}

export default function MonitorPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sheets");
      const data = await res.json();
      setReports(data.recentReports || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunAll = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/monitor/run", { method: "POST" });
      const data = await res.json();
      alert(`Đã kiểm tra xong ${data.checked} file có bật lịch giám sát.`);
      await load();
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Lịch sử kiểm tra & Giám sát</h1>
            <p className="text-xs text-slate-500">
              Theo dõi biến động Health Score, lỗi phát sinh mới và lịch sử các lần Audit.
            </p>
          </div>
          <button
            onClick={handleRunAll}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Chạy quét giám sát ngay
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {loading ? (
            <div className="flex items-center justify-center py-14 text-xs text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
              Đang tải lịch sử...
            </div>
          ) : reports.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              <Activity className="mx-auto mb-2 h-7 w-7 text-slate-300" />
              Chưa có lịch sử kiểm tra nào.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.map((r) => (
                <Link
                  key={r.id}
                  href={`/sheets/${r.sheet.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {r.sheet.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {new Date(r.createdAt).toLocaleString("vi-VN")} • {r.formulaCount} công thức •{" "}
                      <span className="text-rose-600 font-medium">{r.criticalCount} Critical</span>,{" "}
                      {r.highCount} High
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <HealthScoreBadge score={r.healthScore} />
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
