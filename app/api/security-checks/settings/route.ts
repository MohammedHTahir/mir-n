import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { securityChecks } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const {
    checkId,
    title,
    description,
    targetRoute,
    hypothesis,
    expectedSafeBehavior,
    severity,
  } = await req.json();

  if (!checkId) {
    return NextResponse.json({ error: "checkId is required" }, { status: 400 });
  }

  const [updated] = await db
    .update(securityChecks)
    .set({
      title,
      description,
      targetRoute,
      hypothesis,
      expectedSafeBehavior,
      severity,
      // Clear cached verification plan so the next run reflects updated parameters
      verificationPlan: null,
      status: "generated",
    })
    .where(
      and(
        eq(securityChecks.id, Number(checkId)),
        eq(securityChecks.userId, user.id)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Security check not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}
