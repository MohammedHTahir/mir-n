import { Browserbase } from "@browserbasehq/sdk";
import { chromium, type Browser, type Page } from "playwright-core";
import { validateTargetUrl } from "./auth";
import type {
  SecurityStatus,
  VerificationEvidence,
  VerificationPlan,
  VerificationStep,
} from "./security-types";

const SECRET_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: "Stripe Secret Key", regex: /sk_(live|test)_[0-9a-zA-Z]{16,}/g },
  { name: "GitHub Token", regex: /(ghp|gho|ghu|ghs|ghr)_[0-9a-zA-Z]{20,}/g },
  { name: "AWS Access Key", regex: /AKIA[0-9A-Z]{16}/g },
  { name: "Postgres Connection URI", regex: /postgres(?:ql)?:\/\/[^:\s"']+:[^@\s"']+@[^\s"']+/gi },
  { name: "Private Key Block", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { name: "Google API Key", regex: /AIza[0-9A-Za-z\-_]{35}/g },
];

export function redactSecrets(input: string): string {
  let out = input;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern.regex, (match) => {
      const prefix = match.slice(0, 6);
      return `${prefix}***[REDACTED:${pattern.name}]***`;
    });
  }
  return out;
}

export function scanTextForSecrets(text: string): { name: string; preview: string }[] {
  const hits: { name: string; preview: string }[] = [];
  for (const pattern of SECRET_PATTERNS) {
    pattern.regex.lastIndex = 0;
    const match = pattern.regex.exec(text);
    if (match) {
      hits.push({
        name: pattern.name,
        preview: `${match[0].slice(0, 6)}***[REDACTED]`,
      });
    }
  }
  return hits;
}

