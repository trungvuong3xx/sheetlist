"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import HealthScoreBadge from "@/components/HealthScoreBadge";
import {
  ArrowLeft,
  Sparkles,
  MessageSquare,
  Table2,
  Activity,
  Loader2,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Send,
  Shield,
  ExternalLink,
  Check,
  X,
} from "lucide-react";

interface AuditIssue {
  id: string;
  category: string;
  severity: string;
  certainty: string;
  location: string;
  problem: string;
  cause: string;
  impact: string;
  recommendation: string;
  expectedBenefit: string;
  difficulty: string;
  status: string;
}

interface AuditReport {
  id: string;
  healthScore: number;
  scoreBreakdownJson: string;
  structureSummaryJson: string;
  aiExecutiveSummary: string;
  aiMode: string;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  formulaCount: number;
  errorCount: number;
  createdAt: string;
  issues: AuditIssue[];
}

interface ActionProposal {
  id: string;
  targetRange: string;
  actionType: string;
  description: string;
  afterValueJson: string;
  status: string;
}

interface ChatMessage {
  id: string;
  role: string;
  content: string;
  toolCallsJson: string | null;
  proposalId: string | null;
  createdAt: string;
}

interface MonitorSnapshot {
  id: string;
  structureHash: string;
  formulaCount: number;
  errorCount: number;
  healthScore: number;
  diffSummary: string;
  createdAt: string;
}

interface TabSnapshot {
  title: string;
  formattedValues: string[][];
  formulas: string[][];
}

interface SheetDetail {
  id: string;
  spreadsheetId: string;
  title: string;
  url: string;
  ownerEmail: string;
  aiPermissionLevel: string;
  healthScore: number | null;
  purposeNote: string;
  monitorSchedule: string;
  maskSensitiveData: boolean;
  isDemo: boolean;
  auditReports: AuditReport[];
  chatMessages: ChatMessage[];
  actionProposals: ActionProposal[];
  monitorSnapshots: MonitorSnapshot[];
}

const SEVERITY_BADGE: Record<string, string> = {
  critical: "bg-rose-100 text-rose-800 border-rose-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  medium: "bg-amber-100 text-amber-800 border-amber-200",
  low: "bg-slate-100 text-slate-700 border-slate-200",
};

