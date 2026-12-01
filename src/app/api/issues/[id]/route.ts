import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const status = ["open", "resolved", "ignored"].includes(body.status)
    ? body.status
    : "resolved";

  const issue = await prisma.auditIssue.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json({ issue });
}
