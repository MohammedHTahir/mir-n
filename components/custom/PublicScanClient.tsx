"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Info,
  Loader2,
  Lock,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  CheckStatus,
  PublicScanResponse,
} from "@/app/api/public-scan/route";

function StatusBadge({ status }: { status: CheckStatus }) {
  if (status === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
        <CheckCircle2 className="h-3 w-3" /> Pass
      </span>
    );
  }
  if (status === "fail") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100/90 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
        <XCircle className="h-3 w-3" /> Issue
      </span>
    );
  }
  if (status === "warn") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
        <AlertTriangle className="h-3 w-3" /> Warn
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#efeaff] px-2.5 py-0.5 text-[11px] font-bold text-[#5b35d5]">
      <Info className="h-3 w-3" /> Info
    </span>
  );
}

export function PublicScanClient() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicScanResponse | null>(null);

  async function handleScan(e: FormEvent) {
    e.preventDefault();
    if (!urlInput.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/public-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Unable to scan that URL. Please try again.");
        setResult(null);
      } else {
        setResult(data as PublicScanResponse);
      }
    } catch {
      setError("Network error while contacting the MIR-N surface scanner.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const gradeStyle = (grade: PublicScanResponse["grade"]) => {
    if (grade === "A") return "mirn-kpi-safe text-emerald-700";
    if (grade === "B") return "mirn-kpi-safe text-emerald-700";
    if (grade === "C") return "mirn-kpi-medium text-amber-700";
    if (grade === "D") return "mirn-kpi-high text-orange-700";
    return "mirn-kpi-critical text-rose-700";
  };

  return (
    <div className="space-y-8">
      {/* Scanner Input Card */}
      <div className="mirn-glass-card rounded-[28px] p-5 sm:p-8">
        <form onSubmit={handleScan} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c7f99]" />
              <input
                type="text"
                inputMode="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://staging.yourapp.com"
                aria-label="Public staging or production URL"
                className="h-13 w-full rounded-2xl border border-[#dfd8f7] bg-white/90 pl-11 pr-4 text-sm text-[#14162b] placeholder:text-[#8c90a8] focus:border-[#6d4aff] focus:outline-none focus:ring-4 focus:ring-[#6d4aff]/15"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !urlInput.trim()}
              className="mirn-btn-primary inline-flex h-13 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scanning Surface...
                </>
              ) : (
                <>
                  <Radar className="h-4 w-4" />
                  Run Instant Check
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#686b82]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#6d4aff]" />
              Non-destructive passive check · SSRF-protected · No account required
            </span>
            <button
              type="button"
              onClick={() => setUrlInput("https://mir-n.com")}
              className="font-semibold text-[#5b35d5] hover:underline"
            >
              Try example: mir-n.com
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-700"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-6">
          {/* Score & Summary Row */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className={`rounded-3xl p-6 ${gradeStyle(result.grade)}`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5c607a]">
                Surface Posture Grade
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-5xl font-extrabold leading-none">
                  {result.grade}
                </span>
                <span className="font-mono text-sm font-bold text-[#3f4259]">
                  {result.score} / 100
                </span>
              </div>
              <p className="mt-2 truncate font-mono text-[11px] text-[#5c607a]">
                {result.finalUrl}
              </p>
            </div>

            <div className="mirn-glass-card flex flex-col justify-between rounded-3xl p-6 md:col-span-2">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#efeaff] px-3 py-1 text-xs font-bold text-[#5b35d5]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Actionable Preview Finding · {result.previewFinding.severity}
                  </span>
                  <span className="font-mono text-xs text-[#686b82]">
                    HTTP {result.statusCode} · {result.durationMs}ms
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-extrabold text-[#14162b]">
                  {result.previewFinding.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4b4f68]">
                  {result.previewFinding.summary}
                </p>
                <div className="mt-3 rounded-2xl border border-[#e8e2fa] bg-white/80 p-3.5 text-xs leading-relaxed text-[#2c2f47]">
                  <strong className="text-[#14162b]">Recommended fix: </strong>
                  {result.previewFinding.remediation}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link
                  href="/workspace"
                  className="mirn-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  <Play className="h-3.5 w-3.5 fill-white/25" />
                  Run Full Playwright Exploit Verification
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                {result.previewFinding.guideSlug && (
                  <Link
                    href={`/vulnerabilities/${result.previewFinding.guideSlug}`}
                    className="text-xs font-semibold text-[#5b35d5] hover:underline"
                  >
                    Read deep-dive guide →
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Individual Check Breakdown */}
          <div className="mirn-glass-card rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece7fa] pb-4">
              <div>
                <h3 className="text-base font-extrabold text-[#14162b]">
                  Surface &amp; Security Header Breakdown
                </h3>
                <p className="text-xs text-[#686b82]">
                  Live non-destructive checks performed against {result.finalUrl}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#5b35d5]">
                {result.checks.filter((c) => c.status === "pass").length} /{" "}
                {result.checks.length} passed
              </span>
            </div>

            <div className="mt-4 divide-y divide-[#efeaf9]">
              {result.checks.map((check) => (
                <div
                  key={check.id}
                  className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#14162b]">
                        {check.label}
                      </span>
                      <span className="rounded-md bg-[#f4f1fc] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#686b82]">
                        {check.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c607a]">
                      {check.detail}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={check.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Upgrade / Full Verification CTA */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#6d4aff] via-[#7c5cff] to-[#5633e6] p-7 text-white shadow-[0_24px_60px_-20px_rgba(109,74,255,0.5)] sm:p-10">
        <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-white/15 blur-3xl" />
        <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" />
              Go beyond HTTP headers
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
              Verify real IDOR, RLS &amp; auth bypasses with Playwright
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/85">
              Connect your GitHub repository in the MIR-N Console to map routes, middleware,
              and DB schemas—then prove real exploits live in isolated Browserbase sessions
              with zero false positives.
            </p>
          </div>
          <Link
            href="/workspace"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-[#5b35d5] shadow-lg transition-transform hover:-translate-y-0.5"
          >
            Open MIR-N Console <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
