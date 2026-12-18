import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { securityChecks } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repoIdParam = req.nextUrl.searchParams.get("repoId");
  const repoId = Number(repoIdParam);

  if (!repoIdParam || Number.isNaN(repoId) || repoId <= 0) {
    return NextResponse.json({ error: "Valid repoId is required" }, { status: 400 });
  }

  const result = await db
    .select()
    .from(securityChecks)
    .where(
      and(
        eq(securityChecks.userId, user.id),
        eq(securityChecks.repoId, repoId)
      )
    )
    .orderBy(desc(securityChecks.id));

  return NextResponse.json(result);
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const checkId = Number(req.nextUrl.searchParams.get("id"));
  if (!checkId) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  await db
    .delete(securityChecks)
    .where(
      and(
        eq(securityChecks.id, checkId),
        eq(securityChecks.userId, user.id)
      )
    );

  return NextResponse.json({ success: true });
}
