import dns from "node:dns/promises";
import net from "node:net";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export type CheckStatus = "pass" | "warn" | "fail" | "info";

export type SurfaceCheckItem = {
  id: string;
  label: string;
  category: "Transport" | "Headers" | "Cookies" | "Exposure";
  status: CheckStatus;
  detail: string;
  value?: string;
};

export type PreviewFinding = {
  severity: "Critical" | "High" | "Medium" | "Info";
  title: string;
  summary: string;
  remediation: string;
  guideSlug?: string;
};

export type PublicScanResponse = {
  scannedUrl: string;
  finalUrl: string;
  statusCode: number;
  durationMs: number;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  checks: SurfaceCheckItem[];
  previewFinding: PreviewFinding;
};

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24, 192.0.2.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
    return true;
  }
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // fc00::/7
  if (
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true; // fe80::/10
  }
  if (normalized.startsWith("ff")) return true; // ff00::/8 multicast
  if (normalized.startsWith("64:ff9b:")) return true; // NAT64
  if (normalized.startsWith("2001:db8:")) return true; // documentation
  return false;
}

function isPublicIp(address: string): boolean {
  const version = net.isIP(address);
  if (version === 4) return !isPrivateIpv4(address);
  if (version === 6) return !isPrivateIpv6(address);
  return false;
}

async function validatePublicUrl(raw: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error("Please enter a valid public http:// or https:// URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not permitted.");
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    throw new Error("Only standard web ports (80 and 443) are permitted.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa")
  ) {
    throw new Error("Localhost and internal hostnames are blocked for security.");
  }

  const strippedHost = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;

  if (net.isIP(strippedHost)) {
    if (!isPublicIp(strippedHost)) {
      throw new Error("Private, loopback, and reserved IP addresses are blocked.");
    }
    return parsed;
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error("Could not resolve DNS for that domain. Verify the URL and try again.");
  }

  if (!resolved.length || resolved.some((r) => !isPublicIp(r.address))) {
    throw new Error("Target domain resolves to a private or non-public IP address.");
  }

  return parsed;
}

const USER_AGENT = "MIR-N-Surface-Check/1.0 (+https://mir-n.com/scan)";

async function safeFetchWithRedirects(
  initialUrl: URL,
  timeoutMs: number,
  maxRedirects = 3
): Promise<{ response: Response; finalUrl: URL }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    const isRedirect = [301, 302, 303, 307, 308].includes(res.status);
    const location = res.headers.get("location");

    if (isRedirect && location && hop < maxRedirects) {
      await res.body?.cancel().catch(() => {});
      const nextUrl = new URL(location, currentUrl);
      currentUrl = await validatePublicUrl(nextUrl.toString());
      continue;
    }

    return { response: res, finalUrl: currentUrl };
  }

  throw new Error("Too many redirects while reaching the target URL.");
}

