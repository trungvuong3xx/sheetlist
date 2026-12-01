"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import HealthScoreBadge from "@/components/HealthScoreBadge";
import {
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Activity,
  ArrowRight,
  Loader2,
  Sparkles,
  Play,
} from "lucide-react";

interface SheetItem {
  id: string;
  title: string;
  healthScore: number | null;
  lastAuditedAt: string | null;
  isDemo: boolean;
  group?: { name: string; color: string } | null;
  auditReports: Array<{
    criticalCount: number;
    highCount: number;
    errorCount: number;
    createdAt: string;
  }>;
}

interface ReportItem {
  id: string;
  healthScore: number;
  criticalCount: number;
  highCount: number;
  createdAt: string;
  sheet: { id: string; title: string };
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState({
    totalSheets: 0,
    auditedCount: 0,
    totalOpenIssues: 0,
    criticalOpen: 0,
    avgHealthScore: 0,
  });
  const [sheets, setSheets] = useState<SheetItem[]>([]);
  const [recentReports, setRecentReports] = useState<ReportItem[]>([]);
  const [runningMonitor, setRunningMonitor] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sheets");
      const data = await res.json();
      setKpis(data.kpis || {});
      setSheets(data.sheets || []);
      setRecentReports(data.recentReports || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickMonitor = async () => {
    setRunningMonitor(true);
    try {
      await fetch("/api/monitor/run", { method: "POST" });
      await loadData();
    } finally {
      setRunningMonitor(false);
    }
  };

  const attentionSheets = sheets.filter(
    (s) =>
      (s.healthScore !== null && s.healthScore < 80) ||
      (s.auditReports[0]?.criticalCount || 0) > 0
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Trung tâm Giám sát Google Sheets
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              Tổng quan sức khỏe bảng tính, lỗi nghiêm trọng và lịch sử kiểm toán AI.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleQuickMonitor}
              disabled={runningMonitor}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {runningMonitor ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 text-emerald-600" />
              )}
              Quét giám sát ngay
            </button>
            <Link
              href="/sheets"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Quản lý Sheets <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Tổng số file</span>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? "—" : kpis.totalSheets}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {kpis.auditedCount} file đã kiểm toán
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Health Score TB</span>
              <Activity className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? "—" : `${kpis.avgHealthScore}/100`}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Đánh giá 5 tiêu chí
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Lỗi nghiêm trọng</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-rose-600">
              {loading ? "—" : kpis.criticalOpen}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Critical cần xử lý ngay
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Tổng đề xuất mở</span>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? "—" : kpis.totalOpenIssues}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              <Link href="/recommendations" className="text-emerald-600 hover:underline">
                Xem danh sách →
              </Link>
            </div>
          </div>
        </div>

        {/* Main 2-column section */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Files needing attention */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                File cần chú ý & ưu tiên kiểm tra
              </h2>
              <Link
                href="/sheets"
                className="text-xs font-medium text-emerald-600 hover:underline"
              >
                Tất cả file
              </Link>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải dữ liệu...
              </div>
            ) : attentionSheets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                <div className="text-sm font-medium text-slate-800">
                  Các file đã kiểm toán đều đang ở trạng thái tốt!
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Mở từng file để chạy AI Audit chuyên sâu hoặc Chat với AI.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {attentionSheets.map((s) => (
                  <Link
                    key={s.id}
                    href={`/sheets/${s.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900">
                        {s.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {s.group && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                            {s.group.name}
                          </span>
                        )}
                        {s.isDemo && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                            Demo
                          </span>
                        )}
                        <span>
                          {s.lastAuditedAt
                            ? `Audit: ${new Date(s.lastAuditedAt).toLocaleDateString("vi-VN")}`
                            : "Chưa chạy Audit"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <HealthScoreBadge score={s.healthScore} />
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent Audits */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Lịch sử kiểm tra gần nhất
              </h2>
              <Link
                href="/monitor"
                className="text-xs font-medium text-emerald-600 hover:underline"
              >
                Chi tiết
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {recentReports.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 text-center">
                  Chưa có phiên Audit nào. Hãy mở một file bất kỳ và bấm &ldquo;Chạy AI Audit&rdquo;.
                </div>
              ) : (
                recentReports.slice(0, 6).map((r) => (
                  <Link
                    key={r.id}
                    href={`/sheets/${r.sheet.id}`}
                    className="block px-5 py-3 hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-800">
                        {r.sheet.title}
                      </span>
                      <span className="text-xs font-bold text-emerald-700">
                        {r.healthScore}/100
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {r.criticalCount} Critical • {r.highCount} High
                      </span>
                      <span>
                        {new Date(r.createdAt).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
