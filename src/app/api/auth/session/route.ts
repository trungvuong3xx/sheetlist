import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isGoogleOAuthConfigured } from "@/modules/google-connector";
import { isGeminiConfigured } from "@/modules/ai-orchestrator";

export async function GET() {
  const accounts = await prisma.googleAccount.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      picture: true,
      scopes: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    accounts,
    oauthConfigured: isGoogleOAuthConfigured(),
    geminiConfigured: isGeminiConfigured(),
  });
}
