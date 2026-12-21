export const SITE_URL = "https://mir-n.com";

export type VulnerabilitySeverity = "Critical" | "High";

export type VulnerabilityGuide = {
  slug: string;
  title: string;
  shortTitle: string;
  category:
    | "Authorization & IDOR"
    | "Authentication & Sessions"
    | "Payments & Business Logic"
    | "API & Cloud Security";
  severity: VulnerabilitySeverity;
  cwe: string;
  owasp: string;
  stackTags: string[];
  metaDescription: string;
  summary: string;
  whyScannersMissIt: string;
  exploitMechanics: string[];
  vulnerableCode: {
    filename: string;
    language: string;
    code: string;
  };
  fixedCode: {
    filename: string;
    language: string;
    code: string;
  };
  howMirnVerifies: string;
  faqs: Array<{ question: string; answer: string }>;
};

export type CompetitorComparison = {
  slug: string;
  competitorName: string;
  category: string;
  metaTitle: string;
  metaDescription: string;
  tagline: string;
  verdict: string;
  competitorStrengths: string[];
  whereMirnWins: string[];
  bestForCompetitor: string;
  bestForMirn: string;
  comparisonRows: Array<{
    capability: string;
    mirn: string;
    competitor: string;
  }>;
  faqs: Array<{ question: string; answer: string }>;
};

export const LANDING_FAQS = [
  {
    question: "How is MIR-N different from SAST tools like Snyk or Semgrep?",
    answer:
      "SAST tools scan source code with static pattern rules and generate hundreds of theoretical alerts. MIR-N reads your GitHub repo to model business-logic and auth risks, then verifies each hypothesis live against your staging app inside a real Playwright cloud browser so you only see confirmed, exploitable issues with zero false positives.",
  },
  {
    question: "Is MIR-N safe to run against my staging or production application?",
    answer:
      "Yes. MIR-N enforces mandatory domain ownership verification via /.well-known/mirn-verify.txt or DNS TXT before any live probing, executes checks through a zero-eval declarative runner with strict same-origin pinning, and automatically redacts secrets from HTTP proofs and logs.",
  },
  {
    question: "What types of vulnerabilities does MIR-N catch?",
    answer:
      "MIR-N specializes in high-impact business-logic and authorization flaws that static scanners miss: IDOR in Next.js Server Actions and API routes, Supabase RLS bypasses, Clerk/JWT middleware misconfigurations, multi-tenant data leaks, role escalation, webhook replay bugs, and billing-tier bypasses.",
  },
  {
    question: "How much does MIR-N cost?",
    answer:
      "You can run an instant free surface and security header check on /scan without an account. Paid plans for full GitHub white-box threat modeling and Browserbase exploit verification start at Starter ($29/mo), Pro ($99/mo), and Team ($299/mo).",
  },
];

