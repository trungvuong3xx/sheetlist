"use client";

import React from "react";
import { X, KeyRound, ExternalLink, CheckCircle2 } from "lucide-react";

interface OAuthGuideModalProps {
  oauthConfigured: boolean;
  onClose: () => void;
}

export default function OAuthGuideModal({
  oauthConfigured,
  onClose,
}: OAuthGuideModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <KeyRound className="h-4 w-4" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              Kết nối Google OAuth 2.0
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-slate-700">
          {oauthConfigured ? (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-emerald-800 text-xs font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Google OAuth đã được cấu hình sẵn trong .env.local! Bạn có thể bấm nút đăng nhập ngay bên dưới.
            </div>
          ) : (
            <div className="space-y-3 text-xs leading-relaxed">
              <p className="text-slate-600">
                Hiện tại app đang chạy ở <strong>Chế độ Demo</strong> với dữ liệu mẫu. Để đồng bộ toàn bộ Google Sheets từ tài khoản Google Drive thật của bạn, hãy làm theo 3 bước sau:
              </p>
              <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                <li>
                  Truy cập{" "}
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-blue-600 hover:underline"
                  >
                    Google Cloud Console <ExternalLink className="h-3 w-3" />
                  </a>
                  , bật <strong>Google Drive API</strong> và <strong>Google Sheets API</strong>.
                </li>
                <li>
                  Tạo <strong>OAuth 2.0 Client ID</strong> (loại Web Application) với Authorized Redirect URI:
                  <div className="mt-1 rounded bg-slate-100 px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
                    http://localhost:3000/api/auth/callback
                  </div>
                </li>
                <li>
                  Sao chép file <code className="rounded bg-slate-100 px-1 py-0.5">.env.example</code> thành{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5">.env.local</code>, điền{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5">GOOGLE_CLIENT_ID</code> &{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5">GOOGLE_CLIENT_SECRET</code>, sau đó khởi động lại server.
                </li>
              </ol>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Đóng
          </button>
          {oauthConfigured && (
            <a
              href="/api/auth/google"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Đăng nhập với Google
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
