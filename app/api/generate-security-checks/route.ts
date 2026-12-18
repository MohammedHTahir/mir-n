import { and, eq, sql } from "drizzle-orm";
import { GoogleGenAI, Type } from "@google/genai";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { repositories, securityChecks, users } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import type { VerificationPlan } from "@/lib/security-types";

export const maxDuration = 300;

const ALLOWED_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".sql",
  ".prisma",
];

const IGNORE_PATHS = [
  "node_modules",
  ".next",
  "dist/",
  "build/",
  ".git/",
  "coverage/",
  "public/",
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  ".d.ts",
  ".test.",
  ".spec.",
  "components/ui/",
];

function scoreSecurityRelevance(path: string): number {
  const p = path.toLowerCase();
  if (IGNORE_PATHS.some((item) => p.includes(item))) return -1;
  if (!ALLOWED_EXTENSIONS.some((ext) => p.endsWith(ext))) return -1;

  let score = 0;
  if (p.includes("middleware") || p.includes("proxy.")) score += 100;
  if (p.includes("/api/") || p.startsWith("api/") || p.includes("route.")) score += 90;
  if (p.includes("auth") || p.includes("clerk") || p.includes("session") || p.includes("oauth")) score += 85;
  if (p.includes("webhook") || p.includes("stripe") || p.includes("billing") || p.includes("checkout")) score += 80;
  if (p.includes("schema") || p.includes("prisma") || p.includes("db/") || p.includes("supabase")) score += 75;
  if (p.includes("admin") || p.includes("role") || p.includes("permission") || p.includes("token")) score += 70;
  if (p.includes("next.config") || p.includes("package.json") || p.includes("actions/")) score += 60;
  if (p.includes("server/") || p.includes("lib/") || p.includes("utils/")) score += 40;
  if (p.includes("app/") || p.includes("pages/") || p.includes("src/")) score += 20;
  return score;
}