export const VULNERABILITY_GUIDES: VulnerabilityGuide[] = [
  {
    slug: "nextjs-server-actions-idor",
    title: "Next.js Server Actions IDOR: Exploit Mechanics & Fix Guide",
    shortTitle: "Next.js Server Actions IDOR",
    category: "Authorization & IDOR",
    severity: "Critical",
    cwe: "CWE-639",
    owasp: "API1:2023 Broken Object Level Authorization",
    stackTags: ["Next.js App Router", "Server Actions", "TypeScript"],
    metaDescription:
      "Learn how attackers exploit IDOR vulnerabilities in Next.js Server Actions, why static scanners miss them, and how to enforce strict ownership checks.",
    summary:
      "Next.js Server Actions compile into public POST endpoints identified by a Next-Action header. When a Server Action accepts a record ID from the client and updates or returns data without verifying that the authenticated user owns that record, any logged-in user can read or mutate another tenant's data.",
    whyScannersMissIt:
      "Static analyzers see a valid session check at the top of the action (e.g., auth()) and assume the function is protected. They cannot tell whether the database query scopes the WHERE clause by the caller's userId or organizationId.",
    exploitMechanics: [
      "The attacker triggers a legitimate mutation in the UI (such as updating a project or downloading an invoice) and captures the POST request with the Next-Action hash.",
      "They replay the request via fetch or curl with a swapped record ID belonging to another account.",
      "Because the Server Action checks only if the caller is signed in—not whether they own the target record—the server executes the read or write and returns 200 OK.",
    ],
    vulnerableCode: {
      filename: "app/actions/invoice.ts",
      language: "ts",
      code: `"use server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/db";
import { invoices } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function deleteInvoice(invoiceId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // VULNERABLE: deletes any invoiceId without checking ownerId === userId
  await db.delete(invoices).where(eq(invoices.id, invoiceId));
}`,
    },
    fixedCode: {
      filename: "app/actions/invoice.ts",
      language: "ts",
      code: `"use server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/db";
import { invoices } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function deleteInvoice(invoiceId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // SAFE: enforce ownership in the database predicate
  const deleted = await db
    .delete(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
    .returning({ id: invoices.id });

  if (deleted.length === 0) throw new Error("Not found");
}`,
    },
    howMirnVerifies:
      "MIR-N maps every 'use server' file in your GitHub repo, flags actions accepting entity IDs without owner predicates, and replays cross-account requests inside an isolated Browserbase session to prove whether cross-user data is actually accessible.",
    faqs: [
      {
        question: "Are Next.js Server Actions protected by middleware automatically?",
        answer:
          "Only if your middleware matcher covers the route path where the action is invoked, and even then middleware only checks authentication—not per-record authorization (IDOR).",
      },
      {
        question: "Does hiding the Server Action ID prevent IDOR?",
        answer:
          "No. Next-Action hashes are sent in plain HTTP headers from the browser and are trivially captured from DevTools or extracted from client bundles.",
      },
      {
        question: "Should I validate Server Action inputs with Zod?",
        answer:
          "Yes, validate input shapes with Zod, and always combine input validation with server-side ownership checks derived from the verified session.",
      },
    ],
  },
  {
    slug: "supabase-rls-bypass",
    title: "Supabase RLS Bypass: Misconfigured Policies & Service Role Leaks",
    shortTitle: "Supabase RLS Bypass",
    category: "Authorization & IDOR",
    severity: "Critical",
    cwe: "CWE-863",
    owasp: "A01:2021 Broken Access Control",
    stackTags: ["Supabase", "PostgreSQL", "Row Level Security"],
    metaDescription:
      "Prevent Supabase Row Level Security (RLS) bypasses caused by missing policies, permissive USING (true) rules, user_metadata trust, and exposed service_role keys.",
    summary:
      "Supabase exposes PostgreSQL directly over PostgREST using the public anon key. If Row Level Security is disabled on a table, configured with overly broad USING clauses, or relies on client-editable user_metadata claims, attackers can query or modify every row directly via the REST API.",
    whyScannersMissIt:
      "Most code scanners only inspect TypeScript files and never correlate SQL migrations, PostgREST endpoints, and live JWT claims to see whether a table actually blocks cross-user reads.",
    exploitMechanics: [
      "The attacker extracts the public SUPABASE_URL and anon key from the frontend bundle (which are intentionally public).",
      "They issue direct GET/PATCH requests to /rest/v1/<table_name>?select=* using their own authenticated JWT.",
      "Any table lacking RLS, or using a policy like auth.jwt() -> 'user_metadata' ->> 'role' = 'admin', returns or mutates unauthorized rows.",
    ],
    vulnerableCode: {
      filename: "supabase/migrations/001_orgs.sql",
      language: "sql",
      code: `-- VULNERABLE: relies on client-writable user_metadata
CREATE POLICY "Admins can view all billing"
ON billing_records FOR SELECT
TO authenticated
USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
);`,
    },
    fixedCode: {
      filename: "supabase/migrations/001_orgs.sql",
      language: "sql",
      code: `-- SAFE: enforce RLS via server-controlled membership table or app_metadata
ALTER TABLE billing_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins can view org billing"
ON billing_records FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM org_memberships m
    WHERE m.org_id = billing_records.org_id
      AND m.user_id = auth.uid()
      AND m.role = 'admin'
  )
);`,
    },
    howMirnVerifies:
      "MIR-N inspects your SQL migrations and Supabase client calls, identifies tables with weak or missing tenant predicates, and runs live authenticated browser/API checks against your staging environment to verify real row isolation.",
    faqs: [
      {
        question: "Is it safe to expose the Supabase anon key in the browser?",
        answer:
          "Yes, the anon key is designed to be public, provided every exposed table in the public schema has strict Row Level Security enabled and tested.",
      },
      {
        question: "Why is user_metadata unsafe in Supabase RLS policies?",
        answer:
          "Authenticated users can modify their own user_metadata via supabase.auth.updateUser(), allowing trivial self-promotion to admin if policies trust it.",
      },
      {
        question: "What happens if I use the service_role key in a Next.js API route?",
        answer:
          "The service_role key bypasses RLS completely. If used on the server, you must manually enforce authentication and ownership predicates in every query.",
      },
    ],
  },
  {
    slug: "clerk-middleware-auth-bypass",
    title: "Clerk Middleware Auth Bypass in Next.js: Patterns & Remediation",
    shortTitle: "Clerk Middleware Auth Bypass",
    category: "Authentication & Sessions",
    severity: "Critical",
    cwe: "CWE-306",
    owasp: "A07:2021 Identification and Authentication Failures",
    stackTags: ["Clerk", "Next.js", "Middleware"],
    metaDescription:
      "Fix Clerk middleware auth bypasses in Next.js App Router caused by incomplete route matchers, unprotected API routes, and missing defense-in-depth auth() checks.",
    summary:
      "Relying exclusively on clerkMiddleware() route matchers to guard sensitive pages and API routes often leaves gaps when new routes are added, matcher regexes omit edge paths, or API handlers forget to call auth() inside the route itself.",
    whyScannersMissIt:
      "SAST tools see clerkMiddleware imported and configured, so they cannot determine whether a specific /api/* route matches isProtectedRoute or enforces auth() inside its handler.",
    exploitMechanics: [
      "An attacker enumerates /api/* endpoints discovered in client JS chunks.",
      "They send unauthenticated GET/POST requests directly to an API route whose prefix was omitted from createRouteMatcher().",
      "Because the route handler assumes middleware already blocked anonymous traffic, it processes the request without a valid userId.",
    ],
    vulnerableCode: {
      filename: "app/api/reports/route.ts",
      language: "ts",
      code: `import { NextResponse } from "next/server";
import { db } from "@/db";
import { reports } from "@/db/schema";

// VULNERABLE: relies solely on middleware matcher and never checks auth()
export async function GET() {
  const allReports = await db.select().from(reports);
  return NextResponse.json({ reports: allReports });
}`,
    },
    fixedCode: {
      filename: "app/api/reports/route.ts",
      language: "ts",
      code: `import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userReports = await db
    .select()
    .from(reports)
    .where(eq(reports.userId, userId));

  return NextResponse.json({ reports: userReports });
}`,
    },
    howMirnVerifies:
      "MIR-N parses your proxy.ts/middleware.ts alongside every app/api/**/route.ts file, detects routes missing in-handler auth() guards, and probes them unauthenticated in Browserbase to confirm whether protected data leaks.",
    faqs: [
      {
        question: "Why isn't middleware-only auth enough in Next.js?",
        answer:
          "Defense-in-depth requires checking auth() at the data access layer or route handler. Middleware matchers are brittle and easily drift as new endpoints ship.",
      },
      {
        question: "How should I structure Clerk route matchers safely?",
        answer:
          "Prefer a default-deny pattern where only explicit public routes are allowed without auth, and still call await auth() in every sensitive Server Action and API route.",
      },
      {
        question: "Does Clerk protect API routes by default?",
        answer:
          "No. In Clerk v5+, clerkMiddleware() makes all routes public by default unless you explicitly call await auth.protect() for matched routes.",
      },
    ],
  },
  {
    slug: "stripe-whop-webhook-replay",
    title: "Stripe & Whop Webhook Signature & Replay Vulnerabilities",
    shortTitle: "Stripe & Whop Webhook Replay",
    category: "Payments & Business Logic",
    severity: "Critical",
    cwe: "CWE-345",
    owasp: "A08:2021 Software and Data Integrity Failures",
    stackTags: ["Stripe", "Whop", "Webhooks", "Billing"],
    metaDescription:
      "Prevent attackers from forging subscription upgrades or double-crediting accounts via missing webhook signature checks, raw-body bugs, and replay attacks.",
    summary:
      "Payment webhooks grant paid tiers, credits, and license keys. If a webhook endpoint parses JSON before verifying the HMAC signature, skips timestamp tolerance checks, or fails to deduplicate event IDs, attackers can forge upgrades or replay a single payment event to mint unlimited credits.",
    whyScannersMissIt:
      "Linters cannot tell whether an API route is a payment webhook, whether it verifies raw request bytes against the provider's signing secret, or whether credit grants are idempotent.",
    exploitMechanics: [
      "The attacker discovers /api/webhooks/stripe or /api/webhooks/whop from client code or common route paths.",
      "They POST a forged payment.succeeded payload with their own userId, or replay a captured valid webhook payload.",
      "Without strict raw-body HMAC verification and event-ID idempotency, the handler upgrades their plan or adds credits repeatedly.",
    ],
    vulnerableCode: {
      filename: "app/api/webhooks/billing/route.ts",
      language: "ts",
      code: `export async function POST(req: Request) {
  // VULNERABLE: no signature check and no event idempotency
  const event = await req.json();
  if (event.type === "payment.succeeded") {
    await addCredits(event.data.userId, event.data.credits);
  }
  return Response.json({ ok: true });
}`,
    },
    fixedCode: {
      filename: "app/api/webhooks/billing/route.ts",
      language: "ts",
      code: `export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("webhook-signature") ?? "";

  if (!verifyHmacSignature(rawBody, signature, process.env.WEBHOOK_SECRET!)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  // SAFE: atomic idempotency insert on unique event.id
  const inserted = await recordProcessedEvent(event.id);
  if (!inserted) return Response.json({ duplicate: true });

  if (event.type === "payment.succeeded") {
    await addCredits(event.data.userId, event.data.credits);
  }
  return Response.json({ ok: true });
}`,
    },
    howMirnVerifies:
      "MIR-N analyzes webhook handlers in your repo for raw-body signature verification, timestamp validation, and idempotency keys, then sends safe unsigned probes to staging to confirm 401 rejection.",
    faqs: [
      {
        question: "Why must webhook signatures be verified against the raw request body?",
        answer:
          "Re-serializing parsed JSON changes key order or whitespace, breaking HMAC verification or causing developers to accidentally disable signature checks.",
      },
      {
        question: "How do I prevent webhook replay attacks?",
        answer:
          "Enforce a tight timestamp tolerance window (e.g., 5 minutes) and store processed event IDs in a database table with a unique constraint inside the same transaction.",
      },
      {
        question: "Should webhook routes be excluded from CSRF and user session auth?",
        answer:
          "Yes, webhooks come from Stripe or Whop servers without user cookies, so cryptographic signature verification is their sole authentication boundary.",
      },
    ],
  },
  {
    slug: "race-condition-coupon-abuse",
    title: "Race Condition Coupon & Credit Double-Spend Abuse",
    shortTitle: "Race Condition Coupon Abuse",
    category: "Payments & Business Logic",
    severity: "High",
    cwe: "CWE-362",
    owasp: "API6:2023 Unrestricted Access to Sensitive Business Flows",
    stackTags: ["PostgreSQL", "Transactions", "Billing", "Concurrency"],
    metaDescription:
      "Understand TOCTOU race conditions in SaaS credit balances, promo codes, and referrals, and fix them with atomic SQL updates and row-level locking.",
    summary:
      "Time-of-check to time-of-use (TOCTOU) race conditions occur when an API reads a user's credit balance or coupon redemption status in one query and updates it in a second query. Sending 10 concurrent requests lets attackers redeem a single-use coupon or spend the same credits multiple times.",
    whyScannersMissIt:
      "Two separate Drizzle or Prisma queries look completely normal to static analysis. Only reasoning about concurrency across read-then-write flows reveals the double-spend window.",
    exploitMechanics: [
      "The attacker identifies a balance-spending or coupon-redemption endpoint.",
      "They dispatch 10–20 identical HTTP requests in parallel using HTTP/2 single-packet bursts.",
      "All concurrent requests read the same initial balance/unused state before the first write commits, granting multiple redemptions.",
    ],
    vulnerableCode: {
      filename: "app/api/credits/redeem/route.ts",
      language: "ts",
      code: `// VULNERABLE: non-atomic check-then-act
const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
if (!user || user.credits < cost) {
  return Response.json({ error: "Insufficient credits" }, { status: 402 });
}
await db.update(users)
  .set({ credits: user.credits - cost })
  .where(eq(users.id, userId));`,
    },
    fixedCode: {
      filename: "app/api/credits/redeem/route.ts",
      language: "ts",
      code: `// SAFE: atomic conditional decrement in a single SQL statement
const updated = await db
  .update(users)
  .set({ credits: sql\`\${users.credits} - \${cost}\` })
  .where(and(eq(users.id, userId), gte(users.credits, cost)))
  .returning({ credits: users.credits });

if (updated.length === 0) {
  return Response.json({ error: "Insufficient credits" }, { status: 402 });
}`,
    },
    howMirnVerifies:
      "MIR-N detects non-atomic balance and redemption check-then-write patterns in your codebase and generates targeted verification tests and copy-paste atomic SQL patches.",
    faqs: [
      {
        question: "Does wrapping two queries in a standard READ COMMITTED transaction fix race conditions?",
        answer:
          "Not by itself! Under PostgreSQL's default READ COMMITTED isolation, two concurrent transactions can still read the same row unless you use SELECT ... FOR UPDATE or an atomic conditional UPDATE.",
      },
      {
        question: "How do I protect single-use promo codes?",
        answer:
          "Add a unique constraint on (user_id, coupon_id) or atomically UPDATE coupons SET redeemed_at = NOW() WHERE code = $1 AND redeemed_at IS NULL RETURNING id.",
      },
      {
        question: "Are serverless databases like Neon vulnerable to race conditions?",
        answer:
          "Yes. Serverless functions scale horizontally and execute concurrently, making atomic SQL predicates essential.",
      },
    ],
  },
  {
    slug: "mass-assignment-role-escalation",
    title: "Mass Assignment & Privilege Role Escalation in Node.js APIs",
    shortTitle: "Mass Assignment Role Escalation",
    category: "Authorization & IDOR",
    severity: "Critical",
    cwe: "CWE-915",
    owasp: "API3:2023 Broken Object Property Level Authorization",
    stackTags: ["TypeScript", "Drizzle", "Prisma", "REST API"],
    metaDescription:
      "Stop mass assignment privilege escalation where spreading req.json() into ORM updates lets users overwrite role, plan, or isAdmin fields.",
    summary:
      "Mass assignment happens when an endpoint passes unvalidated request JSON directly into an ORM .set() or .update() call. Attackers add unexpected properties like role: 'admin', credits: 99999, or plan: 'team' to a profile-update payload and silently escalate their privileges.",
    whyScannersMissIt:
      "TypeScript types are erased at runtime. Casting `await req.json() as UpdateProfileInput` passes `tsc` cleanly while still forwarding every extra JSON property straight into the database.",
    exploitMechanics: [
      "The attacker intercepts a legitimate PATCH /api/profile request containing { name: 'Alice' }.",
      "They append privileged columns inferred from API responses or schemas: { name: 'Alice', role: 'admin', plan: 'team' }.",
      "The ORM spreads the entire object into the UPDATE statement, elevating the attacker's account.",
    ],
    vulnerableCode: {
      filename: "app/api/profile/route.ts",
      language: "ts",
      code: `export async function PATCH(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // VULNERABLE: TypeScript cast does NOT strip extra runtime fields
  const body = (await req.json()) as { name?: string };
  await db.update(users).set(body).where(eq(users.id, userId));
  return Response.json({ ok: true });
}`,
    },
    fixedCode: {
      filename: "app/api/profile/route.ts",
      language: "ts",
      code: `import { z } from "zod";

const ProfilePatchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
});

export async function PATCH(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // SAFE: strict allowlist strips unknown fields like role or credits
  const parsed = ProfilePatchSchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid input" }, { status: 400 });

  await db.update(users).set({ name: parsed.data.name }).where(eq(users.id, userId));
  return Response.json({ ok: true });
}`,
    },
    howMirnVerifies:
      "MIR-N cross-references your DB schema columns (role, plan, credits, isAdmin) against every PATCH/PUT route and probes staging with extra privileged fields to verify whether the server strips or persists them.",
    faqs: [
      {
        question: "Does TypeScript prevent mass assignment?",
        answer:
          "No. TypeScript interfaces exist only at compile time. At runtime, req.json() returns any keys the attacker sent unless you explicitly pick fields or parse with Zod.",
      },
      {
        question: "Does Zod strip unknown keys by default?",
        answer:
          "Yes, z.object({...}) strips unrecognized keys by default, and .strict() rejects requests containing unknown keys outright.",
      },
      {
        question: "Should privileged fields live in a separate table?",
        answer:
          "Even if they live on the users table, always destructure explicit allowlisted fields when writing to the ORM.",
      },
    ],
  },
  {
    slug: "multi-tenant-data-leak",
    title: "Multi-Tenant SaaS Cross-Organization Data Leak Prevention",
    shortTitle: "Multi-Tenant Data Leak",
    category: "Authorization & IDOR",
    severity: "Critical",
    cwe: "CWE-284",
    owasp: "A01:2021 Broken Access Control",
    stackTags: ["B2B SaaS", "Multi-Tenant", "Organizations"],
    metaDescription:
      "Prevent cross-tenant data leaks in B2B SaaS apps caused by trusting client-supplied orgId headers, missing workspace filters, and shared cache keys.",
    summary:
      "In multi-tenant SaaS applications, users belong to organizations or workspaces. If an endpoint trusts an orgId from query params or request headers without verifying active membership, or caches responses without keying by tenant ID, one customer can read another customer's records.",
    whyScannersMissIt:
      "Tenant boundaries are domain-specific. Static rules cannot know whether orgId came from a verified JWT claim or an untrusted query string parameter.",
    exploitMechanics: [
      "An authenticated user in Organization A captures GET /api/projects?orgId=org_A.",
      "They replace org_A with another organization's ID or UUID discovered via invite links or sequential IDs.",
      "The backend filters by the supplied orgId without checking that auth.userId is a member of that org, leaking Organization B's projects.",
    ],
    vulnerableCode: {
      filename: "app/api/projects/route.ts",
      language: "ts",
      code: `export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // VULNERABLE: trusts client-supplied orgId without membership check
  const orgId = new URL(req.url).searchParams.get("orgId")!;
  const items = await db.select().from(projects).where(eq(projects.orgId, orgId));
  return Response.json({ items });
}`,
    },
    fixedCode: {
      filename: "app/api/projects/route.ts",
      language: "ts",
      code: `export async function GET() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // SAFE: derive orgId exclusively from the verified session token
  const items = await db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId));

  return Response.json({ items });
}`,
    },
    howMirnVerifies:
      "MIR-N supports multi-persona authenticated verification: it tests Organization A's session against Organization B's resource identifiers in real cloud browsers and confirms zero cross-tenant leakage.",
    faqs: [
      {
        question: "Are UUIDs enough to stop cross-tenant data leaks?",
        answer:
          "No. UUIDs are security through obscurity—IDs leak in URLs, referrer headers, analytics, and logs. Always enforce server-side membership checks.",
      },
      {
        question: "Can Next.js caching cause multi-tenant data leaks?",
        answer:
          "Yes. Calling unstable_cache or setting public Cache-Control headers on authenticated routes without including orgId in the cache key can serve Tenant A's data to Tenant B.",
      },
      {
        question: "How should I verify organization membership?",
        answer:
          "Read orgId from the signed session/JWT (or verify a membership row joining userId and orgId in the database) on every request.",
      },
    ],
  },
  {
    slug: "jwt-auth-bypass",
    title: "JWT Authentication & Claim Verification Bypass Guide",
    shortTitle: "JWT Auth Bypass",
    category: "Authentication & Sessions",
    severity: "Critical",
    cwe: "CWE-347",
    owasp: "A07:2021 Identification and Authentication Failures",
    stackTags: ["JWT", "Node.js", "Auth"],
    metaDescription:
      "Fix critical JWT vulnerabilities including jwt.decode() misuse, alg:none bypasses, missing iss/aud validation, and weak HMAC secrets.",
    summary:
      "JSON Web Tokens are only trustworthy when cryptographically verified with a pinned algorithm, trusted key set, and strict issuer/audience/expiration checks. Using jwt.decode() instead of jwt.verify(), or accepting unpinned algorithms, lets attackers forge arbitrary admin tokens.",
    whyScannersMissIt:
      "Custom auth wrappers often hide jwt.decode() inside helper functions or omit audience/issuer validation across microservice boundaries, escaping simple regex lint rules.",
    exploitMechanics: [
      "The attacker decodes their own JWT, changes sub to an admin user ID or sets role: 'admin', and re-encodes the token.",
      "If the server uses jwt.decode() or fails to pin algorithms (e.g., HS256 vs RS256 confusion), the forged token is accepted as valid.",
      "The attacker gains full authenticated access as any user.",
    ],
    vulnerableCode: {
      filename: "lib/jwt.ts",
      language: "ts",
      code: `import jwt from "jsonwebtoken";

export function getSessionUser(token: string) {
  // VULNERABLE: decode() does NOT verify the cryptographic signature
  const payload = jwt.decode(token) as { sub?: string; role?: string } | null;
  return payload;
}`,
    },
    fixedCode: {
      filename: "lib/jwt.ts",
      language: "ts",
      code: `import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function getSessionUser(token: string) {
  // SAFE: cryptographic verification with pinned algorithm, issuer & audience
  const { payload } = await jwtVerify(token, secret, {
    algorithms: ["HS256"],
    issuer: "https://mir-n.com",
    audience: "mir-n-api",
  });
  return payload;
}`,
    },
    howMirnVerifies:
      "MIR-N inspects token parsing and auth utilities in your repo, then tests tampered, expired, and unsigned tokens against your staging API to verify strict 401 rejection.",
    faqs: [
      {
        question: "What is the difference between jwt.decode() and jwt.verify()?",
        answer:
          "jwt.decode() only base64-decodes the payload without checking the signature—anyone can forge it. Always use jwt.verify() or jose's jwtVerify().",
      },
      {
        question: "Why should I pin the algorithms array?",
        answer:
          "Pinning algorithms prevents algorithm confusion attacks (such as switching RS256 to HS256 signed with the public key, or alg: none).",
      },
      {
        question: "Should JWTs be stored in localStorage or HttpOnly cookies?",
        answer:
          "Prefer HttpOnly, Secure, SameSite=Lax cookies so XSS cannot steal the session token from JavaScript.",
      },
    ],
  },
  {
    slug: "broken-object-function-level-auth",
    title: "Broken Object & Function Level Authorization (BOFLA / BFLA)",
    shortTitle: "Broken Function Level Auth",
    category: "Authorization & IDOR",
    severity: "Critical",
    cwe: "CWE-285",
    owasp: "API5:2023 Broken Function Level Authorization",
    stackTags: ["RBAC", "Admin APIs", "Next.js"],
    metaDescription:
      "Eliminate Broken Function Level Authorization (BFLA) where regular users invoke admin-only endpoints simply by calling the API directly.",
    summary:
      "Broken Function Level Authorization occurs when admin buttons are hidden in the frontend UI, but the underlying backend endpoint only verifies that the user is logged in—not that they hold the admin or owner role.",
    whyScannersMissIt:
      "Static scanners cannot tell which routes are intended to be admin-only versus standard user routes unless they understand your product's role model.",
    exploitMechanics: [
      "A standard member inspects client JS bundles or network traffic and discovers /api/admin/users or DELETE /api/org/members.",
      "They replay the request with their regular member session cookie.",
      "Because the backend checks auth().userId without checking role === 'admin', the privileged action succeeds.",
    ],
    vulnerableCode: {
      filename: "app/api/admin/export/route.ts",
      language: "ts",
      code: `export async function GET() {
  const { userId } = await auth();
  // VULNERABLE: any signed-in user can export all customer data
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const data = await db.select().from(customers);
  return Response.json({ data });
}`,
    },
    fixedCode: {
      filename: "app/api/admin/export/route.ts",
      language: "ts",
      code: `export async function GET() {
  const { userId, sessionClaims } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // SAFE: enforce explicit role check on the server
  if (sessionClaims?.metadata?.role !== "admin") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const data = await db.select().from(customers);
  return Response.json({ data });
}`,
    },
    howMirnVerifies:
      "MIR-N identifies administrative, billing, and destructive routes in your repo and executes live probes using a standard low-privilege account to verify 403 Forbidden enforcement.",
    faqs: [
      {
        question: "What is the difference between BOLA (IDOR) and BFLA?",
        answer:
          "BOLA/IDOR is accessing another user's object (same role, wrong record). BFLA is invoking a function or endpoint reserved for a higher role (e.g., member calling an admin endpoint).",
      },
      {
        question: "Is hiding admin pages in React enough?",
        answer:
          "Never. Attackers bypass the UI completely and call API endpoints directly with curl or browser fetch.",
      },
      {
        question: "How should RBAC be centralized?",
        answer:
          "Create a reusable requireRole('admin') helper called at the top of every privileged route handler and Server Action.",
      },
    ],
  },
  {
    slug: "nextjs-middleware-header-spoofing",
    title: "Next.js Middleware Header Spoofing & Trust Boundary Flaws",
    shortTitle: "Next.js Middleware Spoofing",
    category: "Authentication & Sessions",
    severity: "Critical",
    cwe: "CWE-290",
    owasp: "A01:2021 Broken Access Control",
    stackTags: ["Next.js", "Middleware", "Headers"],
    metaDescription:
      "Protect Next.js apps from middleware bypass and header spoofing flaws (like x-user-id and x-middleware-subrequest) by enforcing auth in route handlers.",
    summary:
      "Applications that pass authentication state from middleware to route handlers via custom headers (like x-user-id) or rely on outdated Next.js middleware versions can be bypassed if an attacker injects spoofed headers directly into the incoming request.",
    whyScannersMissIt:
      "Reading req.headers.get('x-user-id') looks syntactically valid to linters; only analyzing the full trust boundary from edge middleware to route handler exposes header spoofing.",
    exploitMechanics: [
      "The attacker sends an HTTP request with a forged header such as x-user-id: admin_1 or x-forwarded-user: owner.",
      "If middleware fails to strip incoming internal headers—or is bypassed on an unmatched path—the downstream route handler trusts the spoofed identity.",
      "The attacker impersonates any user without credentials.",
    ],
    vulnerableCode: {
      filename: "app/api/account/route.ts",
      language: "ts",
      code: `export async function GET(req: Request) {
  // VULNERABLE: trusts an arbitrary request header settable by clients
  const userId = req.headers.get("x-user-id");
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await getAccount(userId));
}`,
    },
    fixedCode: {
      filename: "app/api/account/route.ts",
      language: "ts",
      code: `import { auth } from "@clerk/nextjs/server";

export async function GET() {
  // SAFE: verify cryptographic session directly inside the handler
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await getAccount(userId));
}`,
    },
    howMirnVerifies:
      "MIR-N flags custom identity headers in route handlers and tests staging with spoofed internal headers to prove whether your auth boundary rejects forged identities.",
    faqs: [
      {
        question: "Does upgrading Next.js fix x-middleware-subrequest (CVE-2025-29927)?",
        answer:
          "Yes, keeping Next.js updated patches the framework-level bypass, and verifying auth() directly inside route handlers protects you even if middleware is misconfigured.",
      },
      {
        question: "Is it safe to trust x-forwarded-for for rate limiting or IP allowlists?",
        answer:
          "Only trust the rightmost proxy-appended IP from your hosting platform (e.g., Vercel's x-vercel-forwarded-for), as clients can spoof leading x-forwarded-for values.",
      },
      {
        question: "Can I pass data from middleware to routes safely?",
        answer:
          "Avoid passing auth identity via headers; re-verify the signed session cookie or JWT in your Server Component or API route.",
      },
    ],
  },
  {
    slug: "oauth-account-takeover",
    title: "OAuth Account Takeover & Pre-Account Hijacking in SaaS",
    shortTitle: "OAuth Account Takeover",
    category: "Authentication & Sessions",
    severity: "High",
    cwe: "CWE-287",
    owasp: "A07:2021 Identification and Authentication Failures",
    stackTags: ["OAuth 2.0", "SSO", "GitHub", "Google"],
    metaDescription:
      "Prevent OAuth account takeover caused by missing state CSRF checks, open redirect_uri parameters, and unsafe email auto-linking.",
    summary:
      "Custom OAuth flows (like connecting GitHub or signing in with Google) are frequently vulnerable to missing state parameter validation, open redirect_uri hijacking, or automatically linking an unverified email/password account to an OAuth identity.",
    whyScannersMissIt:
      "OAuth security depends on multi-step state transitions across /authorize and /callback routes, which single-file static rules rarely trace end-to-end.",
    exploitMechanics: [
      "An attacker starts an OAuth flow on their own account, pauses before /callback, and tricks a victim into visiting the callback URL (missing state CSRF).",
      "Alternatively, the attacker pre-registers a victim's email with a password, and when the victim later signs in with Google, the app merges the accounts without invalidating the attacker's password.",
    ],
    vulnerableCode: {
      filename: "app/api/oauth/callback/route.ts",
      language: "ts",
      code: `export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  // VULNERABLE: no cryptographic state verification against HttpOnly cookie
  const token = await exchangeCodeForToken(code!);
  await linkAccountToCurrentUser(token);
  return Response.redirect("/workspace");
}`,
    },
    fixedCode: {
      filename: "app/api/oauth/callback/route.ts",
      language: "ts",
      code: `import { cookies } from "next/headers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = (await cookies()).get("oauth_state")?.value;

  // SAFE: strict state match + single-use cookie deletion
  if (!code || !state || !expectedState || state !== expectedState) {
    return Response.json({ error: "Invalid OAuth state" }, { status: 400 });
  }
  (await cookies()).delete("oauth_state");

  const token = await exchangeCodeForToken(code);
  await linkAccountToCurrentUser(token);
  return Response.redirect(new URL("/workspace", url.origin));
}`,
    },
    howMirnVerifies:
      "MIR-N maps OAuth initiation and callback routes in your repo, verifies state/PKCE checks and redirect allowlists, and probes callback endpoints with missing or mismatched state tokens.",
    faqs: [
      {
        question: "Why is the OAuth state parameter mandatory?",
        answer:
          "Without a cryptographically random state bound to the user's browser session, attackers can force a victim's account to link to the attacker's OAuth provider (login CSRF).",
      },
      {
        question: "Should I allow dynamic redirect_uri query parameters?",
        answer:
          "No. Use a strict allowlist of relative paths or exact registered callback URLs to prevent open redirects and authorization code theft.",
      },
      {
        question: "What is pre-account hijacking?",
        answer:
          "When an attacker creates an unverified password account using a victim's email before the victim signs up via SSO, and the app later merges the two without resetting credentials.",
      },
    ],
  },
  {
    slug: "ssrf-internal-metadata-exposure",
    title: "SSRF & Cloud Metadata Exposure in URL Fetchers & Webhooks",
    shortTitle: "SSRF & Internal Exposure",
    category: "API & Cloud Security",
    severity: "Critical",
    cwe: "CWE-918",
    owasp: "A10:2021 Server-Side Request Forgery (SSRF)",
    stackTags: ["Node.js", "SSRF", "Cloud", "Webhooks"],
    metaDescription:
      "Prevent Server-Side Request Forgery (SSRF) in link previews, webhook testers, and PDF generators by blocking private IPs and validating redirects.",
    summary:
      "Any feature that fetches a user-supplied URL—such as link previews, avatar imports, webhook testers, or security scanners—can be abused to probe localhost services, internal admin panels, or cloud metadata endpoints like 169.254.169.254.",
    whyScannersMissIt:
      "A simple `fetch(userUrl)` often looks intentional. Even when developers add a naive string check like `!url.includes('localhost')`, attackers bypass it with IPv6 literals, decimal IPs, or 302 redirects.",
    exploitMechanics: [
      "The attacker submits http://169.254.169.254/latest/meta-data/ or a domain they control that returns a 302 redirect to http://127.0.0.1:5432.",
      "The server follows the redirect without re-checking the resolved IP address.",
      "Internal cloud credentials or service responses are leaked back in the API response or error message.",
    ],
    vulnerableCode: {
      filename: "app/api/preview/route.ts",
      language: "ts",
      code: `export async function POST(req: Request) {
  const { url } = await req.json();
  // VULNERABLE: follows redirects and permits private/loopback IPs
  const res = await fetch(url);
  return Response.json({ status: res.status, title: await res.text() });
}`,
    },
    fixedCode: {
      filename: "app/api/preview/route.ts",
      language: "ts",
      code: `import dns from "node:dns/promises";
import { isPrivateIp } from "@/lib/net-guard";

export async function POST(req: Request) {
  const parsed = new URL((await req.json()).url);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return Response.json({ error: "Invalid protocol" }, { status: 400 });
  }
  const addrs = await dns.lookup(parsed.hostname, { all: true });
  if (addrs.some((a) => isPrivateIp(a.address))) {
    return Response.json({ error: "Blocked host" }, { status: 400 });
  }
  const res = await fetch(parsed.toString(), { redirect: "manual" });
  return Response.json({ status: res.status });
}`,
    },
    howMirnVerifies:
      "MIR-N identifies outbound fetch/axios sinks accepting user input, checks for DNS-resolved private IP blocking and redirect guards, and validates safe rejection on your staging endpoints.",
    faqs: [
      {
        question: "Why isn't checking the hostname string enough to stop SSRF?",
        answer:
          "An attacker can point a public domain like evil.com to 127.0.0.1 via an A record, or return a 302 redirect to 169.254.169.254. You must validate resolved IPs on every hop.",
      },
      {
        question: "Does IMDSv2 on AWS completely remove SSRF risk?",
        answer:
          "IMDSv2 mitigates AWS metadata theft, but SSRF can still reach internal Redis, Postgres, admin dashboards, and sidecar services on private networks.",
      },
      {
        question: "How does MIR-N's own /scan endpoint prevent SSRF?",
        answer:
          "MIR-N validates protocols, resolves DNS to block all private/loopback/link-local IPv4 and IPv6 ranges, and re-validates every manual redirect hop.",
      },
    ],
  },
  {
    slug: "graphql-batching-idor",
    title: "GraphQL Batching, Introspection & Field-Level Auth Bypass",
    shortTitle: "GraphQL Batching & IDOR",
    category: "API & Cloud Security",
    severity: "High",
    cwe: "CWE-770",
    owasp: "API4:2023 Unrestricted Resource Consumption",
    stackTags: ["GraphQL", "API Security", "Resolvers"],
    metaDescription:
      "Secure GraphQL APIs against nested resolver IDORs, alias batching brute-force attacks, and production schema introspection leaks.",
    summary:
      "GraphQL exposes a rich object graph through a single endpoint. When authorization is enforced only on top-level queries but omitted on nested field resolvers, or when query batching/aliases are unbounded, attackers can traverse into private records or brute-force OTPs in a single HTTP request.",
    whyScannersMissIt:
      "GraphQL schemas and resolver maps decouple authorization from HTTP routes, making it difficult for traditional URL-based DAST or regex SAST tools to spot missing nested checks.",
    exploitMechanics: [
      "The attacker queries an accessible object (e.g., a public comment) and traverses nested fields like author { email, billingPlan, apiKeys }.",
      "Or they pack 500 aliased login/OTP mutations into one HTTP POST request to bypass per-request rate limits.",
    ],
    vulnerableCode: {
      filename: "graphql/resolvers/user.ts",
      language: "ts",
      code: `export const UserResolvers = {
  // VULNERABLE: any viewer who can reach a User node can read their email
  email: (parent: { email: string }) => parent.email,
};`,
    },
    fixedCode: {
      filename: "graphql/resolvers/user.ts",
      language: "ts",
      code: `export const UserResolvers = {
  // SAFE: field-level authorization check against context.currentUser
  email: (parent: { id: string; email: string }, _args: unknown, ctx: GraphQLContext) => {
    if (ctx.currentUser?.id !== parent.id && ctx.currentUser?.role !== "admin") {
      return null;
    }
    return parent.email;
  },
};`,
    },
    howMirnVerifies:
      "MIR-N maps GraphQL schemas and resolver authorization hooks in your repository, then runs real browser/API verification queries against staging to confirm field-level isolation.",
    faqs: [
      {
        question: "Should GraphQL introspection be disabled in production?",
        answer:
          "Yes, disable introspection in production for private APIs, while remembering that disabling introspection is defense-in-depth—not a substitute for resolver authorization.",
      },
      {
        question: "How do I stop GraphQL alias batching attacks?",
        answer:
          "Enforce query depth limits, query complexity/cost scoring, and cap the number of aliases or batched operations per request.",
      },
      {
        question: "Where should authorization live in GraphQL?",
        answer:
          "In your business-logic/service layer or per-field resolver directives so every graph traversal path enforces the same ownership rules.",
      },
    ],
  },
  {
    slug: "api-key-client-bundle-leak",
    title: "API Keys & Service Role Secrets Leaked in Client Bundles",
    shortTitle: "Client Bundle Secret Leaks",
    category: "API & Cloud Security",
    severity: "Critical",
    cwe: "CWE-798",
    owasp: "A02:2021 Cryptographic Failures",
    stackTags: ["Next.js", "NEXT_PUBLIC_", "Secrets"],
    metaDescription:
      "Avoid leaking Stripe secret keys, Supabase service_role tokens, and OpenAI/Gemini keys via NEXT_PUBLIC_ prefixes or accidental client component imports.",
    summary:
      "In Next.js and Vite, any environment variable prefixed with NEXT_PUBLIC_ or VITE_ is statically inlined into JavaScript bundles shipped to every browser. Similarly, importing a server helper into a 'use client' file can accidentally expose privileged keys or internal endpoints.",
    whyScannersMissIt:
      "Secret scanners look for hardcoded strings in git history, not dynamically referenced process.env.NEXT_PUBLIC_SERVICE_KEY variables that become exposed only at build time.",
    exploitMechanics: [
      "The attacker opens the site's /_next/static/chunks/*.js files or runs a regex scan over loaded JS bundles.",
      "They extract an inlined service key (e.g., Supabase service_role, OpenAI, or webhook secret).",
      "They use the key directly from their machine to bypass RLS or run up massive API bills.",
    ],
    vulnerableCode: {
      filename: "components/AdminSync.tsx",
      language: "ts",
      code: `"use client";
// VULNERABLE: NEXT_PUBLIC_ inlines this secret into browser JS
const SERVICE_KEY = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!;`,
    },
    fixedCode: {
      filename: "app/api/admin/sync/route.ts",
      language: "ts",
      code: `import "server-only";
// SAFE: keep secrets strictly on the server without NEXT_PUBLIC_ prefix
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;`,
    },
    howMirnVerifies:
      "MIR-N checks both your repo's NEXT_PUBLIC_ usage and the live rendered DOM/JS chunks inside Browserbase, automatically flagging and redacting any leaked high-entropy tokens.",
    faqs: [
      {
        question: "How can I prevent server modules from being imported into client components?",
        answer:
          "Add `import 'server-only';` at the top of any file that reads secret environment variables or database clients so Next.js fails the build if a client component imports it.",
      },
      {
        question: "If I accidentally exposed a key in a bundle, is removing it from code enough?",
        answer:
          "No. Treat any key ever shipped in a public bundle as compromised and rotate/revoke it immediately.",
      },
      {
        question: "Are Clerk publishable keys or Supabase anon keys considered secrets?",
        answer:
          "No, publishable/anon keys are intentionally public. Only secret keys (sk_live_, service_role, database URLs, webhook secrets) must stay server-only.",
      },
    ],
  },
  {
    slug: "session-fixation-cookie-flags",
    title: "Session Fixation & Missing Auth Cookie Security Flags",
    shortTitle: "Auth Cookie Security Flags",
    category: "Authentication & Sessions",
    severity: "High",
    cwe: "CWE-614",
    owasp: "A07:2021 Identification and Authentication Failures",
    stackTags: ["Cookies", "HttpOnly", "SameSite", "CSRF"],
    metaDescription:
      "Harden authentication cookies against XSS theft and CSRF attacks using HttpOnly, Secure, SameSite, and __Host- cookie prefixes.",
    summary:
      "Session cookies issued without HttpOnly, Secure, and SameSite attributes expose users to session hijacking via XSS, plaintext interception, or cross-site request forgery (CSRF) on state-changing endpoints.",
    whyScannersMissIt:
      "Cookie attributes are frequently set dynamically across reverse proxies, auth SDKs, and custom middleware, so static code checks miss what the browser actually receives over the wire.",
    exploitMechanics: [
      "If HttpOnly is missing, any minor XSS or compromised third-party script reads document.cookie and exfiltrates the session.",
      "If SameSite=None is set without CSRF tokens, a malicious site submits a hidden form to your API and executes authenticated actions as the victim.",
    ],
    vulnerableCode: {
      filename: "app/api/login/route.ts",
      language: "ts",
      code: `// VULNERABLE: readable by JS, sent over HTTP, and vulnerable to CSRF
res.cookies.set("session", token, {
  httpOnly: false,
  secure: false,
  sameSite: "none",
});`,
    },
    fixedCode: {
      filename: "app/api/login/route.ts",
      language: "ts",
      code: `// SAFE: hardened session cookie with __Host- prefix
res.cookies.set("__Host-session", token, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
});`,
    },
    howMirnVerifies:
      "MIR-N's free /scan surface checker and full Browserbase runner inspect live Set-Cookie headers directly over HTTPS to verify HttpOnly, Secure, and SameSite enforcement.",
    faqs: [
      {
        question: "What does the __Host- cookie prefix do?",
        answer:
          "Browsers enforce that __Host- cookies must have Secure=true, Path=/, and no Domain attribute, preventing subdomain cookie tossing and session fixation.",
      },
      {
        question: "Should I use SameSite=Lax or SameSite=Strict?",
        answer:
          "SameSite=Lax is the recommended default for most SaaS apps: it blocks cross-site POST CSRF while preserving login sessions when users click links into your app.",
      },
      {
        question: "Can I check my site's cookie flags right now?",
        answer:
          "Yes—paste your URL into MIR-N's free /scan tool to inspect your live Set-Cookie flags and security headers in seconds.",
      },
    ],
  },
  {
    slug: "billing-tier-enforcement-bypass",
    title: "SaaS Billing Tier & Plan Limit Enforcement Bypass",
    shortTitle: "Billing Tier Bypass",
    category: "Payments & Business Logic",
    severity: "High",
    cwe: "CWE-840",
    owasp: "API6:2023 Unrestricted Access to Sensitive Business Flows",
    stackTags: ["SaaS Billing", "Entitlements", "Feature Flags"],
    metaDescription:
      "Stop free-tier users from bypassing paywalls and usage quotas by enforcing plan entitlements and credit limits on the server.",
    summary:
      "When SaaS apps gate Pro or Team features only by disabling UI buttons or checking plan flags in React state, free-tier users can call the underlying API endpoints directly to use paid features, exceed seat limits, or run unlimited scans for free.",
    whyScannersMissIt:
      "No static scanner knows which endpoints belong to your Starter, Pro, or Team plans. Only white-box business-logic modeling plus live testing with a free-tier session catches paywall bypasses.",
    exploitMechanics: [
      "A free-tier user inspects client code to find a Pro-only endpoint like POST /api/reports/export-soc2 or POST /api/scans/run.",
      "They invoke the endpoint directly with their valid free-tier session token.",
      "Because the server checks authentication but forgets to verify subscription tier or remaining quota, the paid action executes.",
    ],
    vulnerableCode: {
      filename: "app/api/export/route.ts",
      language: "ts",
      code: `export async function POST() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // VULNERABLE: UI hides export button for free users, but API never checks plan
  const pdf = await generateAuditExport(userId);
  return new Response(pdf);
}`,
    },
    fixedCode: {
      filename: "app/api/export/route.ts",
      language: "ts",
      code: `export async function POST() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // SAFE: enforce server-side entitlement before executing paid work
  const account = await getAccountEntitlements(userId);
  if (!["pro", "team"].includes(account.plan)) {
    return Response.json({ error: "Upgrade required" }, { status: 402 });
  }

  const pdf = await generateAuditExport(userId);
  return new Response(pdf);
}`,
    },
    howMirnVerifies:
      "MIR-N maps your pricing/plan definitions alongside your API routes and tests gated endpoints with a non-privileged account to confirm strict 402/403 enforcement.",
    faqs: [
      {
        question: "Should feature flags be trusted from the client?",
        answer:
          "Never for billing or security. Client flags control UI presentation; the server must independently check the user's persisted plan and quota.",
      },
      {
        question: "How do I enforce usage quotas without race conditions?",
        answer:
          "Perform an atomic conditional increment/decrement in PostgreSQL before kicking off expensive work (like LLM or browser jobs).",
      },
      {
        question: "What HTTP status code should a paywall check return?",
        answer:
          "Return 402 Payment Required or 403 Forbidden with a clear machine-readable error code so your UI can prompt an upgrade.",
      },
    ],
  },
];

