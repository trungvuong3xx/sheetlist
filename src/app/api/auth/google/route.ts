import { NextRequest, NextResponse } from "next/server";
import { generateGoogleAuthUrl, isGoogleOAuthConfigured } from "@/modules/google-connector";

export async function GET(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google OAuth chưa được cấu hình. Vui lòng thêm GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET vào file .env.",
      },
      { status: 400 }
    );
  }
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") === "readonly" ? "readonly" : "write";
  return NextResponse.redirect(generateGoogleAuthUrl(mode));
}
