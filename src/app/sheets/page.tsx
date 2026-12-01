"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import HealthScoreBadge from "@/components/HealthScoreBadge";
import {
  Search,
  Plus,
  RefreshCw,
  FileSpreadsheet,
  ArrowRight,
  Link2,
  Loader2,
  X,
  Star,
} from "lucide-react";

interface SheetRecord {
  id: string;
  spreadsheetId: string;
  title: string;
  url: string;
  ownerEmail: string;
  aiPermissionLevel: string;
  healthScore: number | null;
  purposeNote: string;
  starred: boolean;
  shared: boolean;
  isDemo: boolean;
  lastAuditedAt: string | null;
  googleModifiedAt: string;
  group: { id: string; name: string; color: string } | null;
  googleAccount: { id: string; email: string } | null;
}

interface GroupRecord {
  id: string;
  name: string;
}

interface AccountRecord {
  id: string;
  email: string;
}

export default function SheetsListPage() {
  const [sheets, setSheets] = useState<SheetRecord[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [healthFilter, setHealthFilter] = useState<"all" | "good" | "warn" | "critical">("all");

  // Add by URL modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);

  const loadSheets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sheets");
      const data = await res.json();
      setSheets(data.sheets || []);
      setGroups(data.groups || []);
      setAccounts(data.accounts || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSheets();
  }, []);

  const filtered = useMemo(() => {
    return sheets.filter((s) => {
      if (groupFilter !== "all" && s.group?.id !== groupFilter) return false;
      if (healthFilter === "good" && (s.healthScore === null || s.healthScore < 80))
        return false;
      if (
        healthFilter === "warn" &&
        (s.healthScore === null || s.healthScore < 50 || s.healthScore >= 80)
      )
        return false;
      if (healthFilter === "critical" && (s.healthScore === null || s.healthScore >= 50))
        return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          s.spreadsheetId.toLowerCase().includes(q) ||
          s.purposeNote.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sheets, groupFilter, healthFilter, search]);

  const handleAddByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: urlInput.trim(),
          title: titleInput.trim(),
          purposeNote: noteInput.trim(),
          groupId: selectedGroup || null,
          googleAccountId: selectedAccount || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể thêm file");
      setShowAddModal(false);
      setUrlInput("");
      setTitleInput("");
      setNoteInput("");
      await loadSheets();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi thêm file");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncDrive = async () => {
    if (accounts.length === 0) {
      alert("Bạn chưa kết nối tài khoản Google nào. Hãy vào mục Cài đặt để kết nối.");
      return;
    }
    setSyncingDrive(true);
    try {
      const res = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_drive",
          googleAccountId: accounts[0].id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Đồng bộ thất bại");
      await loadSheets();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi đồng bộ Drive");
    } finally {
      setSyncingDrive(false);
    }
  };

  const toggleStar = async (sheet: SheetRecord) => {
    await fetch(`/api/sheets/${sheet.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ starred: !sheet.starred }),
    });
    loadSheets();
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Quản lý Google Sheets</h1>
            <p className="text-xs text-slate-500">
              Quản lý tập trung, phân nhóm và truy cập AI Audit / Chat cho từng file.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSyncDrive}
              disabled={syncingDrive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingDrive ? "animate-spin" : ""}`} />
              Đồng bộ Drive
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Thêm bằng URL
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên file, ID, ghi chú..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">Tất cả nhóm</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={healthFilter}
              onChange={(e) =>
                setHealthFilter(e.target.value as "all" | "good" | "warn" | "critical")
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">Mọi Health Score</option>
              <option value="good">Tốt (80–100)</option>
              <option value="warn">Cảnh báo (50–79)</option>
              <option value="critical">Nguy cấp (&lt; 50)</option>
            </select>
          </div>
        </div>

        {/* List / Cards */}
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
            Đang tải danh sách...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Không tìm thấy bảng tính nào phù hợp.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        <FileSpreadsheet className="h-4 w-4" />
                      </div>
                      <Link
                        href={`/sheets/${s.id}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-emerald-700"
                      >
                        {s.title}
                      </Link>
                    </div>
                    <button
                      onClick={() => toggleStar(s)}
                      className="text-slate-300 hover:text-amber-400"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          s.starred ? "fill-amber-400 text-amber-400" : ""
                        }`}
                      />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs text-slate-500 min-h-[32px]">
                    {s.purposeNote || "Chưa có ghi chú mục đích sử dụng."}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <HealthScoreBadge score={s.healthScore} />
                    {s.group && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {s.group.name}
                      </span>
                    )}
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                      AI: {s.aiPermissionLevel}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <span className="truncate max-w-[140px]">
                    {s.googleAccount?.email || (s.isDemo ? "Chế độ Demo" : s.ownerEmail)}
                  </span>
                  <Link
                    href={`/sheets/${s.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                  >
                    Mở Audit & AI <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add by URL Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddByUrl}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-emerald-600" />
                <h3 className="text-base font-semibold text-slate-900">
                  Thêm Google Sheet bằng URL
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đường dẫn Google Sheet hoặc Spreadsheet ID *
              </label>
              <input
                type="text"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên gợi nhớ (tùy chọn)
              </label>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="VD: Bảng lương tháng 12"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nhóm / Dự án
                </label>
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="">-- Chọn nhóm --</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tài khoản Google
                </label>
                <select
                  value={selectedAccount}
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="">Demo / Nội bộ</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ghi chú mục đích sử dụng
              </label>
              <textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="File này dùng để theo dõi..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Thêm vào hệ thống
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
