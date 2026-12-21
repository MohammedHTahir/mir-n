import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { MarketingHeader } from "@/components/custom/MarketingHeader";
import { MarketingFooter } from "@/components/custom/MarketingFooter";
import { SITE_URL, VULNERABILITY_GUIDES } from "@/lib/seo-data";

export const metadata: Metadata = {
  title: "Business-Logic & Auth Vulnerability Guides | MIR-N",
  description:
    "16 practical engineering guides covering Next.js Server Actions IDOR, Supabase RLS bypass, Clerk middleware flaws, webhook replay, race conditions, and multi-tenant leaks.",
  alternates: {
    canonical: `${SITE_URL}/vulnerabilities`,
  },
};

const CATEGORIES = [
  "Authorization & IDOR",
  "Authentication & Sessions",
  "Payments & Business Logic",
  "API & Cloud Security",
] as const;

export default function VulnerabilitiesIndexPage() {
  return (
    <div className="mirn-canvas min-h-screen overflow-x-clip text-[#121324]">
      <MarketingHeader activePath="/vulnerabilities" />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-14 sm:px-6 sm:pt-20">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#5b35d5] shadow-2xs backdrop-blur">
            <BookOpen className="h-3.5 w-3.5 text-[#6d4aff]" />
            MIR-N AppSec Knowledge Base · {VULNERABILITY_GUIDES.length} Guides
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#111322] sm:text-5xl sm:leading-[1.1]">
            Business-Logic &amp; Auth{" "}
            <span className="bg-gradient-to-r from-[#6d4aff] to-[#8b5cf6] bg-clip-text text-transparent">
              Vulnerability Guides
            </span>
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#5c607a]">
            Real exploit mechanics, why static SAST linters miss them, and copy-paste
            remediation patterns for modern Next.js, TypeScript, Supabase, and Clerk apps.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/scan"
              className="mirn-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold"
            >
              <Radar className="h-4 w-4" />
              Run Free Surface Scan
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/workspace"
              className="mirn-fade-pill inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-[#33364f] hover:text-[#6d4aff]"
            >
              <Play className="h-4 w-4" />
              Verify Live in Console
            </Link>
          </div>
        </section>

        <div className="mt-16 space-y-14">
          {CATEGORIES.map((category) => {
            const guides = VULNERABILITY_GUIDES.filter(
              (g) => g.category === category
            );
            return (
              <section key={category}>
                <div className="mb-5 flex items-center justify-between border-b border-[#e6e0f5] pb-3">
                  <h2 className="text-xl font-extrabold tracking-tight text-[#14162b]">
                    {category}
                  </h2>
                  <span className="rounded-full bg-[#efeaff] px-3 py-1 font-mono text-xs font-semibold text-[#5b35d5]">
                    {guides.length} guides
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {guides.map((guide) => (
                    <Link
                      key={guide.slug}
                      href={`/vulnerabilities/${guide.slug}`}
                      className="mirn-glass-card group flex flex-col justify-between rounded-3xl p-6 transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              guide.severity === "Critical"
                                ? "bg-rose-100/90 text-rose-700"
                                : "bg-orange-100/90 text-orange-700"
                            }`}
                          >
                            <ShieldAlert className="h-3 w-3" />
                            {guide.severity}
                          </span>
                          <span className="rounded-full bg-[#f3f0fc] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#575b75]">
                            {guide.cwe}
                          </span>
                          {guide.stackTags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#686b82]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <h3 className="mt-3.5 text-lg font-bold text-[#14162b] transition-colors group-hover:text-[#6d4aff]">
                          {guide.shortTitle}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#5c607a]">
                          {guide.summary}
                        </p>
                      </div>

                      <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6d4aff]">
                        Read exploit mechanics &amp; fix{" "}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <section className="mt-20">
          <div className="mirn-glass-card rounded-[28px] p-8 text-center sm:p-12">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#efeaff] text-[#6d4aff]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#111322] sm:text-3xl">
              Test your app for these flaws automatically
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#5c607a]">
              Start with an instant free surface check on /scan, or connect your GitHub
              repository in MIR-N Console for full Browserbase exploit-proof verification.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/scan"
                className="mirn-btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold"
              >
                Try Free /scan <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/workspace"
                className="mirn-fade-pill inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold text-[#33364f] hover:text-[#6d4aff]"
              >
                Open MIR-N Console
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