async function getSecurityPrioritizedFiles({
  owner,
  repo,
  branch,
  githubToken,
}: {
  owner: string;
  repo: string;
  branch: string;
  githubToken: string;
}) {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: "application/vnd.github+json",
      },
    }
  );

  if (!res.ok) {
    throw new Error("Failed to fetch GitHub repository tree. Verify branch and GitHub permissions.");
  }

  const data = await res.json();
  const tree: Array<{ type: string; path: string }> = data.tree || [];

  return tree
    .filter((item) => item.type === "blob")
    .map((item) => ({ path: item.path, score: scoreSecurityRelevance(item.path) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 25);
}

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

  const decoded = Buffer.from(data.content, "base64").toString("utf-8");
  return { path, content: decoded.slice(0, 5000) };
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit({
      key: `threat-model:user:${user.id}`,
      limit: 5,
      windowSec: 600,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit reached for threat modeling. Retry in ${rl.resetAfterSec}s.`,
        },
        { status: 429 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { repoId } = body;

    if (!repoId) {
      return NextResponse.json({ error: "repoId is required" }, { status: 400 });
    }

    const cookiesStore = await cookies();
    const githubToken = cookiesStore.get("gh_token")?.value;

    if (!githubToken) {
      return NextResponse.json(
        { error: "GitHub connection expired. Please reconnect GitHub." },
        { status: 401 }
      );
    }

    const [repo] = await db
      .select()
      .from(repositories)
      .where(
        and(
          eq(repositories.userId, user.id),
          eq(repositories.repoId, Number(repoId))
        )
      );

    if (!repo) {
      return NextResponse.json(
        { error: "Repository not found in your workspace" },
        { status: 404 }
      );
    }

    if (user.credits < 200) {
      return NextResponse.json(
        { error: "Insufficient credits for threat modeling. Required: 200 credits." },
        { status: 402 }
      );
    }

    const prioritizedFiles = await getSecurityPrioritizedFiles({
      owner: repo.owner,
      repo: repo.name,
      branch: repo.defaultBranch || "main",
      githubToken,
    });

    const fileContents = await Promise.all(
      prioritizedFiles.map((f) =>
        readGithubFile({
          owner: repo.owner,
          repo: repo.name,
          branch: repo.defaultBranch || "main",
          path: f.path,
          githubToken,
        })
      )
    );

    const validFiles = fileContents.filter(
      (f): f is { path: string; content: string } => Boolean(f)
    );

    if (validFiles.length === 0) {
      return NextResponse.json(
        { error: "No analyzable source files found in this repository." },
        { status: 400 }
      );
    }

    const repoContext = validFiles
      .map((f) => `File Path: ${f.path}\n\n${f.content}`)
      .join("\n\n======================\n\n");

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const prompt = `
You are MIR-N, a principal Application Security Engineer specializing in business-logic, authentication, authorization (IDOR/BOLA), token leakage, and web security verification.

Analyze the following GitHub repository source files and produce 5 to 8 concrete, HIGH-SIGNAL, code-grounded security threat hypotheses that can be SAFELY verified against a live staging browser/HTTP environment (non-destructive probes only).

Repository: ${repo.owner}/${repo.name} (branch: ${repo.defaultBranch})
${repo.globalInstruction ? `\nOperator Context:\n${repo.globalInstruction}\n` : ""}

Source Files:
${repoContext}

Focus on REAL vulnerabilities visible in this code:
- Unauthenticated API routes missing session/auth checks (CWE-306)
- IDOR / BOLA where userId, repoId, or record IDs come from query/body without checking ownership (CWE-639)
- Sensitive tokens/secrets leaked via API endpoints, cookies without HttpOnly/Secure, or client-side bundles (CWE-200 / CWE-614)
- Missing OAuth state / CSRF checks (CWE-352)
- Paywall / credit / billing bypasses or unverified webhooks (CWE-840)
- Missing security headers / dangerous CORS (CWE-693)
- Unprotected admin or workspace pages failing to redirect unauthenticated users (CWE-862)

Rules:
1. Only cite file paths that actually appear in Source Files above.
2. Every check MUST include a safe, non-destructive declarative verificationPlan using ONLY actions: "goto", "http_probe", "check_headers", "check_cookies", "check_client_exposure".
3. Never generate destructive requests (no DELETE, no dropping data). Prefer GET/HEAD/OPTIONS or safe read probes.
4. For each check, include a concise, actionable remediationPatch (code snippet or diff showing how to fix the exact vulnerability).
5. Return valid JSON matching the schema.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            securityChecks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [
                      "auth-bypass",
                      "idor",
                      "token-leak",
                      "csrf",
                      "misconfig",
                      "injection",
                      "paywall-bypass",
                      "info-disclosure",
                    ],
                  },
                  severity: {
                    type: Type.STRING,
                    enum: ["critical", "high", "medium", "low"],
                  },
                  cwe: { type: Type.STRING },
                  targetRoute: { type: Type.STRING },
                  targetFiles: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  hypothesis: { type: Type.STRING },
                  expectedSafeBehavior: { type: Type.STRING },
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
                required: [
                  "title",
                  "description",
                  "category",
                  "severity",
                  "cwe",
                  "targetRoute",
                  "targetFiles",
                  "hypothesis",
                  "expectedSafeBehavior",
                  "remediationPatch",
                  "verificationPlan",
                ],
              },
            },
          },
          required: ["securityChecks"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    const generated = parsed.securityChecks || [];

    if (!Array.isArray(generated) || generated.length === 0) {
      return NextResponse.json(
        { error: "MIR-N AI could not synthesize security checks for this repository." },
        { status: 400 }
      );
    }

    const inserted = await db
      .insert(securityChecks)
      .values(
        generated.map((item: {
          title: string;
          description: string;
          category: string;
          severity: string;
          cwe: string;
          targetRoute: string;
          targetFiles: string[];
          hypothesis: string;
          expectedSafeBehavior: string;
          remediationPatch: string;
          verificationPlan: VerificationPlan;
        }) => ({
          userId: user.id,
          repoId: repo.repoId,
          repoName: repo.name,
          repoOwner: repo.owner,
          branch: repo.defaultBranch || "main",
          title: item.title,
          description: item.description,
          category: item.category,
          severity: item.severity,
          cwe: item.cwe,
          targetRoute: item.targetRoute,
          targetFiles: item.targetFiles || [],
          hypothesis: item.hypothesis,
          expectedSafeBehavior: item.expectedSafeBehavior,
          verificationPlan: item.verificationPlan,
          remediationPatch: item.remediationPatch,
          status: "generated",
        }))
      )
      .returning();

    const [updatedUser] = await db
      .update(users)
      .set({ credits: sql`GREATEST(0, ${users.credits} - 200)` })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({
      success: true,
      count: inserted.length,
      securityChecks: inserted,
      credits: updatedUser?.credits ?? Math.max(0, user.credits - 200),
    });
  } catch (error: unknown) {
    console.error("Generate security checks error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to generate security checks";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
