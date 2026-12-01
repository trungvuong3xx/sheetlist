"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  KeyRound,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ExternalLink,
} from "lucide-react";

interface AccountInfo {
  id: string;
  email: string;
  name: string;
  scopes: string;
  createdAt: string;
}

export default function SettingsPage() {
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  const load = async () => {
    const res = await fetch("/api/auth/session");
    const data = await res.json();
    setAccounts(data.accounts || []);
    setOauthConfigured(Boolean(data.oauthConfigured));
    setGeminiConfigured(Boolean(data.geminiConfigured));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDisconnect = async (id: string) => {
    await fetch(`/api/auth/accounts/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl p-4 sm:p-6 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Cài đặt & Kết nối Google / AI
          </h1>
          <p className="text-xs text-slate-500">
            Quản lý nhiều tài khoản Google OAuth 2.0 và cấu hình Gemini API Key.
          </p>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <KeyRound className="h-4 w-4 text-blue-600" />
              Google OAuth 2.0
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs">
              {oauthConfigured ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="h-4 w-4" /> Đã cấu hình Client ID & Secret
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                  <AlertCircle className="h-4 w-4" /> Chưa cấu hình trong .env
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              Gemini AI Engine
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs">
              {geminiConfigured ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="h-4 w-4" /> GEMINI_API_KEY đã sẵn sàng
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                  <AlertCircle className="h-4 w-4" /> Đang dùng Heuristic Fallback (chưa có Key)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Connected Google Accounts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Tài khoản Google đã liên kết ({accounts.length})
              </h2>
              <p className="text-xs text-slate-500">
                Token được mã hóa AES-256-GCM trước khi lưu vào cơ sở dữ liệu.
              </p>
            </div>
            {oauthConfigured && (
              <div className="flex gap-2">
                <a
                  href="/api/auth/google?mode=readonly"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm (Read-Only)
                </a>
                <a
                  href="/api/auth/google?mode=write"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm (Full Access)
                </a>
              </div>
            )}
          </div>

          {accounts.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
              Chưa có tài khoản Google nào được liên kết. Hệ thống vẫn hoạt động đầy đủ với dữ liệu Demo.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{acc.name}</div>
                    <div className="text-slate-500">{acc.email}</div>
                  </div>
                  <button
                    onClick={() => handleDisconnect(acc.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Ngắt kết nối"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Setup Guide */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs text-slate-700">
          <h3 className="text-sm font-semibold text-slate-900">
            Hướng dẫn cấu hình biến môi trường (.env)
          </h3>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              Lấy <strong>GEMINI_API_KEY</strong> miễn phí tại{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-blue-600 hover:underline"
              >
                Google AI Studio <ExternalLink className="h-3 w-3" />
              </a>
              .
            </li>
            <li>
              Tạo OAuth 2.0 Client ID tại{" "}
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-blue-600 hover:underline"
              >
                Google Cloud Console <ExternalLink className="h-3 w-3" />
              </a>{" "}
              (bật Google Drive API & Google Sheets API), đặt Redirect URI:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">
                http://localhost:3000/api/auth/callback
              </code>
              .
            </li>
            <li>
              Điền các khóa vào file <code className="rounded bg-slate-100 px-1.5 py-0.5">.env</code> và khởi động lại server.
            </li>
          </ol>
        </div>
      </div>
    </AppShell>
  );
}