function SheetDetailContent() {
  const params = useParams<{ id: string }>();
  const sheetId = params.id;

  const [sheet, setSheet] = useState<SheetDetail | null>(null);
  const [tabs, setTabs] = useState<TabSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"audit" | "chat" | "preview" | "monitor">("audit");

  // Audit state
  const [auditing, setAuditing] = useState(false);
  const [expandedIssueIds, setExpandedIssueIds] = useState<Record<string, boolean>>({});
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Chat state
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  // Preview state
  const [previewTabIdx, setPreviewTabIdx] = useState(0);
  const [showFormulas, setShowFormulas] = useState(false);

  // Settings state
  const [noteInput, setNoteInput] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sheets/${sheetId}`);
      const data = await res.json();
      if (data.sheet) {
        setSheet(data.sheet);
        setNoteInput(data.sheet.purposeNote || "");
      }
      if (data.snapshot?.tabs) {
        setTabs(data.snapshot.tabs);
      }
    } finally {
      setLoading(false);
    }
  }, [sheetId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleRunAudit = async () => {
    setAuditing(true);
    try {
      const res = await fetch(`/api/sheets/${sheetId}/audit`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit thất bại");
      await loadDetail();
      setActiveTab("audit");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi chạy Audit");
    } finally {
      setAuditing(false);
    }
  };

  const handleChangeAILevel = async (level: string) => {
    if (!sheet) return;
    setSheet({ ...sheet, aiPermissionLevel: level });
    await fetch(`/api/sheets/${sheet.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aiPermissionLevel: level }),
    });
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || sendingChat) return;
    const msg = chatInput.trim();
    setChatInput("");
    setSendingChat(true);
    try {
      const res = await fetch(`/api/sheets/${sheetId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi chat");
      await loadDetail();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi gửi tin nhắn");
    } finally {
      setSendingChat(false);
    }
  };

  const handleProposalAction = async (proposalId: string, action: "execute" | "reject") => {
    const res = await fetch(`/api/proposals/${proposalId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Không thể thực thi");
      return;
    }
    await loadDetail();
  };

  const handleIssueStatus = async (issueId: string, status: "open" | "resolved") => {
    await fetch(`/api/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadDetail();
  };

  const handleSaveMonitorSettings = async (patch: Record<string, unknown>) => {
    if (!sheet) return;
    setSavingMeta(true);
    try {
      await fetch(`/api/sheets/${sheet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      await loadDetail();
    } finally {
      setSavingMeta(false);
    }
  };

  if (loading && !sheet) {
    return (
      <AppShell>
        <div className="flex h-[60vh] items-center justify-center text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Đang tải chi tiết bảng tính...
        </div>
      </AppShell>
    );
  }

  if (!sheet) {
    return (
      <AppShell>
        <div className="p-8 text-center">
          <p className="text-sm text-slate-600">Không tìm thấy bảng tính.</p>
          <Link href="/sheets" className="mt-2 inline-block text-xs text-emerald-600 underline">
            Quay lại danh sách
          </Link>
        </div>
      </AppShell>
    );
  }

  const latestReport = sheet.auditReports[0] || null;
  const scoreBreakdown = latestReport
    ? (JSON.parse(latestReport.scoreBreakdownJson) as Record<string, number>)
    : null;
  const filteredIssues = (latestReport?.issues || []).filter(
    (iss) => categoryFilter === "all" || iss.category === categoryFilter
  );

  const currentPreviewTab = tabs[previewTabIdx] || tabs[0];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-5">
        {/* Top Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href="/sheets"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Danh sách Google Sheets
              </Link>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl truncate">
                {sheet.title}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono text-[11px]">{sheet.spreadsheetId}</span>
                {!sheet.isDemo && (
                  <a
                    href={sheet.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-600 hover:underline"
                  >
                    Mở Google Sheets <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <HealthScoreBadge score={sheet.healthScore} size="lg" />
              <button
                onClick={handleRunAudit}
                disabled={auditing}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
              >
                {auditing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {auditing ? "AI đang kiểm toán..." : "Chạy AI Audit ngay"}
              </button>
            </div>
          </div>

          {/* 3-Level AI Permission Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Shield className="h-4 w-4 text-emerald-600" />
              <span className="font-semibold">Cấp độ quyền AI:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "readonly", label: "Cấp 1: Read-Only" },
                { id: "suggestion", label: "Cấp 2: Suggestion" },
                { id: "execute", label: "Cấp 3: Execute (Có xác nhận)" },
              ].map((lvl) => (
                <button
                  key={lvl.id}
                  onClick={() => handleChangeAILevel(lvl.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    sheet.aiPermissionLevel === lvl.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: "audit", label: "Báo cáo AI Audit", icon: Sparkles },
            { id: "chat", label: "Chat AI theo file", icon: MessageSquare },
            { id: "preview", label: "Dữ liệu & Công thức", icon: Table2 },
            { id: "monitor", label: "Giám sát & Cấu hình", icon: Activity },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: AI AUDIT REPORT */}
        {activeTab === "audit" && (
          <div className="space-y-4">
            {!latestReport ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <Sparkles className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Chưa có báo cáo kiểm toán nào
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Bấm nút &ldquo;Chạy AI Audit ngay&rdquo; ở góc trên để AI quét toàn bộ cấu trúc, công thức, dữ liệu và chấm điểm Health Score.
                </p>
              </div>
            ) : (
              <>
                {/* Executive Summary & 5-Pillar Score */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Đánh giá tổng quan từ AI Auditor
                      </h3>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {latestReport.aiMode === "gemini" ? "Gemini 2.5 Flash" : "Heuristic Engine"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                      {latestReport.aiExecutiveSummary}
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-500">
                      <span>Công thức: <strong>{latestReport.formulaCount}</strong></span>
                      <span>•</span>
                      <span>Lỗi trực tiếp: <strong className="text-rose-600">{latestReport.errorCount}</strong></span>
                      <span>•</span>
                      <span>Lúc: {new Date(latestReport.createdAt).toLocaleString("vi-VN")}</span>
                    </div>
                  </div>

                  {scoreBreakdown && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Chi tiết AI Health Score
                      </h3>
                      {[
                        { key: "formula", label: "Công thức (30%)" },
                        { key: "data", label: "Dữ liệu (25%)" },
                        { key: "structure", label: "Cấu trúc (15%)" },
                        { key: "performance", label: "Hiệu năng (15%)" },
                        { key: "format", label: "Trình bày (15%)" },
                      ].map((item) => {
                        const val = scoreBreakdown[item.key] ?? 100;
                        return (
                          <div key={item.key} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-600">{item.label}</span>
                              <span className="font-semibold text-slate-900">{val}/100</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  val >= 80
                                    ? "bg-emerald-500"
                                    : val >= 50
                                    ? "bg-amber-500"
                                    : "bg-rose-500"
                                }`}
                                style={{ width: `${val}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Issues & Recommendations List */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Chi tiết lỗi & Đề xuất cải tiến ({filteredIssues.length})
                    </h3>
                    <div className="flex gap-1 overflow-x-auto">
                      {[
                        { id: "all", label: "Tất cả" },
                        { id: "formula", label: "Công thức" },
                        { id: "data", label: "Dữ liệu" },
                        { id: "performance", label: "Hiệu năng" },
                        { id: "format", label: "Trình bày" },
                      ].map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setCategoryFilter(c.id)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                            categoryFilter === c.id
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {filteredIssues.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        Không có vấn đề nào trong nhóm này.
                      </div>
                    ) : (
                      filteredIssues.map((iss) => {
                        const expanded = Boolean(expandedIssueIds[iss.id]);
                        return (
                          <div
                            key={iss.id}
                            className={`p-4 transition ${
                              iss.status === "resolved" ? "bg-slate-50/70 opacity-65" : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                      SEVERITY_BADGE[iss.severity] || SEVERITY_BADGE.low
                                    }`}
                                  >
                                    {iss.severity}
                                  </span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                    {iss.location}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                      iss.certainty === "confirmed"
                                        ? "bg-rose-50 text-rose-700"
                                        : "bg-amber-50 text-amber-700"
                                    }`}
                                  >
                                    {iss.certainty === "confirmed"
                                      ? "Lỗi chắc chắn"
                                      : "Cảnh báo nghi ngờ"}
                                  </span>
                                </div>
                                <div className="text-xs sm:text-sm font-medium text-slate-900">
                                  {iss.problem}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() =>
                                    handleIssueStatus(
                                      iss.id,
                                      iss.status === "resolved" ? "open" : "resolved"
                                    )
                                  }
                                  className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                                    iss.status === "resolved"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  {iss.status === "resolved" ? "Đã xử lý" : "Đánh dấu xong"}
                                </button>
                                <button
                                  onClick={() =>
                                    setExpandedIssueIds((p) => ({ ...p, [iss.id]: !expanded }))
                                  }
                                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                                >
                                  {expanded ? (
                                    <ChevronUp className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {expanded && (
                              <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2">
                                <div>
                                  <span className="font-semibold text-slate-900">Nguyên nhân: </span>
                                  {iss.cause}
                                </div>
                                <div>
                                  <span className="font-semibold text-slate-900">Ảnh hưởng: </span>
                                  {iss.impact}
                                </div>
                                <div className="sm:col-span-2">
                                  <span className="font-semibold text-emerald-800">
                                    Phương án khắc phục:{" "}
                                  </span>
                                  {iss.recommendation}
                                </div>
                                <div>
                                  <span className="font-semibold text-slate-900">Lợi ích: </span>
                                  {iss.expectedBenefit}
                                </div>
                                <div>
                                  <span className="font-semibold text-slate-900">Độ khó: </span>
                                  {iss.difficulty}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: CHAT AI */}
        {activeTab === "chat" && (
          <div className="flex h-[65vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Hỏi bất cứ điều gì về dữ liệu, công thức hoặc đề xuất tối ưu cho{" "}
              <strong>{sheet.title}</strong>.
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {sheet.chatMessages.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                  <p>Gợi ý câu hỏi nhanh:</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      "File này đang quản lý thông tin gì?",
                      "Có công thức nào bị lỗi hoặc ghi đè không?",
                      "Đề xuất công thức tối ưu cho bảng này",
                    ].map((q) => (
                      <button
                        key={q}
                        onClick={() => setChatInput(q)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sheet.chatMessages.map((m) => {
                const proposal = m.proposalId
                  ? sheet.actionProposals.find((p) => p.id === m.proposalId)
                  : null;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm whitespace-pre-wrap ${
                        m.role === "user"
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      {m.content}
                    </div>

                    {proposal && (
                      <div className="mt-2 w-full max-w-md rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold text-amber-900">
                          <span>Đề xuất chỉnh sửa: {proposal.targetRange}</span>
                          <span className="uppercase text-[10px]">{proposal.status}</span>
                        </div>
                        <p className="mt-1 text-amber-800">{proposal.description}</p>
                        <div className="mt-1.5 rounded bg-white px-2 py-1 font-mono text-[11px] text-slate-800 border border-amber-200">
                          {proposal.afterValueJson}
                        </div>
                        {proposal.status === "pending" && (
                          <div className="mt-2.5 flex gap-2">
                            <button
                              onClick={() => handleProposalAction(proposal.id, "execute")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" /> Xác nhận áp dụng (Cấp 3)
                            </button>
                            <button
                              onClick={() => handleProposalAction(proposal.id, "reject")}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" /> Từ chối
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {sendingChat && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  AI đang đọc dữ liệu thực tế từ Sheet...
                </div>
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              className="flex items-center gap-2 border-t border-slate-200 p-3"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Hỏi AI về dữ liệu, công thức tại ô cụ thể..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Gửi
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: DATA & FORMULA PREVIEW */}
        {activeTab === "preview" && (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div className="flex gap-1.5 overflow-x-auto">
                {tabs.map((t, idx) => (
                  <button
                    key={t.title}
                    onClick={() => setPreviewTabIdx(idx)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      idx === previewTabIdx
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowFormulas((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  showFormulas
                    ? "border-blue-300 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {showFormulas ? "Đang hiện Công thức (=)" : "Chuyển xem Công thức (=)"}
              </button>
            </div>

            <div className="overflow-x-auto">
              {currentPreviewTab ? (
                <table className="w-full border-collapse text-left text-xs">
                  <tbody>
                    {(showFormulas
                      ? currentPreviewTab.formulas
                      : currentPreviewTab.formattedValues
                    ).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx === 0 ? "bg-slate-100 font-semibold" : "border-t border-slate-100"}
                      >
                        <td className="w-10 border-r border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-mono text-[11px] text-slate-400">
                          {rIdx + 1}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`min-w-[120px] border-r border-slate-100 px-3 py-2 ${
                              cell.startsWith("#") ? "bg-rose-50 font-semibold text-rose-700" : ""
                            } ${showFormulas && cell.startsWith("=") ? "font-mono text-blue-700" : ""}`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                  Không có dữ liệu xem trước.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MONITOR & FILE SETTINGS */}
        {activeTab === "monitor" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Cấu hình giám sát & Bảo mật file
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lịch kiểm tra định kỳ (Change Monitor)
                </label>
                <select
                  value={sheet.monitorSchedule}
                  onChange={(e) =>
                    handleSaveMonitorSettings({ monitorSchedule: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="off">Tắt kiểm tra tự động</option>
                  <option value="daily">Hàng ngày (Daily)</option>
                  <option value="weekly">Hàng tuần (Weekly)</option>
                </select>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sheet.maskSensitiveData}
                  onChange={(e) =>
                    handleSaveMonitorSettings({ maskSensitiveData: e.target.checked })
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                Ẩn Email & Số điện thoại trước khi gửi mẫu dữ liệu sang AI
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú mục đích sử dụng
                </label>
                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
                <button
                  onClick={() => handleSaveMonitorSettings({ purposeNote: noteInput })}
                  disabled={savingMeta}
                  className="mt-2 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  {savingMeta ? "Đang lưu..." : "Lưu ghi chú"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Lịch sử biến động (Change Monitor)
              </h3>
              {sheet.monitorSnapshots.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Chưa có snapshot nào. Hãy chạy AI Audit để tạo mốc so sánh đầu tiên.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {sheet.monitorSnapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>Health Score: {snap.healthScore}/100</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          Hash: {snap.structureHash}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">{snap.diffSummary}</p>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {new Date(snap.createdAt).toLocaleString("vi-VN")} •{" "}
                        {snap.formulaCount} công thức • {snap.errorCount} lỗi
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function SheetDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Đang tải chi tiết bảng tính...
        </div>
      }
    >
      <SheetDetailContent />
    </Suspense>
  );
}