async function readBodyPrefix(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value.subarray(0, Math.min(value.length, maxBytes - total)));
      total += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(total > maxBytes ? maxBytes : total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

async function probePath(
  origin: string,
  path: string,
  maxBytes: number
): Promise<{ status: number; contentType: string; snippet: string } | null> {
  try {
    const target = new URL(path, origin);
    const res = await fetch(target.toString(), {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(4000),
    });
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    const snippet = res.status === 200 ? await readBodyPrefix(res, maxBytes) : "";
    if (res.status !== 200) {
      await res.body?.cancel().catch(() => {});
    }
    return { status: res.status, contentType, snippet };
  } catch {
    return null;
  }
}

function getClientIp(req: Request): string {
  const vercelIp = req.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "anonymous";
}

function computeGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 88) return "A";
  if (score >= 74) return "B";
  if (score >= 58) return "C";
  if (score >= 42) return "D";
  return "F";
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit({
      key: `public-scan:${ip}`,
      limit: 15,
      windowSec: 600,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit reached. Please wait ${rl.resetAfterSec}s before running another free scan.`,
        },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
    if (!body || typeof body.url !== "string" || !body.url.trim()) {
      return NextResponse.json(
        { error: "Please provide a public URL to scan." },
        { status: 400 }
      );
    }

    const rawInput = body.url.trim();
    const hasScheme =
      /^[a-z][a-z0-9+.-]*:\/\//i.test(rawInput) ||
      /^(file|ftp|ftps|gopher|javascript|data|vbscript|mailto|tel|dict|ldap|ldaps):/i.test(
        rawInput
      );
    const normalizedInput = hasScheme ? rawInput : `https://${rawInput}`;

    let targetUrl: URL;
    try {
      targetUrl = await validatePublicUrl(normalizedInput);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid target URL." },
        { status: 400 }
      );
    }

    let rootResult: { response: Response; finalUrl: URL };
    try {
      rootResult = await safeFetchWithRedirects(targetUrl, 6000, 3);
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? `Could not reach target URL: ${err.message}`
              : "Could not reach target URL within timeout.",
        },
        { status: 502 }
      );
    }

    const { response, finalUrl } = rootResult;
    const headers = response.headers;
    await response.body?.cancel().catch(() => {});

    // Parallel non-destructive common path checks
    const [envProbe, gitProbe, robotsProbe] = await Promise.all([
      probePath(finalUrl.origin, "/.env", 512),
      probePath(finalUrl.origin, "/.git/HEAD", 256),
      probePath(finalUrl.origin, "/robots.txt", 2048),
    ]);

    const checks: SurfaceCheckItem[] = [];
    let score = 100;

    // 1. HTTPS & HSTS
    const isHttps = finalUrl.protocol === "https:";
    const hsts = headers.get("strict-transport-security");
    if (!isHttps) {
      score -= 25;
      checks.push({
        id: "https-hsts",
        label: "HTTPS & HSTS Enforcement",
        category: "Transport",
        status: "fail",
        detail: "Site resolved over plaintext HTTP without redirecting to HTTPS.",
      });
    } else if (!hsts) {
      score -= 12;
      checks.push({
        id: "https-hsts",
        label: "HTTPS & HSTS Enforcement",
        category: "Transport",
        status: "warn",
        detail: "HTTPS is active, but Strict-Transport-Security (HSTS) header is missing.",
      });
    } else {
      checks.push({
        id: "https-hsts",
        label: "HTTPS & HSTS Enforcement",
        category: "Transport",
        status: "pass",
        detail: "HTTPS active with Strict-Transport-Security enforced.",
        value: hsts.slice(0, 80),
      });
    }

    // 2. CSP
    const csp = headers.get("content-security-policy");
    if (!csp) {
      score -= 16;
      checks.push({
        id: "csp",
        label: "Content-Security-Policy (CSP)",
        category: "Headers",
        status: "fail",
        detail: "No Content-Security-Policy header detected, increasing XSS impact.",
      });
    } else if (csp.includes("'unsafe-eval'")) {
      score -= 6;
      checks.push({
        id: "csp",
        label: "Content-Security-Policy (CSP)",
        category: "Headers",
        status: "warn",
        detail: "CSP is present but permits 'unsafe-eval', weakening script injection defense.",
      });
    } else {
      checks.push({
        id: "csp",
        label: "Content-Security-Policy (CSP)",
        category: "Headers",
        status: "pass",
        detail: "Content-Security-Policy header is configured.",
      });
    }

    // 3. Clickjacking (X-Frame-Options or CSP frame-ancestors)
    const xfo = headers.get("x-frame-options");
    const hasFrameAncestors = Boolean(csp && /frame-ancestors/i.test(csp));
    if (!xfo && !hasFrameAncestors) {
      score -= 10;
      checks.push({
        id: "clickjacking",
        label: "Clickjacking Protection",
        category: "Headers",
        status: "warn",
        detail: "Missing both X-Frame-Options and CSP frame-ancestors directives.",
      });
    } else {
      checks.push({
        id: "clickjacking",
        label: "Clickjacking Protection",
        category: "Headers",
        status: "pass",
        detail: "Clickjacking defense configured.",
        value: xfo ?? "CSP frame-ancestors",
      });
    }

    // 4. X-Content-Type-Options & Referrer-Policy
    const xcto = headers.get("x-content-type-options");
    const referrer = headers.get("referrer-policy");
    if (xcto?.toLowerCase() !== "nosniff") {
      score -= 6;
      checks.push({
        id: "nosniff",
        label: "MIME Sniffing & Referrer Policy",
        category: "Headers",
        status: "warn",
        detail: "X-Content-Type-Options: nosniff header is missing.",
      });
    } else if (!referrer) {
      score -= 4;
      checks.push({
        id: "nosniff",
        label: "MIME Sniffing & Referrer Policy",
        category: "Headers",
        status: "warn",
        detail: "nosniff is set, but Referrer-Policy is missing.",
      });
    } else {
      checks.push({
        id: "nosniff",
        label: "MIME Sniffing & Referrer Policy",
        category: "Headers",
        status: "pass",
        detail: "nosniff and Referrer-Policy are properly configured.",
        value: referrer,
      });
    }

    // 5. Auth Cookie Flags
    const setCookies =
      typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
    if (setCookies.length === 0) {
      checks.push({
        id: "cookies",
        label: "Cookie Security Flags",
        category: "Cookies",
        status: "info",
        detail:
          "No Set-Cookie headers issued on the unauthenticated landing response. Sign-in cookie flags require authenticated Browserbase probing.",
      });
    } else {
      const weakCookies = setCookies.filter((cookie) => {
        const lower = cookie.toLowerCase();
        return (
          !lower.includes("httponly") ||
          !lower.includes("secure") ||
          !lower.includes("samesite=")
        );
      });
      if (weakCookies.length > 0) {
        score -= 14;
        checks.push({
          id: "cookies",
          label: "Cookie Security Flags",
          category: "Cookies",
          status: "fail",
          detail: `${weakCookies.length} of ${setCookies.length} Set-Cookie header(s) are missing HttpOnly, Secure, or SameSite attributes.`,
        });
      } else {
        checks.push({
          id: "cookies",
          label: "Cookie Security Flags",
          category: "Cookies",
          status: "pass",
          detail: `All ${setCookies.length} Set-Cookie header(s) include HttpOnly, Secure, and SameSite flags.`,
        });
      }
    }

    // 6. Exposed /.env check
    const envLooksReal =
      envProbe !== null &&
      envProbe.status === 200 &&
      !envProbe.contentType.includes("text/html") &&
      /^[A-Z0-9_]{2,}\s*=/m.test(envProbe.snippet);

    if (envLooksReal) {
      score -= 35;
      checks.push({
        id: "env-exposure",
        label: "Exposed /.env File Check",
        category: "Exposure",
        status: "fail",
        detail:
          "CRITICAL: /.env returned HTTP 200 with environment key-value pairs. Rotate secrets and block dotfile access immediately.",
      });
    } else {
      checks.push({
        id: "env-exposure",
        label: "Exposed /.env File Check",
        category: "Exposure",
        status: "pass",
        detail: "/.env is not publicly exposed.",
      });
    }

    // 7. Exposed /.git/HEAD check
    const gitLooksReal =
      gitProbe !== null &&
      gitProbe.status === 200 &&
      !gitProbe.contentType.includes("text/html") &&
      gitProbe.snippet.trim().startsWith("ref: refs/");

    if (gitLooksReal) {
      score -= 30;
      checks.push({
        id: "git-exposure",
        label: "Exposed /.git Repository Check",
        category: "Exposure",
        status: "fail",
        detail:
          "CRITICAL: /.git/HEAD is publicly accessible, potentially allowing full source code reconstruction.",
      });
    } else {
      checks.push({
        id: "git-exposure",
        label: "Exposed /.git Repository Check",
        category: "Exposure",
        status: "pass",
        detail: "/.git metadata is not publicly accessible.",
      });
    }

    // 8. robots.txt surface check
    if (
      robotsProbe &&
      robotsProbe.status === 200 &&
      !robotsProbe.contentType.includes("text/html")
    ) {
      const sensitiveMatches = robotsProbe.snippet
        .split(/\r?\n/)
        .filter((line) =>
          /^disallow:\s*\/(admin|internal|debug|staging|private|graphql|api\/admin)/i.test(
            line.trim()
          )
        );
      if (sensitiveMatches.length > 0) {
        score -= 4;
        checks.push({
          id: "robots",
          label: "robots.txt Surface Discovery",
          category: "Exposure",
          status: "warn",
          detail: `robots.txt is present and lists ${sensitiveMatches.length} sensitive-looking disallowed route(s). Ensure server-side auth enforces access.`,
        });
      } else {
        checks.push({
          id: "robots",
          label: "robots.txt Surface Discovery",
          category: "Exposure",
          status: "pass",
          detail: "robots.txt is present with no obvious sensitive admin paths leaked.",
        });
      }
    } else {
      checks.push({
        id: "robots",
        label: "robots.txt Surface Discovery",
        category: "Exposure",
        status: "info",
        detail: "No robots.txt file found at the root.",
      });
    }

    // 9. Powered-by header fingerprint
    const poweredBy = headers.get("x-powered-by");
    if (poweredBy) {
      score -= 4;
      checks.push({
        id: "fingerprint",
        label: "Framework Header Disclosure",
        category: "Headers",
        status: "warn",
        detail: `X-Powered-By header exposes stack details (${poweredBy.slice(0, 40)}). Disable poweredByHeader in your framework config.`,
      });
    }

    const clampedScore = Math.max(0, Math.min(100, score));

    // Build 1 Actionable Preview Finding
    let previewFinding: PreviewFinding;
    if (envLooksReal) {
      previewFinding = {
        severity: "Critical",
        title: "Publicly Accessible /.env File Detected",
        summary:
          "Your server responded with HTTP 200 and environment variable assignments at /.env. Attackers routinely scrape /.env to steal database URLs, Stripe/Whop secrets, and API keys.",
        remediation:
          "Block all dotfiles at your reverse proxy or hosting config, remove /.env from public webroots, and rotate every credential stored in that file.",
        guideSlug: "api-key-client-bundle-leak",
      };
    } else if (gitLooksReal) {
      previewFinding = {
        severity: "Critical",
        title: "Publicly Exposed /.git Directory Detected",
        summary:
          "/.git/HEAD is readable over HTTP, which allows automated tools to reconstruct your repository source code and commit history.",
        remediation:
          "Deny all requests to /.git/* in your web server or CDN configuration and redeploy without shipping the .git folder.",
        guideSlug: "api-key-client-bundle-leak",
      };
    } else if (!isHttps) {
      previewFinding = {
        severity: "High",
        title: "Application Served Over Unencrypted HTTP",
        summary:
          "The target URL did not redirect to HTTPS. Session cookies, OAuth callbacks, and credentials transmitted over HTTP can be intercepted or tampered with in transit.",
        remediation:
          "Enforce a permanent 301 HTTP-to-HTTPS redirect at your edge/CDN and enable Strict-Transport-Security (max-age=63072000; includeSubDomains; preload).",
        guideSlug: "session-fixation-cookie-flags",
      };
    } else if (checks.find((c) => c.id === "cookies" && c.status === "fail")) {
      previewFinding = {
        severity: "High",
        title: "Hardening Missing on Set-Cookie Response Headers",
        summary:
          "One or more cookies returned by your app omit HttpOnly, Secure, or SameSite attributes, increasing exposure to XSS session theft and CSRF attacks.",
        remediation:
          "Set { httpOnly: true, secure: true, sameSite: 'lax', path: '/' } on all session cookies and consider the __Host- cookie prefix.",
        guideSlug: "session-fixation-cookie-flags",
      };
    } else if (!csp) {
      previewFinding = {
        severity: "Medium",
        title: "Missing Content-Security-Policy (CSP) Header",
        summary:
          "Without a Content-Security-Policy header, any reflected or stored XSS or compromised third-party script can execute arbitrary JavaScript and exfiltrate authenticated user data.",
        remediation:
          "Add a strict Content-Security-Policy header in next.config.ts or middleware (starting with default-src 'self'; frame-ancestors 'none'; object-src 'none').",
        guideSlug: "session-fixation-cookie-flags",
      };
    } else {
      previewFinding = {
        severity: "Info",
        title: "Surface Headers Look Solid — Business Logic Remains Untested",
        summary:
          "External header checks cannot detect IDOR in Server Actions, Supabase RLS bypasses, broken Clerk middleware matchers, or multi-tenant data leaks. Those require white-box repo context plus live authenticated browser verification.",
        remediation:
          "Connect your GitHub repository in the MIR-N Console to model your routes & DB schema and run zero-false-positive Playwright exploit verification.",
        guideSlug: "nextjs-server-actions-idor",
      };
    }

    const payload: PublicScanResponse = {
      scannedUrl: targetUrl.toString(),
      finalUrl: finalUrl.toString(),
      statusCode: response.status,
      durationMs: Date.now() - startedAt,
      score: clampedScore,
      grade: computeGrade(clampedScore),
      checks,
      previewFinding,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("public-scan error:", err);
    return NextResponse.json(
      { error: "Unexpected error while running surface scan." },
      { status: 500 }
    );
  }
}
