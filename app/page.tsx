"use client";

import Link from "next/link";
import { useState } from "react";
import { MarketingFooter } from "@/components/custom/MarketingFooter";
import { LANDING_FAQS, SITE_URL } from "@/lib/seo-data";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  FileCode2,
  FileText,
  Fingerprint,
  GitBranch,
  GlobeLock,
  Home,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  Maximize2,
  Play,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";

const HERO_FINDINGS = [
  {
    id: "idor",
    title: "IDOR – Access to other users' data",
    subtitle: "/api/user-repo?userId=123 · Confirmed exploit",
    severity: "critical" as const,
    url: "https://staging.yourapp.com/api/user-repo?userId=123",
    payload: `{
  "id": "123",
  "name": "Other User",
  "email": "other@acme.app"
}`,
  },
  {
    id: "middleware",
    title: "Broken auth middleware",
    subtitle: "Protected routes accessible without a valid session",
    severity: "high" as const,
    url: "https://staging.yourapp.com/api/security-checks?repoId=9",
    payload: `{
  "status": 200,
  "authenticated": false,
  "exposedItems": 12
}`,
  },
  {
    id: "role",
    title: "Role escalation",
    subtitle: "User can gain admin access via API request",
    severity: "high" as const,
    url: "https://staging.yourapp.com/api/team/role",
    payload: `{
  "updated": true,
  "role": "admin",
  "ownerCheck": "missing"
}`,
  },
];

const CAPABILITIES = [
  {
    icon: FileCode2,
    tint: "bg-[#efeaff] text-[#6d4aff]",
    title: "White-Box Threat Modeling",
    body: "Reads middleware, API routes, webhooks, and DB schemas straight from GitHub to hypothesize real business-logic flaws.",
  },
  {
    icon: ShieldCheck,
    tint: "bg-emerald-100/80 text-emerald-600",
    title: "Zero False Positives",
    body: "Every hypothesis is confirmed live inside a real Playwright cloud browser—no noisy 500-line static linter dumps.",
  },
  {
    icon: Lock,
    tint: "bg-indigo-100/80 text-indigo-600",
    title: "Zero-Eval Declarative Runner",
    body: "Probes execute through a hardened declarative interpreter with strict same-origin pinning and automatic secret redaction.",
  },
  {
    icon: GlobeLock,
    tint: "bg-amber-100/80 text-amber-600",
    title: "Mandatory Domain Ownership",
    body: "Live probing is unlocked only after verifying /.well-known/mirn-verify.txt or a DNS TXT record on your target host.",
  },
  {
    icon: Video,
    tint: "bg-rose-100/80 text-rose-600",
    title: "Browserbase Session Replays",
    body: "Every confirmed exploit ships with sanitized HTTP proof, cookie & DOM leak checks, and a full session video replay.",
  },
  {
    icon: Code2,
    tint: "bg-violet-100/80 text-violet-600",
    title: "Copy-Paste Code Patches",
    body: "Maps verified vulnerabilities back to the exact TypeScript/Next.js file in your repo with ready-to-merge fixes.",
  },
];