export const COMPETITOR_COMPARISONS: CompetitorComparison[] = [
  {
    slug: "burp-suite",
    competitorName: "Burp Suite",
    category: "Manual & Enterprise DAST Proxy",
    metaTitle: "MIR-N vs Burp Suite: Autonomous Exploit Verification vs Manual Pentesting",
    metaDescription:
      "Honest comparison of MIR-N and Burp Suite for SaaS engineering teams: setup time, business-logic verification, false positives, and pricing.",
    tagline:
      "Burp Suite is the gold standard for human pentesters. MIR-N brings automated, white-box business-logic verification to every staging release—without needing a full-time AppSec engineer.",
    verdict:
      "Choose Burp Suite if you have dedicated security researchers doing deep manual interception and custom exploit development. Choose MIR-N if you are a founder or engineering team shipping Next.js/SaaS releases who needs fast, zero-false-positive verification with exact code patches.",
    competitorStrengths: [
      "Unmatched manual HTTP interception, Repeater, Intruder, and BApp extension ecosystem for skilled pentesters.",
      "Mature Enterprise DAST crawling for large legacy web estates.",
      "Deep protocol-level control for custom non-standard web applications.",
    ],
    whereMirnWins: [
      "White-box GitHub context: reads your routes, middleware, and DB schema instead of blindly fuzzing URLs.",
      "Zero manual proxy setup: connect GitHub, verify domain, and get Browserbase session replays in minutes.",
      "Copy-paste TypeScript/SQL patches mapped straight to the vulnerable file in your repo.",
      "Predictable SaaS pricing starting at $29/mo instead of heavy enterprise licensing and manual pentest hours.",
    ],
    bestForCompetitor:
      "Dedicated penetration testers and red teams performing hands-on manual assessments.",
    bestForMirn:
      "Modern SaaS founders and engineering teams wanting automated, proof-backed auth and business-logic verification before every launch.",
    comparisonRows: [
      {
        capability: "Primary Approach",
        mirn: "White-box GitHub threat modeling + live Playwright cloud browser proof",
        competitor: "Black-box intercepting proxy + automated DAST crawler",
      },
      {
        capability: "Business-Logic & IDOR Detection",
        mirn: "Automated from source code routes, auth guards & DB schemas",
        competitor: "Mostly manual via Repeater/Autorize extensions",
      },
      {
        capability: "False Positive Rate",
        mirn: "Near-zero (every finding requires live exploit proof)",
        competitor: "Low for manual testing; moderate-to-high on automated DAST scans",
      },
      {
        capability: "Code-Level Fix Patches",
        mirn: "Built-in copy-paste diffs mapped to exact repo files",
        competitor: "Generic remediation advice (no repo awareness)",
      },
      {
        capability: "Evidence & Replays",
        mirn: "Sanitized HTTP proof + Browserbase video session replay",
        competitor: "Raw HTTP request/response logs",
      },
      {
        capability: "Starting Pricing",
        mirn: "Free /scan check; Starter $29/mo, Pro $99/mo, Team $299/mo",
        competitor: "Burp Suite Pro ~$475/user/yr; Enterprise ~$8,395+/yr",
      },
    ],
    faqs: [
      {
        question: "Can MIR-N replace an annual manual pentest with Burp Suite?",
        answer:
          "MIR-N catches the majority of auth, IDOR, and business-logic flaws continuously before you ship, making annual compliance pentests dramatically cleaner and faster—though regulated enterprises may still keep an annual human pentest for sign-off.",
      },
      {
        question: "Does MIR-N require configuring a local proxy or browser certificates?",
        answer:
          "No. MIR-N runs entirely in the cloud using isolated Browserbase sessions against your verified staging domain.",
      },
    ],
  },
  {
    slug: "snyk",
    competitorName: "Snyk",
    category: "Developer SAST & SCA Platform",
    metaTitle: "MIR-N vs Snyk: Live Exploit Proof vs Static Code & Dependency Scanning",
    metaDescription:
      "Compare MIR-N vs Snyk for modern SaaS security: why static SAST/SCA misses auth & business-logic flaws, and how MIR-N proves real exploitability.",
    tagline:
      "Snyk excels at finding vulnerable npm packages (SCA) and static code patterns (SAST). MIR-N proves whether business-logic and auth bugs are actually exploitable in your running app.",
    verdict:
      "Use Snyk (or Dependabot) for dependency CVE tracking. Use MIR-N when you want to catch real IDOR, RLS bypasses, broken middleware, and multi-tenant leaks without drowning in 500 noisy static warnings.",
    competitorStrengths: [
      "Industry-leading open-source dependency vulnerability database (SCA) and container/IaC scanning.",
      "Tight IDE and GitHub PR integrations for catching known CVEs early.",
      "Broad enterprise compliance reporting across many languages.",
    ],
    whereMirnWins: [
      "Proves real exploitability live in Playwright/Browserbase instead of flagging theoretical static sinks.",
      "Finds business-logic flaws (IDOR, role escalation, webhook replay, billing bypass) that SAST cannot model.",
      "Zero alert fatigue: no 400-line static linter dumps to triage.",
      "Transparent, founder-friendly pricing ($29–$299/mo) with no per-seat enterprise sales calls.",
    ],
    bestForCompetitor:
      "Teams prioritizing open-source dependency CVE tracking, container scanning, and IaC linting.",
    bestForMirn:
      "Engineering teams tired of SAST noise who need verified proof of auth, IDOR, and business-logic risks.",
    comparisonRows: [
      {
        capability: "Core Engine",
        mirn: "AI white-box threat modeling + live Browserbase exploit verification",
        competitor: "Static Analysis (SAST), Dependency SCA, Container & IaC",
      },
      {
        capability: "Live Exploit Proof",
        mirn: "Yes — real HTTP traces + Playwright video replays",
        competitor: "No — static reachability heuristics only",
      },
      {
        capability: "IDOR & Multi-Tenant Bugs",
        mirn: "Core focus (multi-persona authenticated probing)",
        competitor: "Largely missed by static pattern matching",
      },
      {
        capability: "False Positives",
        mirn: "Eliminated by live runtime verification",
        competitor: "Common in SAST findings requiring manual triage",
      },
      {
        capability: "Pricing Model",
        mirn: "Starter $29/mo, Pro $99/mo, Team $299/mo (flat workspace)",
        competitor: "Free tier limited; Team ~$25+/dev/mo; Enterprise custom",
      },
    ],
    faqs: [
      {
        question: "Should I use MIR-N alongside Snyk?",
        answer:
          "Yes—they complement each other well. Snyk tracks third-party package CVEs, while MIR-N verifies your own application's auth, access control, and business logic live.",
      },
      {
        question: "Why does Snyk miss Next.js Server Action IDORs?",
        answer:
          "Because an IDOR isn't a syntax bug—it's a missing ownership predicate in your business logic, which static rules cannot reliably verify without runtime testing.",
      },
    ],
  },
  {
    slug: "semgrep",
    competitorName: "Semgrep",
    category: "Static Pattern & Custom Rule SAST",
    metaTitle: "MIR-N vs Semgrep: Runtime Exploit Verification vs Static Code Rules",
    metaDescription:
      "Honest comparison of MIR-N vs Semgrep: static AST rule matching versus live Playwright exploit verification for auth and business-logic flaws.",
    tagline:
      "Semgrep is fast and awesome for enforcing custom AST coding rules in CI. MIR-N goes beyond static syntax to actually interrogate and prove vulnerabilities against your live staging app.",
    verdict:
      "Choose Semgrep if you have AppSec engineers writing custom AST guardrails for CI. Choose MIR-N if you want autonomous verification that proves real auth and IDOR exploits with zero rule maintenance.",
    competitorStrengths: [
      "Blazing-fast AST pattern matching with an expressive YAML rule syntax.",
      "Great for enforcing org-wide secure coding conventions on every pull request.",
      "Strong open-source core with broad language support.",
    ],
    whereMirnWins: [
      "No YAML rule writing or tuning required—MIR-N understands your repo's auth and business logic automatically.",
      "Verifies findings live against your staging URL in real browsers, eliminating static false positives.",
      "Catches multi-file authorization gaps across middleware, API routes, webhooks, and database schemas.",
      "Delivers video session replays and sanitized HTTP proof stakeholders can immediately trust.",
    ],
    bestForCompetitor:
      "Security engineering teams maintaining custom secure-coding guardrails in CI/CD.",
    bestForMirn:
      "Fast-moving product teams who want verified exploit proof and ready-to-merge fixes without writing SAST rules.",
    comparisonRows: [
      {
        capability: "Detection Method",
        mirn: "LLM white-box reasoning + live Playwright browser verification",
        competitor: "Static AST & taint analysis rules",
      },
      {
        capability: "Rule Maintenance",
        mirn: "Zero — adapts automatically to your stack & schema",
        competitor: "Requires writing/tuning rules to reduce noise",
      },
      {
        capability: "Runtime Verification",
        mirn: "Yes — real staging execution with Browserbase replay",
        competitor: "No — static source analysis only",
      },
      {
        capability: "Auth & Business Logic",
        mirn: "High coverage (IDOR, RLS, RBAC, webhooks, billing)",
        competitor: "Limited to explicit code patterns",
      },
      {
        capability: "Pricing",
        mirn: "Starter $29/mo, Pro $99/mo, Team $299/mo",
        competitor: "Free OSS; Team ~$40/contributor/mo; Enterprise custom",
      },
    ],
    faqs: [
      {
        question: "Can Semgrep detect broken access control?",
        answer:
          "Only if you hand-author custom rules tailored to your specific auth helpers—and even then, Semgrep cannot prove whether a route is actually reachable and exploitable at runtime.",
      },
      {
        question: "How fast is MIR-N to set up compared to Semgrep?",
        answer:
          "Connect GitHub, verify your staging domain via /.well-known/mirn-verify.txt or DNS TXT, and run your first live verification in under 3 minutes.",
      },
    ],
  },
  {
    slug: "aikido",
    competitorName: "Aikido Security",
    category: "All-in-One DevSecOps Aggregator",
    metaTitle: "MIR-N vs Aikido Security: Deep Exploit Verification vs Broad DevSecOps",
    metaDescription:
      "Compare MIR-N and Aikido Security: broad compliance/cloud/SCA aggregation versus focused, zero-false-positive business-logic exploit verification.",
    tagline:
      "Aikido bundles SCA, SAST, cloud posture, and compliance checklists into one dashboard. MIR-N goes deep on the hardest problem in AppSec: proving real business-logic and auth exploits in your app.",
    verdict:
      "Choose Aikido if you want a single compliance-oriented umbrella across AWS, Docker, dependencies, and SAST. Choose MIR-N if you want deep, Playwright-proven verification of auth, IDOR, and SaaS business logic at a fraction of the price.",
    competitorStrengths: [
      "All-in-one DevSecOps breadth: cloud posture (CSPM), secrets, containers, SCA, SAST, and DAST in one UI.",
      "Good noise deduplication across multiple underlying open-source scanners.",
      "Helpful for SOC 2 / ISO 27001 checkbox coverage across infrastructure.",
    ],
    whereMirnWins: [
      "Purpose-built for business-logic & auth verification (Next.js Server Actions, Supabase RLS, Clerk, webhooks).",
      "Every finding is backed by a Browserbase session video replay and sanitized HTTP exploit proof.",
      "Zero-eval declarative runner with strict same-origin pinning and mandatory domain ownership verification.",
      "Accessible pricing starting at $29/mo (Starter) and $99/mo (Pro) vs Aikido's higher team tiers.",
    ],
    bestForCompetitor:
      "Growing orgs seeking a single pane of glass for cloud, container, dependency, and compliance scanning.",
    bestForMirn:
      "SaaS teams and agencies that need deep, exploit-proven verification of application auth and business logic.",
    comparisonRows: [
      {
        capability: "Focus Area",
        mirn: "Deep AppSec: auth, IDOR, RLS, webhooks & business logic",
        competitor: "Broad DevSecOps: SCA, SAST, Cloud, Containers, Secrets",
      },
      {
        capability: "Exploit Proof & Replay",
        mirn: "Playwright + Browserbase video replay & HTTP trace",
        competitor: "Mostly aggregated scanner alerts; limited surface DAST",
      },
      {
        capability: "Next.js / Supabase / Clerk Depth",
        mirn: "Native white-box modeling for modern TypeScript SaaS stacks",
        competitor: "General-purpose multi-language rules",
      },
      {
        capability: "Pricing",
        mirn: "Starter $29/mo, Pro $99/mo, Team $299/mo",
        competitor: "Free limited tier; Basic ~$350+/mo; Pro ~$700+/mo",
      },
    ],
    faqs: [
      {
        question: "Does MIR-N export audit reports for SOC 2 or client engagements?",
        answer:
          "Yes—all paid plans include clean Markdown and JSON audit report exports with verified HTTP proofs and remediation diffs.",
      },
      {
        question: "Why is MIR-N much cheaper than Aikido?",
        answer:
          "MIR-N focuses tightly on autonomous application security verification rather than bundling 10 unrelated cloud compliance modules.",
      },
    ],
  },
  {
    slug: "checkmarx",
    competitorName: "Checkmarx",
    category: "Enterprise SAST / AppSec Suite",
    metaTitle: "MIR-N vs Checkmarx: Instant Cloud Verification vs Legacy Enterprise SAST",
    metaDescription:
      "Compare MIR-N vs Checkmarx One: fast, self-serve live exploit verification for modern teams versus heavyweight enterprise static analysis.",
    tagline:
      "Checkmarx is built for Fortune 500 security orgs with long procurement cycles and dedicated triage teams. MIR-N gives modern engineering teams instant, self-serve exploit verification in minutes.",
    verdict:
      "Choose Checkmarx if you are a large enterprise standardizing on legacy Java/.NET static compliance across hundreds of repos. Choose MIR-N if you ship modern web/SaaS apps and want zero-false-positive exploit proof today.",
    competitorStrengths: [
      "Deep enterprise governance, legacy language coverage (Java, C#, COBOL, ABAP), and compliance workflows.",
      "Comprehensive AppSec suite (SAST, SCA, IaC, API Security) under one enterprise contract.",
      "Dedicated enterprise account management and custom deployment options.",
    ],
    whereMirnWins: [
      "Self-serve in 3 minutes—no sales calls, multi-month rollouts, or dedicated AppSec triage staff.",
      "Live Playwright browser verification proves real exploitability instead of flooding Jira with static false positives.",
      "Built natively for modern TypeScript, Next.js, Supabase, Clerk, and webhook-driven SaaS architectures.",
      "Transparent monthly pricing ($29 / $99 / $299) vs five-figure annual enterprise contracts.",
    ],
    bestForCompetitor:
      "Large regulated enterprises with dedicated AppSec teams managing legacy polyglot codebases.",
    bestForMirn:
      "Startups, scale-ups, and agencies shipping modern web apps who want fast, proof-backed security verification.",
    comparisonRows: [
      {
        capability: "Time to First Verified Finding",
        mirn: "Under 5 minutes (self-serve)",
        competitor: "Days to weeks (enterprise onboarding & tuning)",
      },
      {
        capability: "Verification Method",
        mirn: "Live Browserbase exploit proof (zero false positives)",
        competitor: "Primarily static analysis (high triage overhead)",
      },
      {
        capability: "Developer Experience",
        mirn: "Copy-paste repo patches + video replays",
        competitor: "Enterprise portals & heavy scan queues",
      },
      {
        capability: "Pricing",
        mirn: "Starter $29/mo, Pro $99/mo, Team $299/mo",
        competitor: "Custom enterprise contracts (typically $30k–$100k+/yr)",
      },
    ],
    faqs: [
      {
        question: "Do I need to talk to sales to try MIR-N?",
        answer:
          "No. You can run an instant free surface check at /scan right now or launch the MIR-N Console self-serve.",
      },
      {
        question: "How does MIR-N keep private source code secure?",
        answer:
          "MIR-N analyzes security-relevant files ephemerally in memory, never permanently stores your repo source code, and encrypts optional staging headers with AES-256-GCM.",
      },
    ],
  },
];

export function getVulnerabilityGuide(slug: string): VulnerabilityGuide | undefined {
  return VULNERABILITY_GUIDES.find((g) => g.slug === slug);
}

export function getCompetitorComparison(slug: string): CompetitorComparison | undefined {
  return COMPETITOR_COMPARISONS.find((c) => c.slug === slug);
}
