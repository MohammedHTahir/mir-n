import { and, eq, sql } from "drizzle-orm";
import { GoogleGenAI, Type } from "@google/genai";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { repositories, securityChecks, users } from "@/db/schema";
import { getAuthenticatedUser, validateTargetUrl } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { runDeclarativeSecurityPlan } from "@/lib/security-runner";
import type { VerificationPlan } from "@/lib/security-types";

export const maxDuration = 300;

async function readGithubFile({
  owner,
  repo,
  path,
  branch,
  githubToken,
}: {
  owner: string;
  repo: string;
  path: string;
  branch: string;
  githubToken: string;
}) {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`,
    {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: "application/vnd.github+json",
      },
    }
  );

  if (!res.ok) return null;
  const data = await res.json();
  if (!data.content) return null;

  return {
    path,
    content: Buffer.from(data.content, "base64").toString("utf-8").slice(0, 5000),
  };
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { checkId, baseUrl, mode = "cache", customPrompt = "" } = body;

    if (!checkId || !baseUrl) {
      return NextResponse.json(
        { error: "checkId and baseUrl are required" },
        { status: 400 }
      );
    }

    const urlValidation = validateTargetUrl(baseUrl);
    if (!urlValidation.valid || !urlValidation.origin || !urlValidation.hostname) {
      return NextResponse.json(
        { error: urlValidation.error || "Invalid Target URL" },
        { status: 400 }
      );
    }

    const [check] = await db
      .select()
      .from(securityChecks)
      .where(
        and(
          eq(securityChecks.id, Number(checkId)),
          eq(securityChecks.userId, user.id)
        )
      );

    if (!check) {
      return NextResponse.json(
        { error: "Security check not found" },
        { status: 404 }
      );
    }

    const [repo] = await db
      .select()
      .from(repositories)
      .where(
        and(
          eq(repositories.userId, user.id),
          eq(repositories.repoId, check.repoId)
        )
      );

    if (!repo) {
      return NextResponse.json(
        { error: "Connected repository record not found" },
        { status: 404 }
      );
    }

    // Enforce verified domain ownership before launching cloud security probes
    if (!repo.domainVerified || repo.verifiedHostname !== urlValidation.hostname) {
      return NextResponse.json(
        {
          error: `Domain ownership is not verified for "${urlValidation.hostname}". Open Project Config → Verify Domain Ownership before running live browser security probes.`,
        },
        { status: 403 }
      );
    }

    const userLimit = await checkRateLimit({
      key: `probe:user:${user.id}`,
      limit: 20,
      windowSec: 600,
    });
    if (!userLimit.allowed) {
      return NextResponse.json(
        {
          error: `Verification rate limit reached. Please retry in ${userLimit.resetAfterSec}s.`,
        },
        { status: 429 }
      );
    }

    const hostLimit = await checkRateLimit({
      key: `probe:host:${urlValidation.hostname}`,
      limit: 25,
      windowSec: 600,
    });
    if (!hostLimit.allowed) {
      return NextResponse.json(
        {
          error: `Target domain rate limit reached for "${urlValidation.hostname}". Retry in ${hostLimit.resetAfterSec}s.`,
        },
        { status: 429 }
      );
    }

    if (user.credits < 100) {
      return NextResponse.json(
        { error: "Insufficient credits to run verification. Minimum 100 credits required." },
        { status: 402 }
      );
    }

    let plan: VerificationPlan | null = check.verificationPlan;
    let remediationPatch = check.remediationPatch;
    const forceRegenerate = mode === "generate" || !plan || !plan.steps?.length;
    let creditCost = 70;

    if (forceRegenerate) {
      if (!process.env.GEMINI_API_KEY) {
        return NextResponse.json(
          { error: "GEMINI_API_KEY is not configured" },
          { status: 500 }
        );
      }

      const cookiesStore = await cookies();
      const githubToken = cookiesStore.get("gh_token")?.value;

      let repoContext = "";
      if (githubToken && check.targetFiles?.length) {
        const fetched = await Promise.all(
          check.targetFiles.map((p) =>
            readGithubFile({
              owner: check.repoOwner,
              repo: check.repoName,
              branch: check.branch || "main",
              path: p,
              githubToken,
            })
          )
        );
        repoContext = fetched
          .filter((f): f is { path: string; content: string } => Boolean(f))
          .map((f) => `File: ${f.path}\n${f.content}`)
          .join("\n\n---\n\n");
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const prompt = `
You are MIR-N's Verification Plan Synthesizer.
Generate a SAFE, NON-DESTRUCTIVE declarative verification plan (JSON) to verify this security hypothesis on "${urlValidation.origin}".

Security Check:
- Title: ${check.title}
- Category: ${check.category} (${check.cwe || "AppSec"})
- Severity: ${check.severity}
- Target Route: ${check.targetRoute || "/"}
- Hypothesis: ${check.hypothesis || check.description}
- Expected Safe Behavior: ${check.expectedSafeBehavior || "Unauthorized access is blocked"}
${repo.globalInstruction ? `\nGlobal Project Context:\n${repo.globalInstruction}` : ""}
${customPrompt ? `\nOperator Runtime Instructions:\n${customPrompt}` : ""}

Source Code Context:
${repoContext || "No source context fetched."}

Constraints:
- Use ONLY declarative actions: "goto", "http_probe", "check_headers", "check_cookies", "check_client_exposure".
- Never perform destructive state changes.
- Keep plans focused (2 to 5 steps).
- Also return a concise remediationPatch (code snippet/diff) to fix the vulnerability in the referenced files.
`;

      const aiRes = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              remediationPatch: { type: Type.STRING },
              verificationPlan: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  persona: {
                    type: Type.STRING,
                    enum: ["unauthenticated", "authenticated", "both"],
                  },
                  steps: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        label: { type: Type.STRING },
                        action: {
                          type: Type.STRING,
                          enum: [
                            "goto",
                            "http_probe",
                            "check_headers",
                            "check_cookies",
                            "check_client_exposure",
                          ],
                        },
                        path: { type: Type.STRING },
                        method: {
                          type: Type.STRING,
                          enum: ["GET", "HEAD", "OPTIONS", "POST"],
                        },
                        persona: {
                          type: Type.STRING,
                          enum: ["unauthenticated", "authenticated"],
                        },
                        expectedSafeStatuses: {
                          type: Type.ARRAY,
                          items: { type: Type.INTEGER },
                        },
                        vulnerableIfStatuses: {
                          type: Type.ARRAY,
                          items: { type: Type.INTEGER },
                        },
                        vulnerableIfBodyContains: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                        expectedRedirectContains: { type: Type.STRING },
                        requiredHeaders: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                      },
                      required: ["id", "label", "action"],
                    },
                  },
                },
                required: ["summary", "persona", "steps"],
              },
            },
            required: ["verificationPlan", "remediationPatch"],
          },
        },
      });

      const tokensUsed = aiRes.usageMetadata?.totalTokenCount || 0;
      if (tokensUsed > 0) {
        creditCost = Math.min(100, 70 + Math.floor(tokensUsed / 150));
      }

      const parsed = JSON.parse(aiRes.text || "{}");
      if (!parsed.verificationPlan?.steps?.length) {
        return NextResponse.json(
          { error: "AI failed to produce a valid declarative verification plan." },
          { status: 500 }
        );
      }

      plan = parsed.verificationPlan;
      if (parsed.remediationPatch) {
        remediationPatch = parsed.remediationPatch;
      }
    }

    await db
      .update(securityChecks)
      .set({
        status: "running",
        verificationPlan: plan,
        remediationPatch,
      })
      .where(eq(securityChecks.id, check.id));

    const decryptedStagingHeader = decryptSecret(repo.stagingAuthHeader);

    const runResult = await runDeclarativeSecurityPlan({
      baseUrl: urlValidation.origin,
      plan: plan!,
      stagingAuthHeader: decryptedStagingHeader || null,
    });

    await db
      .update(securityChecks)
      .set({
        status: runResult.status,
        findingSummary: runResult.findingSummary,
        evidence: runResult.evidence,
        logs: runResult.logs,
        sessionId: runResult.sessionId ?? null,
        sessionUrl: runResult.sessionUrl ?? null,
        verificationPlan: plan,
        remediationPatch,
        lastRunAt: new Date(),
      })
      .where(eq(securityChecks.id, check.id));

    const [updatedUser] = await db
      .update(users)
      .set({ credits: sql`GREATEST(0, ${users.credits} - ${creditCost})` })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({
      success: runResult.status !== "error",
      status: runResult.status,
      findingSummary: runResult.findingSummary,
      evidence: runResult.evidence,
      logs: runResult.logs,
      sessionId: runResult.sessionId,
      sessionUrl: runResult.sessionUrl,
      verificationPlan: plan,
      remediationPatch,
      credits: updatedUser?.credits ?? Math.max(0, user.credits - creditCost),
    });
  } catch (error: unknown) {
    console.error("Security check run error:", error);
    const message =
      error instanceof Error ? error.message : "Unexpected verification error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
