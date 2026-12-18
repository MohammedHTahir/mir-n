import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { repositories } from "@/db/schema";
import {
  generateVerificationToken,
  getAuthenticatedUser,
  validateTargetUrl,
} from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const {
    repoId,
    targetDomain,
    globalInstruction,
    stagingAuthHeader,
    authorizedTestingAccepted,
  } = await req.json();

  if (!repoId) {
    return NextResponse.json({ error: "repoId is required" }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(repositories)
    .where(
      and(
        eq(repositories.repoId, Number(repoId)),
        eq(repositories.userId, user.id)
      )
    );

  if (!existing) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  let normalizedOrigin = "";
  let hostname: string | null = null;

  if (targetDomain && String(targetDomain).trim()) {
    const validation = validateTargetUrl(String(targetDomain));
    if (!validation.valid || !validation.origin || !validation.hostname) {
      return NextResponse.json(
        { error: validation.error || "Invalid target domain" },
        { status: 400 }
      );
    }
    normalizedOrigin = validation.origin;
    hostname = validation.hostname;
  }

  const hostnameChanged =
    hostname !== (existing.verifiedHostname || null) || !hostname;

  const token = existing.verificationToken || generateVerificationToken();

  // Encrypt stagingAuthHeader at rest (preserve existing encrypted value if sentinel passed)
  let nextEncryptedHeader = existing.stagingAuthHeader;
  if (stagingAuthHeader === "") {
    nextEncryptedHeader = null;
  } else if (
    typeof stagingAuthHeader === "string" &&
    stagingAuthHeader.trim() &&
    stagingAuthHeader !== "__ENCRYPTED__"
  ) {
    nextEncryptedHeader = encryptSecret(stagingAuthHeader);
  }

  const [updated] = await db
    .update(repositories)
    .set({
      targetDomain: normalizedOrigin,
      globalInstruction: globalInstruction ?? existing.globalInstruction,
      stagingAuthHeader: nextEncryptedHeader,
      verificationToken: token,
      domainVerified: hostnameChanged ? false : existing.domainVerified,
      verifiedHostname: hostnameChanged ? null : existing.verifiedHostname,
      authorizedTestingAcceptedAt: authorizedTestingAccepted
        ? new Date()
        : existing.authorizedTestingAcceptedAt,
    })
    .where(
      and(
        eq(repositories.repoId, Number(repoId)),
        eq(repositories.userId, user.id)
      )
    )
    .returning();

  return NextResponse.json({
    ...updated,
    stagingAuthHeader: updated.stagingAuthHeader ? "__ENCRYPTED__" : null,
  });
}
