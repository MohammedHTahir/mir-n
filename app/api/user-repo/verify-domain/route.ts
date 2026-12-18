import dns from "dns/promises";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { repositories } from "@/db/schema";
import {
  generateVerificationToken,
  getAuthenticatedUser,
  validateTargetUrl,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit({
    key: `verify-domain:user:${user.id}`,
    limit: 15,
    windowSec: 600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Too many verification attempts. Please retry in ${rl.resetAfterSec}s.`,
      },
      { status: 429 }
    );
  }

  const { repoId } = await req.json();
  if (!repoId) {
    return NextResponse.json({ error: "repoId is required" }, { status: 400 });
  }

  const [repo] = await db
    .select()
    .from(repositories)
    .where(
      and(
        eq(repositories.repoId, Number(repoId)),
        eq(repositories.userId, user.id)
      )
    );

  if (!repo) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  if (!repo.targetDomain) {
    return NextResponse.json(
      { error: "Save a public Staging or Production Target URL first." },
      { status: 400 }
    );
  }

  const urlCheck = validateTargetUrl(repo.targetDomain);
  if (!urlCheck.valid || !urlCheck.origin || !urlCheck.hostname) {
    return NextResponse.json(
      { error: urlCheck.error || "Invalid Target URL" },
      { status: 400 }
    );
  }

  const token = repo.verificationToken || generateVerificationToken();
  if (!repo.verificationToken) {
    await db
      .update(repositories)
      .set({ verificationToken: token })
      .where(eq(repositories.id, repo.id));
  }

  let verifiedVia: "well-known" | "dns-txt" | null = null;

  // Method 1: Check /.well-known/mirn-verify.txt
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${urlCheck.origin}/.well-known/mirn-verify.txt`, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "MIR-N-Domain-Verifier/1.0" },
    });
    clearTimeout(timer);

    if (res.ok) {
      const text = (await res.text()).trim();
      if (text.includes(token)) {
        verifiedVia = "well-known";
      }
    }
  } catch {
    // Fallback to DNS TXT
  }

  // Method 2: Check DNS TXT record on target hostname
  if (!verifiedVia) {
    try {
      const records = await dns.resolveTxt(urlCheck.hostname);
      const flattened = records.map((chunks) => chunks.join(""));
      if (flattened.some((rec) => rec.includes(token))) {
        verifiedVia = "dns-txt";
      }
    } catch {
      // DNS lookup failed or no TXT records
    }
  }

  if (!verifiedVia) {
    return NextResponse.json(
      {
        verified: false,
        error: `Ownership token not found on ${urlCheck.hostname}. Publish "${token}" either at ${urlCheck.origin}/.well-known/mirn-verify.txt or as a DNS TXT record on ${urlCheck.hostname}.`,
        token,
        expectedWellKnownUrl: `${urlCheck.origin}/.well-known/mirn-verify.txt`,
      },
      { status: 422 }
    );
  }

  const [updated] = await db
    .update(repositories)
    .set({
      domainVerified: true,
      verifiedHostname: urlCheck.hostname,
      verificationToken: token,
    })
    .where(eq(repositories.id, repo.id))
    .returning();

  return NextResponse.json({
    verified: true,
    verifiedVia,
    repository: updated,
  });
}
