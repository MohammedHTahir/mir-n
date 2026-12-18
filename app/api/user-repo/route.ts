import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { repositories } from "@/db/schema";
import { generateVerificationToken, getAuthenticatedUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const {
    repoId,
    name,
    full_name,
    private_,
    html_url,
    description,
    language,
    default_branch,
    owner,
  } = await req.json();

  if (!repoId || !name || !full_name || !html_url || !owner) {
    return NextResponse.json(
      { error: "Missing required repository fields" },
      { status: 400 }
    );
  }

  const existing = await db
    .select()
    .from(repositories)
    .where(
      and(
        eq(repositories.userId, user.id),
        eq(repositories.repoId, Number(repoId))
      )
    );

  if (existing.length > 0) {
    return NextResponse.json(existing[0]);
  }

  const [created] = await db
    .insert(repositories)
    .values({
      repoId: Number(repoId),
      userId: user.id,
      name,
      fullName: full_name,
      private: private_ ? 1 : 0,
      htmlUrl: html_url,
      description: description ?? null,
      language: language ?? null,
      defaultBranch: default_branch || "main",
      owner,
      targetDomain: "",
      verificationToken: generateVerificationToken(),
      domainVerified: false,
    })
    .returning();

  return NextResponse.json(created);
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await db
    .select()
    .from(repositories)
    .where(eq(repositories.userId, user.id))
    .orderBy(desc(repositories.id));

  // Never send stored staging credentials back to browser clients
  return NextResponse.json(
    result.map((repo) => ({
      ...repo,
      stagingAuthHeader: repo.stagingAuthHeader ? "__ENCRYPTED__" : null,
    }))
  );
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repoId = Number(req.nextUrl.searchParams.get("repoId"));
  if (!repoId) {
    return NextResponse.json({ error: "repoId is required" }, { status: 400 });
  }

  await db
    .delete(repositories)
    .where(
      and(eq(repositories.userId, user.id), eq(repositories.repoId, repoId))
    );

  return NextResponse.json({ success: true });
}