function buildUrl(origin: string, path?: string): string {
  if (!path || path === "/") return `${origin}/`;
  if (/^https?:\/\//i.test(path)) {
    const targetOrigin = new URL(origin).origin;
    const parsed = new URL(path);
    if (parsed.origin !== targetOrigin) {
      throw new Error(`Cross-origin step URL blocked: ${parsed.origin} !== ${targetOrigin}`);
    }
    return parsed.toString();
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${origin}${normalizedPath}`;
}

function parseStagingHeaders(stagingAuthHeader?: string | null): Record<string, string> {
  if (!stagingAuthHeader?.trim()) return {};
  const trimmed = stagingAuthHeader.trim();
  if (/^bearer\s+/i.test(trimmed)) {
    return { Authorization: trimmed };
  }
  if (/^cookie:\s*/i.test(trimmed)) {
    return { Cookie: trimmed.replace(/^cookie:\s*/i, "") };
  }
  if (trimmed.includes("=")) {
    return { Cookie: trimmed };
  }
  return { Authorization: `Bearer ${trimmed}` };
}

export type SecurityRunResult = {
  status: SecurityStatus;
  findingSummary: string;
  evidence: VerificationEvidence[];
  logs: string[];
  sessionId?: string;
  sessionUrl?: string;
};

export async function runDeclarativeSecurityPlan({
  baseUrl,
  plan,
  stagingAuthHeader,
}: {
  baseUrl: string;
  plan: VerificationPlan;
  stagingAuthHeader?: string | null;
}): Promise<SecurityRunResult> {
  const urlCheck = validateTargetUrl(baseUrl);
  if (!urlCheck.valid || !urlCheck.origin) {
    throw new Error(urlCheck.error || "Invalid target URL");
  }
  const origin = urlCheck.origin;

  if (!process.env.BROWSERBASE_API_KEY || !process.env.BROWSERBASE_PROJECT_ID) {
    throw new Error("BROWSERBASE_API_KEY and BROWSERBASE_PROJECT_ID must be configured.");
  }

  const bb = new Browserbase({ apiKey: process.env.BROWSERBASE_API_KEY });
  const logs: string[] = [];
  const evidence: VerificationEvidence[] = [];
  const passiveSecretHits: { source: string; name: string; preview: string }[] = [];

  let session: { id: string; connectUrl: string } | null = null;
  let browser: Browser | null = null;

  try {
    logs.push(`[MIR-N] Initializing isolated Browserbase cloud session for ${origin}...`);
    session = await bb.sessions.create({
      projectId: process.env.BROWSERBASE_PROJECT_ID,
    });

    const sessionUrl = `https://www.browserbase.com/sessions/${session.id}`;
    logs.push(`[MIR-N] Cloud session ready: ${session.id}`);

    browser = await chromium.connectOverCDP(session.connectUrl);
    const context = browser.contexts()[0] || (await browser.newContext());
    const page: Page = context.pages()[0] || (await context.newPage());

    // Passive browser telemetry (console + network secret leak watcher)
    page.on("console", (msg) => {
      const text = msg.text();
      const hits = scanTextForSecrets(text);
      for (const hit of hits) {
        passiveSecretHits.push({ source: "browser console", ...hit });
      }
      logs.push(`[BROWSER:${msg.type().toUpperCase()}] ${redactSecrets(text).slice(0, 300)}`);
    });

    page.on("response", async (res) => {
      try {
        const ct = res.headers()["content-type"] || "";
        if (
          res.url().startsWith(origin) &&
          (ct.includes("application/json") || ct.includes("text/plain"))
        ) {
          const body = await res.text();
          const hits = scanTextForSecrets(body.slice(0, 10000));
          for (const hit of hits) {
            passiveSecretHits.push({
              source: `HTTP response ${new URL(res.url()).pathname}`,
              ...hit,
            });
          }
        }
      } catch {
        // Ignore streaming / redirected responses without readable body
      }
    });

    const authHeaders = parseStagingHeaders(stagingAuthHeader);
    const steps = (plan.steps || []).slice(0, 12);

    if (steps.length === 0) {
      throw new Error("Verification plan contained no executable steps.");
    }

    for (const step of steps) {
      await executeStep({
        step,
        origin,
        page,
        authHeaders,
        logs,
        evidence,
        passiveSecretHits,
      });
    }

    // Record any passive secret leaks observed during navigation
    if (passiveSecretHits.length > 0) {
      const unique = Array.from(
        new Map(
          passiveSecretHits.map((h) => [`${h.source}:${h.name}`, h])
        ).values()
      );
      for (const hit of unique) {
        evidence.push({
          stepId: "passive-secret-scan",
          stepLabel: "Passive Secret Exposure Monitor",
          outcome: "vulnerable",
          detail: `Detected potential ${hit.name} exposed in ${hit.source} (${hit.preview}).`,
        });
      }
    }

    await page.close().catch(() => {});
    await browser.close().catch(() => {});

    const vulnerableCount = evidence.filter((e) => e.outcome === "vulnerable").length;
    const secureCount = evidence.filter((e) => e.outcome === "secure").length;
    const errorCount = evidence.filter((e) => e.outcome === "error").length;

    let status: SecurityStatus = "inconclusive";
    let findingSummary = "Verification completed without a definitive signal.";

    if (vulnerableCount > 0) {
      status = "vulnerable";
      const firstVuln = evidence.find((e) => e.outcome === "vulnerable");
      findingSummary = `Confirmed ${vulnerableCount} exploitable security finding(s). Primary signal: ${firstVuln?.detail}`;
    } else if (secureCount > 0 && errorCount === 0) {
      status = "secure";
      findingSummary = `All ${secureCount} live security assertion(s) held under cloud browser verification.`;
    } else if (errorCount > 0) {
      status = "inconclusive";
      findingSummary = `Completed with ${errorCount} step error(s) and no confirmed exploit.`;
    }

    logs.push(`[MIR-N] Final verdict: ${status.toUpperCase()} — ${findingSummary}`);

    return {
      status,
      findingSummary,
      evidence,
      logs,
      sessionId: session.id,
      sessionUrl,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    logs.push(`[MIR-N ERROR] ${message}`);
    if (browser) {
      await browser.close().catch(() => {});
    }
    return {
      status: "error",
      findingSummary: `Verification failed: ${message}`,
      evidence,
      logs,
      sessionId: session?.id,
      sessionUrl: session ? `https://www.browserbase.com/sessions/${session.id}` : undefined,
    };
  }
}

async function executeStep({
  step,
  origin,
  page,
  authHeaders,
  logs,
  evidence,
  passiveSecretHits,
}: {
  step: VerificationStep;
  origin: string;
  page: Page;
  authHeaders: Record<string, string>;
  logs: string[];
  evidence: VerificationEvidence[];
  passiveSecretHits: { source: string; name: string; preview: string }[];
}) {
  logs.push(`[STEP:${step.id}] (${step.action}) ${step.label}`);

  try {
    if (step.action === "goto") {
      const targetUrl = buildUrl(origin, step.path);
      if (step.persona === "authenticated" && Object.keys(authHeaders).length > 0) {
        await page.setExtraHTTPHeaders(authHeaders);
      } else {
        await page.setExtraHTTPHeaders({});
      }

      const response = await page.goto(targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: 18000,
      });
      await page.waitForTimeout(800);

      const finalUrl = page.url();
      const status = response?.status() ?? 0;
      const bodyText = await page.evaluate(() => document.body?.innerText || "");

      logs.push(`  → HTTP ${status} | Final URL: ${finalUrl}`);

      if (step.expectedRedirectContains) {
        if (finalUrl.toLowerCase().includes(step.expectedRedirectContains.toLowerCase())) {
          evidence.push({
            stepId: step.id,
            stepLabel: step.label,
            outcome: "secure",
            httpStatus: status,
            url: finalUrl,
            detail: `Unauthenticated request was safely redirected to ${finalUrl}.`,
          });
          return;
        }
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          httpStatus: status,
          url: finalUrl,
          detail: `Expected redirect containing "${step.expectedRedirectContains}", but route rendered at ${finalUrl} (HTTP ${status}).`,
        });
        return;
      }

      if (step.vulnerableIfBodyContains?.length) {
        const lowerBody = bodyText.toLowerCase();
        const matched = step.vulnerableIfBodyContains.find((needle) =>
          lowerBody.includes(needle.toLowerCase())
        );
        if (matched) {
          evidence.push({
            stepId: step.id,
            stepLabel: step.label,
            outcome: "vulnerable",
            httpStatus: status,
            url: finalUrl,
            detail: `Page exposed restricted content indicator "${matched}" at ${finalUrl}.`,
          });
          return;
        }
      }

      if (step.vulnerableIfStatuses?.includes(status)) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          httpStatus: status,
          url: finalUrl,
          detail: `Route returned unexpected accessible status HTTP ${status} at ${finalUrl}.`,
        });
        return;
      }

      evidence.push({
        stepId: step.id,
        stepLabel: step.label,
        outcome: "secure",
        httpStatus: status,
        url: finalUrl,
        detail: `Route behaved within expected boundary (HTTP ${status} at ${finalUrl}).`,
      });
      return;
    }

    if (step.action === "http_probe") {
      const targetUrl = buildUrl(origin, step.path);
      const allowedMethods = new Set(["GET", "HEAD", "OPTIONS", "POST"]);
      const method = step.method && allowedMethods.has(step.method) ? step.method : "GET";

      const headers: Record<string, string> = {
        Accept: "application/json, text/plain, */*",
      };
      if (step.persona === "authenticated") {
        Object.assign(headers, authHeaders);
      }
      if (method === "POST" && step.body) {
        headers["Content-Type"] = "application/json";
      }

      const res = await page.request.fetch(targetUrl, {
        method,
        headers,
        data: method === "POST" && step.body ? JSON.stringify(step.body) : undefined,
        failOnStatusCode: false,
        maxRedirects: 0,
        timeout: 15000,
      });

      const status = res.status();
      const rawBody = await res.text().catch(() => "");
      const safeSnippet = redactSecrets(rawBody).slice(0, 320);

      logs.push(`  → ${method} ${targetUrl} => HTTP ${status} (${rawBody.length} bytes)`);

      const bodySecretHits = scanTextForSecrets(rawBody.slice(0, 12000));
      if (bodySecretHits.length > 0) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          httpStatus: status,
          url: targetUrl,
          snippet: safeSnippet,
          detail: `Endpoint leaked sensitive credential material (${bodySecretHits.map((h) => h.name).join(", ")}) in HTTP ${status} response.`,
        });
        return;
      }

      if (step.vulnerableIfBodyContains?.length) {
        const lower = rawBody.toLowerCase();
        const hit = step.vulnerableIfBodyContains.find((s) => lower.includes(s.toLowerCase()));
        if (hit && status >= 200 && status < 300) {
          evidence.push({
            stepId: step.id,
            stepLabel: step.label,
            outcome: "vulnerable",
            httpStatus: status,
            url: targetUrl,
            snippet: safeSnippet,
            detail: `Endpoint returned HTTP ${status} containing sensitive payload marker "${hit}".`,
          });
          return;
        }
      }

      if (step.vulnerableIfStatuses?.includes(status)) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          httpStatus: status,
          url: targetUrl,
          snippet: safeSnippet,
          detail: `Probe ${method} ${step.path} returned HTTP ${status} (expected rejection: ${(step.expectedSafeStatuses || [401, 403]).join("/")}).`,
        });
        return;
      }

      if (step.expectedSafeStatuses?.length) {
        if (step.expectedSafeStatuses.includes(status)) {
          evidence.push({
            stepId: step.id,
            stepLabel: step.label,
            outcome: "secure",
            httpStatus: status,
            url: targetUrl,
            detail: `Endpoint properly rejected probe with HTTP ${status}.`,
          });
        } else {
          evidence.push({
            stepId: step.id,
            stepLabel: step.label,
            outcome: "info",
            httpStatus: status,
            url: targetUrl,
            snippet: safeSnippet,
            detail: `Endpoint returned HTTP ${status} (neither in expected safe list nor vulnerable list).`,
          });
        }
        return;
      }

      evidence.push({
        stepId: step.id,
        stepLabel: step.label,
        outcome: status === 401 || status === 403 || status === 307 || status === 302 ? "secure" : "info",
        httpStatus: status,
        url: targetUrl,
        snippet: safeSnippet,
        detail: `Probe completed with HTTP ${status}.`,
      });
      return;
    }

    if (step.action === "check_headers") {
      const targetUrl = buildUrl(origin, step.path || "/");
      const res = await page.request.fetch(targetUrl, {
        method: "GET",
        failOnStatusCode: false,
        timeout: 15000,
      });
      const headers = res.headers();
      const required = step.requiredHeaders?.length
        ? step.requiredHeaders
        : ["x-content-type-options", "x-frame-options", "strict-transport-security"];

      const missing = required.filter((h) => !headers[h.toLowerCase()]);
      const dangerousCors =
        headers["access-control-allow-origin"] === "*" &&
        headers["access-control-allow-credentials"] === "true";

      logs.push(`  → Checked headers on ${targetUrl} (missing: ${missing.join(", ") || "none"})`);

      if (dangerousCors) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          httpStatus: res.status(),
          url: targetUrl,
          detail: "Dangerous CORS configuration: Access-Control-Allow-Origin: * combined with Allow-Credentials: true.",
        });
      } else if (missing.length > 0) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          httpStatus: res.status(),
          url: targetUrl,
          detail: `Missing hardened security headers on ${step.path || "/"}: ${missing.join(", ")}.`,
        });
      } else {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "secure",
          httpStatus: res.status(),
          url: targetUrl,
          detail: `All required security headers present (${required.join(", ")}).`,
        });
      }
      return;
    }

    if (step.action === "check_cookies") {
      const cookies = await page.context().cookies(origin);
      const patterns = step.sensitiveCookiePatterns?.length
        ? step.sensitiveCookiePatterns
        : ["token", "session", "auth", "jwt", "sid"];

      const issues: string[] = [];
      for (const c of cookies) {
        const isSensitive = patterns.some((p) =>
          c.name.toLowerCase().includes(p.toLowerCase())
        );
        if (isSensitive) {
          if (!c.httpOnly) issues.push(`Cookie "${c.name}" is missing HttpOnly flag`);
          if (origin.startsWith("https://") && !c.secure) {
            issues.push(`Cookie "${c.name}" is missing Secure flag`);
          }
          if (c.sameSite === "None" && !c.secure) {
            issues.push(`Cookie "${c.name}" has SameSite=None without Secure`);
          }
        }
      }

      logs.push(`  → Audited ${cookies.length} cookie(s), found ${issues.length} flag issue(s).`);

      if (issues.length > 0) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          url: origin,
          detail: issues.join("; "),
        });
      } else {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "secure",
          url: origin,
          detail:
            cookies.length > 0
              ? `All ${cookies.length} observed cookie(s) passed HttpOnly/Secure flag checks.`
              : "No insecure auth cookies exposed in browser jar.",
        });
      }
      return;
    }

    if (step.action === "check_client_exposure") {
      const targetUrl = buildUrl(origin, step.path || "/");
      if (page.url() === "about:blank" || step.path) {
        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
        await page.waitForTimeout(600);
      }

      const clientData = await page.evaluate(() => {
        const ls: Record<string, string> = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) ls[k] = localStorage.getItem(k) || "";
        }
        const ss: Record<string, string> = {};
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k) ss[k] = sessionStorage.getItem(k) || "";
        }
        const html = document.documentElement?.outerHTML?.slice(0, 80000) || "";
        return { ls, ss, html, cookieStr: document.cookie };
      });

      const findings: string[] = [];
      for (const [k, v] of Object.entries(clientData.ls)) {
        const hits = scanTextForSecrets(v);
        if (hits.length > 0) {
          findings.push(`localStorage["${k}"] contains ${hits.map((h) => h.name).join(", ")}`);
        }
        if (/token|secret|auth/i.test(k) && v.length > 20) {
          findings.push(`localStorage["${k}"] stores sensitive auth/token value readable by JS`);
        }
      }
      for (const [k, v] of Object.entries(clientData.ss)) {
        const hits = scanTextForSecrets(v);
        if (hits.length > 0) {
          findings.push(`sessionStorage["${k}"] contains ${hits.map((h) => h.name).join(", ")}`);
        }
      }
      const htmlHits = scanTextForSecrets(clientData.html);
      for (const hit of htmlHits) {
        findings.push(`DOM/inline script contains ${hit.name} (${hit.preview})`);
      }
      if (clientData.cookieStr) {
        const cookieHits = scanTextForSecrets(clientData.cookieStr);
        for (const hit of cookieHits) {
          findings.push(`document.cookie exposes ${hit.name}`);
        }
      }

      logs.push(`  → Client exposure scan complete (${findings.length} finding(s)).`);

      if (findings.length > 0) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "vulnerable",
          url: page.url(),
          detail: findings.join("; "),
        });
      } else if (passiveSecretHits.length === 0) {
        evidence.push({
          stepId: step.id,
          stepLabel: step.label,
          outcome: "secure",
          url: page.url(),
          detail: "No leaked credentials, tokens, or secrets found in DOM, storage, or JS-readable cookies.",
        });
      }
      return;
    }

    if (step.action === "interact") {
      if (step.interactionType === "wait") {
        const ms = Math.min(Math.max(step.waitMs ?? 1000, 100), 5000);
        await page.waitForTimeout(ms);
        logs.push(`  → Waited ${ms}ms`);
        return;
      }
      if (step.selector && step.interactionType === "fill" && step.value !== undefined) {
        await page.locator(step.selector).first().fill(step.value, { timeout: 5000 });
        logs.push(`  → Filled selector ${step.selector}`);
        return;
      }
      if (step.selector && step.interactionType === "click") {
        await page.locator(step.selector).first().click({ timeout: 5000 });
        await page.waitForTimeout(700);
        logs.push(`  → Clicked selector ${step.selector}`);
        return;
      }
    }
  } catch (stepErr: unknown) {
    const msg = stepErr instanceof Error ? stepErr.message : String(stepErr);
    logs.push(`  → [STEP ERROR] ${msg}`);
    evidence.push({
      stepId: step.id,
      stepLabel: step.label,
      outcome: "error",
      detail: `Step could not complete: ${msg}`,
    });
  }
}
