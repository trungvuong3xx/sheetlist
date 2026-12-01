import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createOAuthClient } from "@/modules/google-connector";
import { encryptText } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(
      new URL(`/settings?auth_error=${encodeURIComponent(error || "missing_code")}`, request.url)
    );
  }

  try {
    const client = createOAuthClient();
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: client });
    const { data: userInfo } = await oauth2.userinfo.get();
    const email = userInfo.email || "";

    if (!email) {
      return NextResponse.redirect(new URL("/settings?auth_error=no_email", request.url));
    }

    await prisma.googleAccount.upsert({
      where: { email },
      update: {
        name: userInfo.name || email,
        picture: userInfo.picture || null,
        encryptedAccessToken: encryptText(tokens.access_token || ""),
        ...(tokens.refresh_token
          ? { encryptedRefreshToken: encryptText(tokens.refresh_token) }
          : {}),
        tokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        scopes: tokens.scope || "",
        isActive: true,
      },
      create: {
        email,
        name: userInfo.name || email,
        picture: userInfo.picture || null,
        encryptedAccessToken: encryptText(tokens.access_token || ""),
        encryptedRefreshToken: tokens.refresh_token
          ? encryptText(tokens.refresh_token)
          : null,
        tokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        scopes: tokens.scope || "",
        isActive: true,
      },
    });

    return NextResponse.redirect(new URL("/settings?connected=1", request.url));
  } catch (err) {
    console.error("OAuth callback error:", err);
    return NextResponse.redirect(new URL("/settings?auth_error=exchange_failed", request.url));
  }
}
