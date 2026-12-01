"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Save,
  Plus,
  ExternalLink,
  Loader2,
  Table2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { SheetFile, SheetGridData } from "@/lib/types";

interface SheetEditorModalProps {
  sheet: SheetFile;
  onClose: () => void;
  onSaved: () => void;
}

function getColumnLabel(index: number): string {
  let label = "";
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

export default function SheetEditorModal({
  sheet,
  onClose,
  onSaved,
}: SheetEditorModalProps) {
  const [grid, setGrid] = useState<SheetGridData | null>(null);
  const [values, setValues] = useState<string[][]>([]);
  const [activeTab, setActiveTab] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const loadTab = async (tabName?: string) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const qs = tabName ? `?tab=${encodeURIComponent(tabName)}` : "";
      const res = await fetch(`/api/sheets/${sheet.id}${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi tải dữ liệu");
      setGrid(data);
      setActiveTab(data.activeTab);
      // Normalize rectangular grid
      const maxCols = Math.max(
        ...data.values.map((r: string[]) => r.length),
        5
      );
      const normalized = data.values.map((r: string[]) => {
        const copy = [...r];
        while (copy.length < maxCols) copy.push("");
        return copy;
      });
      setValues(normalized);
      setDirty(false);
    } catch (err: unknown) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Không thể tải dữ liệu",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTab();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.id]);

  const handleCellChange = (rIdx: number, cIdx: number, val: string) => {
    setValues((prev) => {
      const next = prev.map((row) => [...row]);
      next[rIdx][cIdx] = val;
      return next;
    });
    setDirty(true);
    setStatusMsg(null);
  };

  const handleAddRow = () => {
    const cols = values[0]?.length || 5;
    setValues((prev) => [...prev, Array(cols).fill("")]);
    setDirty(true);
  };

  const handleAddColumn = () => {
    setValues((prev) => prev.map((row) => [...row, ""]));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: activeTab,
          values,
          sheetName: sheet.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu thất bại");
      setDirty(false);
      setStatusMsg({ type: "ok", text: "Đã lưu thay đổi thành công!" });
      onSaved();
    } catch (err: unknown) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi khi lưu",
      });
    } finally {
      setSaving(false);
    }
  };

  const colCount = values[0]?.length || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Table2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {sheet.name}
              </h2>
              <p className="text-xs text-slate-500">
                {sheet.isDemo ? "Chế độ Demo (lưu cục bộ)" : "Google Sheets Trực tuyến"}
                {dirty && (
                  <span className="ml-2 font-medium text-amber-600">
                    • Có thay đổi chưa lưu
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAddRow}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm dòng
            </button>
            <button
              onClick={handleAddColumn}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm cột
            </button>
            <button
              onClick={handleSave}
              disabled={saving || loading || !dirty}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Lưu thay đổi
            </button>
            {!sheet.isDemo && (
              <a
                href={sheet.webViewLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Mở Google Sheets <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              title="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Status banner */}
        {statusMsg && (
          <div
            className={`flex items-center gap-2 px-5 py-2 text-xs font-medium ${
              statusMsg.type === "ok"
                ? "bg-emerald-50 text-emerald-700 border-b border-emerald-200"
                : "bg-rose-50 text-rose-700 border-b border-rose-200"
            }`}
          >
            {statusMsg.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {statusMsg.text}
          </div>
        )}

        {/* Spreadsheet Grid */}
        <div className="flex-1 overflow-auto bg-slate-50">
          {loading ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              Đang tải dữ liệu bảng tính...
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100">
                <tr>
                  <th className="w-10 border border-slate-300 bg-slate-200/70 px-2 py-1.5 text-center font-semibold text-slate-500">
                    #
                  </th>
                  {Array.from({ length: colCount }).map((_, cIdx) => (
                    <th
                      key={cIdx}
                      className="min-w-[140px] border border-slate-300 px-2.5 py-1.5 text-center font-semibold text-slate-600"
                    >
                      {getColumnLabel(cIdx)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {values.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={rIdx === 0 ? "bg-emerald-50/40 font-medium" : "bg-white"}
                  >
                    <td className="border border-slate-300 bg-slate-100 px-2 py-1 text-center font-mono text-[11px] text-slate-500">
                      {rIdx + 1}
                    </td>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-slate-200 p-0">
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                          className="w-full bg-transparent px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:bg-blue-50/60 focus:ring-2 focus:ring-inset focus:ring-blue-500"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Sheet Tabs Footer */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-200 bg-slate-100 px-4 py-2">
          {(grid?.tabs || []).map((tab) => {
            const isActive = tab.title === activeTab;
            return (
              <button
                key={tab.title}
                onClick={() => {
                  if (tab.title !== activeTab) loadTab(tab.title);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  isActive
                    ? "bg-white text-emerald-700 shadow-xs border border-slate-200"
                    : "text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {tab.title}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
