"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Tag,
  StickyNote,
  Users,
  History,
  Plus,
  Trash2,
  Loader2,
  Save,
  Shield,
  Clock,
} from "lucide-react";
import type {
  ActivityLog,
  PermissionEntry,
  RevisionEntry,
  SheetFile,
} from "@/lib/types";

interface SheetDetailDrawerProps {
  sheet: SheetFile;
  categories: string[];
  initialTab?: "meta" | "permissions" | "history";
  onClose: () => void;
  onUpdated: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  owner: "Chủ sở hữu",
  organizer: "Quản trị",
  fileOrganizer: "Quản lý tệp",
  writer: "Chỉnh sửa (Editor)",
  commenter: "Nhận xét (Commenter)",
  reader: "Chỉ xem (Viewer)",
};

export default function SheetDetailDrawer({
  sheet,
  categories,
  initialTab = "meta",
  onClose,
  onUpdated,
}: SheetDetailDrawerProps) {
  const [tab, setTab] = useState<"meta" | "permissions" | "history">(initialTab);

  // Meta state
  const [category, setCategory] = useState(sheet.category);
  const [tags, setTags] = useState<string[]>(sheet.tags);
  const [tagInput, setTagInput] = useState("");
  const [notes, setNotes] = useState(sheet.notes);
  const [savingMeta, setSavingMeta] = useState(false);

  // Permissions state
  const [permissions, setPermissions] = useState<PermissionEntry[]>([]);
  const [loadingPerms, setLoadingPerms] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [shareRole, setShareRole] = useState<"reader" | "commenter" | "writer">("reader");
  const [sharing, setSharing] = useState(false);

  // History state
  const [revisions, setRevisions] = useState<RevisionEntry[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCategory(sheet.category);
    setTags(sheet.tags);
    setNotes(sheet.notes);
  }, [sheet]);

  const fetchPermissions = async () => {
    setLoadingPerms(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}/permissions`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể tải quyền chia sẻ");
      setPermissions(data.permissions || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi tải quyền");
    } finally {
      setLoadingPerms(false);
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}/history`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể tải lịch sử");
      setRevisions(data.revisions || []);
      setLogs(data.logs || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi tải lịch sử");
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (tab === "permissions") fetchPermissions();
    if (tab === "history") fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, sheet.id]);

  const handleAddTag = () => {
    const clean = tagInput.trim();
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setTagInput("");
  };

  const handleSaveMeta = async () => {
    setSavingMeta(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}/meta`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          tags,
          notes,
          sheetName: sheet.name,
        }),
      });
      if (!res.ok) throw new Error("Không thể lưu thông tin");
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi lưu metadata");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAddPermission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareEmail.trim()) return;
    setSharing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}/permissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: shareEmail.trim(),
          role: shareRole,
          sheetName: sheet.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể chia sẻ");
      setPermissions(data.permissions || []);
      setShareEmail("");
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi chia sẻ");
    } finally {
      setSharing(false);
    }
  };

  const handleRemovePermission = async (permissionId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/sheets/${sheet.id}/permissions?permissionId=${encodeURIComponent(
          permissionId
        )}&sheetName=${encodeURIComponent(sheet.name)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể xóa quyền");
      setPermissions(data.permissions || []);
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi xóa quyền");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 pr-3">
            <h3 className="truncate text-base font-semibold text-slate-900">
              {sheet.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              ID: <span className="font-mono">{sheet.id}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5">
          <button
            onClick={() => setTab("meta")}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "meta"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" /> Phân loại & Ghi chú
          </button>
          <button
            onClick={() => setTab("permissions")}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "permissions"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Quyền chia sẻ
          </button>
          <button
            onClick={() => setTab("history")}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "history"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <History className="h-3.5 w-3.5" /> Lịch sử thay đổi
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          {tab === "meta" && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Danh mục
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tags
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200"
                    >
                      <Tag className="h-3 w-3" />
                      {t}
                      <button
                        onClick={() => setTags(tags.filter((x) => x !== t))}
                        className="ml-0.5 text-emerald-500 hover:text-emerald-900"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Nhập tag mới và nhấn Enter..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Thêm
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Ghi chú nội bộ
                </label>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi chú mục đích file, người phụ trách, chu kỳ cập nhật..."
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                onClick={handleSaveMeta}
                disabled={savingMeta}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingMeta ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Lưu phân loại & ghi chú
              </button>
            </div>
          )}

          {tab === "permissions" && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddPermission}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-700">
                  Thêm người được chia sẻ
                </div>
                <input
                  type="email"
                  required
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  placeholder="email@domain.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={shareRole}
                    onChange={(e) =>
                      setShareRole(e.target.value as "reader" | "commenter" | "writer")
                    }
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="reader">Chỉ xem (Viewer)</option>
                    <option value="commenter">Nhận xét (Commenter)</option>
                    <option value="writer">Chỉnh sửa (Editor)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={sharing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {sharing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Chia sẻ
                  </button>
                </div>
              </form>

              <div>
                <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Danh sách quyền hiện tại
                </h4>
                {loadingPerms ? (
                  <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Đang tải...
                  </div>
                ) : permissions.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa có thông tin quyền.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {permissions.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                            <Shield className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-800">
                              {p.displayName || p.emailAddress || p.type}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">
                              {p.emailAddress || "Công khai / Domain"} •{" "}
                              <span className="font-medium text-emerald-700">
                                {ROLE_LABELS[p.role] || p.role}
                              </span>
                            </div>
                          </div>
                        </div>
                        {p.role !== "owner" && (
                          <button
                            onClick={() => handleRemovePermission(p.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Thu hồi quyền"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "history" && (
            <div className="space-y-6">
              {loadingHistory ? (
                <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang tải lịch sử...
                </div>
              ) : (
                <>
                  <div>
                    <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Nhật ký thao tác trên hệ thống
                    </h4>
                    {logs.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Chưa có thao tác nào được ghi nhận.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {logs.map((log) => (
                          <div
                            key={log.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                          >
                            <div className="flex items-center justify-between text-xs font-medium text-slate-800">
                              <span>{log.detail}</span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                              <span>{log.actor}</span>
                              <span>•</span>
                              <span>
                                {new Date(log.timestamp).toLocaleString("vi-VN")}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Phiên bản Google Drive (Revisions)
                    </h4>
                    {revisions.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Không có dữ liệu phiên bản.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {revisions.map((rev) => (
                          <div
                            key={rev.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <Clock className="h-4 w-4 text-slate-400" />
                              <div>
                                <div className="font-medium text-slate-800">
                                  {rev.lastModifyingUser?.displayName ||
                                    rev.lastModifyingUser?.emailAddress ||
                                    "Người dùng Google"}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {new Date(rev.modifiedTime).toLocaleString("vi-VN")}
                                </div>
                              </div>
                            </div>
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-500">
                              {rev.id}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