export default function MirNLandingPage() {
  const [selectedId, setSelectedId] = useState(HERO_FINDINGS[0].id);
  const activeFinding =
    HERO_FINDINGS.find((f) => f.id === selectedId) || HERO_FINDINGS[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "MIR-N",
        applicationCategory: "SecurityApplication",
        operatingSystem: "Web",
        url: SITE_URL,
        description:
          "Autonomous AppSec & Business-Logic Verification SaaS combining white-box GitHub threat modeling with real Browserbase Playwright exploit verification and zero false positives.",
        offers: [
          {
            "@type": "Offer",
            name: "Starter",
            price: "29",
            priceCurrency: "USD",
            url: `${SITE_URL}/workspace`,
          },
          {
            "@type": "Offer",
            name: "Pro",
            price: "99",
            priceCurrency: "USD",
            url: `${SITE_URL}/workspace`,
          },
          {
            "@type": "Offer",
            name: "Team",
            price: "299",
            priceCurrency: "USD",
            url: `${SITE_URL}/workspace`,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: LANDING_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <div className="mirn-canvas min-h-screen overflow-x-clip text-[#121324] selection:bg-[#6d4aff]/20 selection:text-[#4c2ec7]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Floating Frosted Navigation */}
      <header className="sticky top-0 z-50 border-b border-white/70 bg-white/65 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <Link href="/" className="flex shrink-0 items-center">
            <img src="/logo.svg" alt="MIR-N" className="h-9 w-auto" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#575b75] md:flex">
            <Link href="/scan" className="transition-colors hover:text-[#6d4aff]">
              Free Scan
            </Link>
            <Link
              href="/vulnerabilities"
              className="transition-colors hover:text-[#6d4aff]"
            >
              Vulnerabilities
            </Link>
            <Link
              href="/vs/snyk"
              className="transition-colors hover:text-[#6d4aff]"
            >
              Comparisons
            </Link>
            <a href="#capabilities" className="transition-colors hover:text-[#6d4aff]">
              Capabilities
            </a>
            <a href="#pipeline" className="transition-colors hover:text-[#6d4aff]">
              How it works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-[#4c4f69] transition-colors hover:bg-white/70 hover:text-[#121324]"
            >
              Sign in
            </Link>
            <Link
              href="/workspace"
              className="mirn-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Launch Console <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Copy */}
        <section className="mx-auto max-w-6xl px-6 pb-12 pt-16 text-center md:pt-24">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#5b35d5] shadow-[0_6px_20px_-8px_rgba(109,74,255,0.28)] backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-[#6d4aff]" />
            MIR-N · Map · Interrogate · Reproduce · Neutralize
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight text-[#111322] sm:text-6xl sm:leading-[1.08]">
            Verify{" "}
            <span className="inline-block bg-gradient-to-r from-[#6d4aff] via-[#7c5cff] to-[#936dff] bg-clip-text pr-2 italic text-transparent">
              real
            </span>{" "}
            security risks in your app.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#5c607a] sm:text-lg">
            AI + real attack testing to find and confirm business-logic and auth
            vulnerabilities — with{" "}
            <strong className="font-semibold text-[#1e2036]">zero false positives.</strong>
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/workspace"
              className="mirn-btn-primary inline-flex items-center gap-2.5 rounded-2xl px-6 py-3.5 text-sm font-semibold"
            >
              <Play className="h-4 w-4 fill-white/25" />
              Run Security Scan Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#preview"
              className="mirn-fade-pill inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold text-[#33364f] transition-all hover:text-[#6d4aff]"
            >
              Explore Interactive Console
            </a>
          </div>
        </section>

        {/* Interactive Dashboard Showcase (Exact Reference Aesthetic) */}
        <section id="preview" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="mirn-glass-card overflow-hidden rounded-[28px] p-2 sm:p-3">
            <div className="mirn-canvas flex flex-col overflow-hidden rounded-[22px] border border-white/80 md:flex-row">
              {/* Mini Frosted Sidebar */}
              <div className="hidden w-52 shrink-0 flex-col justify-between border-r border-white/70 bg-white/65 p-4 backdrop-blur-xl lg:flex">
                <div>
                  <div className="mb-7 px-1">
                    <img src="/logo.svg" alt="MIR-N" className="h-8 w-auto" />
                  </div>
                  <div className="space-y-1 text-xs font-medium">
                    {[
                      { label: "Overview", icon: Home, active: true },
                      { label: "Scans", icon: Play, active: false },
                      { label: "Projects", icon: Layers, active: false },
                      { label: "Reports", icon: FileText, active: false },
                      { label: "Integrations", icon: LayoutGrid, active: false },
                    ].map((n) => {
                      const Icon = n.icon;
                      return (
                        <div
                          key={n.label}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${
                            n.active ? "mirn-nav-active font-semibold" : "text-[#585c75]"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {n.label}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-white/90 bg-gradient-to-br from-[#f2edff]/90 to-white/70 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#18192c]">
                    <Sparkles className="h-3.5 w-3.5 text-[#6d4aff]" /> Upgrade
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#6d708a]">Unlock more scans</p>
                </div>
              </div>

              {/* Main Preview Interior */}
              <div className="flex-1 p-5 sm:p-7">
                {/* Action Row */}
                <div className="flex flex-col items-stretch gap-2.5 lg:flex-row lg:items-center">
                  <div className="mirn-fade-pill flex flex-1 items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img src="/github.png" alt="GitHub" className="h-5 w-5 shrink-0" />
                      <span className="truncate text-xs font-semibold text-[#15172b]">
                        Connect GitHub
                      </span>
                    </div>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100/80 text-emerald-600">
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </span>
                  </div>

                  <Plus className="hidden h-3.5 w-3.5 shrink-0 text-[#9c9eb6] lg:block" />

                  <div className="mirn-fade-pill flex flex-[1.2] items-center gap-2.5 rounded-2xl px-3.5 py-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f4f2fc] text-[#4c4f69]">
                      <Link2 className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 text-left">
                      <p className="text-xs font-semibold text-[#15172b]">
                        Add Staging URL
                      </p>
                      <p className="truncate text-[11px] text-[#7a7d96]">
                        e.g. https://staging.yourapp.com
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/workspace"
                    className="mirn-btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5 fill-white/25" /> Run Security Scan
                  </Link>
                </div>

                {/* 4 Pastel-Fading KPI Boxes */}
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="mirn-kpi-critical flex items-center gap-3 rounded-2xl px-4 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-100/80 text-rose-600">
                      <ShieldAlert className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xl font-bold leading-none text-[#15172b]">3</div>
                      <div className="mt-1 text-[11px] text-[#6d708a]">Critical</div>
                    </div>
                  </div>
                  <div className="mirn-kpi-high flex items-center gap-3 rounded-2xl px-4 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100/80 text-orange-600">
                      <Shield className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xl font-bold leading-none text-[#15172b]">5</div>
                      <div className="mt-1 text-[11px] text-[#6d708a]">High</div>
                    </div>
                  </div>
                  <div className="mirn-kpi-medium flex items-center gap-3 rounded-2xl px-4 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100/80 text-amber-600">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xl font-bold leading-none text-[#15172b]">4</div>
                      <div className="mt-1 text-[11px] text-[#6d708a]">Medium</div>
                    </div>
                  </div>
                  <div className="mirn-kpi-safe flex items-center gap-3 rounded-2xl px-4 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100/80 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xl font-bold leading-none text-[#15172b]">0</div>
                      <div className="mt-1 text-[11px] text-[#6d708a]">False Positives</div>
                    </div>
                  </div>
                </div>

                {/* Verified Findings + Exploit Proof Split */}
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="mirn-glass-card rounded-2xl p-4 text-left">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#efeaff] text-[#6d4aff]">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#14162b]">Verified Findings</p>
                        <p className="text-[11px] text-[#6d708a]">
                          Real, exploitable vulnerabilities (tested with Playwright).
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-2">
                      {HERO_FINDINGS.map((f) => {
                        const active = activeFinding.id === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setSelectedId(f.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left transition-all ${
                              f.severity === "critical"
                                ? "mirn-finding-critical"
                                : "mirn-finding-row"
                            } ${active ? "ring-2 ring-[#6d4aff]/30" : ""}`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 ${
                                  f.severity === "critical"
                                    ? "border-rose-500 bg-rose-50"
                                    : "border-orange-500 bg-orange-50"
                                }`}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#15172b]">
                                  {f.title}
                                </p>
                                <p className="truncate text-[11px] text-[#686b82]">
                                  {f.subtitle}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9b9db5]" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mirn-glass-card flex flex-col justify-between rounded-2xl p-4 text-left">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#efeaff] text-[#6d4aff]">
                          <Play className="h-3.5 w-3.5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#14162b]">
                            Exploit Proof (Real Test)
                          </p>
                          <p className="text-[11px] text-[#6d708a]">
                            Automated attack against your staging app.
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 overflow-hidden rounded-xl border border-[#ebe7f7] bg-[#faf9fe]">
                        <div className="flex items-center gap-2 border-b border-[#ebe7f7] bg-white/85 px-3 py-2">
                          <span className="h-2 w-2 rounded-full bg-rose-400" />
                          <span className="h-2 w-2 rounded-full bg-amber-400" />
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          <div className="ml-1 flex-1 truncate rounded-md bg-[#f5f3fb] px-2.5 py-0.5 font-mono text-[10px] text-[#454863]">
                            {activeFinding.url}
                          </div>
                        </div>
                        <pre className="p-3.5 font-mono text-[11px] leading-relaxed text-[#25273d]">
                          {activeFinding.payload}
                        </pre>
                        <div className="flex items-center gap-2.5 border-t border-[#ebe7f7] bg-white/80 px-3 py-2 text-[10px] text-[#686b82]">
                          <Play className="h-3 w-3 fill-[#1d1f36] text-[#1d1f36]" />
                          <span className="font-mono">0:00 / 0:14</span>
                          <div className="relative h-1 flex-1 rounded-full bg-[#e4def7]">
                            <div className="h-full w-1/3 rounded-full bg-[#6d4aff]" />
                            <span className="absolute left-1/3 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6d4aff]" />
                          </div>
                          <Maximize2 className="h-3 w-3" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Pipeline — M · I · R · N */}
        <section id="pipeline" className="mx-auto max-w-6xl px-6 pb-24">
          <div className="text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#6d4aff]">
              The MIR-N Engine
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[#111322] sm:text-4xl">
              Map, Interrogate, Reproduce —{" "}
              <span className="inline-block bg-gradient-to-r from-[#6d4aff] to-[#8b5cf6] bg-clip-text pr-1.5 italic text-transparent">
                Neutralize.
              </span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-[#5c607a] sm:text-base">
              Hold a live mirror up to your app: see what an attacker actually sees, and fix it before launch.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                letter: "M",
                step: "01",
                icon: GitBranch,
                title: "Map",
                desc: "Index your GitHub routes, middleware, auth guards, webhooks, and DB schema in seconds.",
                cls: "mirn-kpi-safe",
              },
              {
                letter: "I",
                step: "02",
                icon: Fingerprint,
                title: "Interrogate",
                desc: "Verify domain ownership and synthesize non-destructive probe plans for IDOR, auth, and logic flaws.",
                cls: "mirn-kpi-medium",
              },
              {
                letter: "R",
                step: "03",
                icon: Play,
                title: "Reproduce",
                desc: "Prove real exploits live inside isolated Browserbase cloud browsers with HTTP traces and video replay.",
                cls: "mirn-kpi-high",
              },
              {
                letter: "N",
                step: "04",
                icon: ShieldCheck,
                title: "Neutralize",
                desc: "Ship exact, copy-paste code patches mapped straight to the vulnerable files—zero false positives.",
                cls: "mirn-kpi-critical",
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.letter} className={`${s.cls} rounded-2xl p-6`}>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/85 px-2.5 py-1 font-mono text-xs font-extrabold text-[#5b35d5] shadow-2xs">
                      <span>{s.letter}</span>
                      <span className="text-[#9b9db5]">· {s.step}</span>
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/85 text-[#6d4aff]">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[#14162b]">{s.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5c607a]">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="mx-auto max-w-6xl px-6 pb-24">
          <div className="text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#6d4aff]">
              Built for Modern Engineering Teams
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[#111322] sm:text-4xl">
              Ship fast without shipping auth holes
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="mirn-glass-card rounded-3xl p-6 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div
                    className={`mb-4 flex h-11 w-11 items-center justify-center rounded-2xl ${cap.tint}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#14162b]">{cap.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5c607a]">
                    {cap.body}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mx-auto max-w-4xl px-6 pb-24">
          <div className="text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#6d4aff]">
              Frequently Asked Questions
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[#111322] sm:text-4xl">
              Built for zero-noise AppSec verification
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
            {LANDING_FAQS.map((faq) => (
              <div key={faq.question} className="mirn-glass-card rounded-3xl p-6">
                <h3 className="text-sm font-bold text-[#14162b]">
                  {faq.question}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#5c607a] sm:text-sm">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Luminous CTA */}
        <section className="mx-auto max-w-5xl px-6 pb-24">
          <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#6d4aff] via-[#7c5cff] to-[#5633e6] p-10 text-center text-white shadow-[0_28px_70px_-20px_rgba(109,74,255,0.55)] md:p-14">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-purple-300/20 blur-3xl" />
            <div className="relative z-10">
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                Verify your staging app before attackers do.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-white/80 sm:text-base">
                Connect your GitHub repository, verify your domain, and receive your first
                zero-false-positive exploit report with Browserbase replays and code patches.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3.5">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-[#5b35d5] shadow-lg transition-transform hover:-translate-y-0.5"
                >
                  Open MIR-N Console <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
                >
                  Create Free Account
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
