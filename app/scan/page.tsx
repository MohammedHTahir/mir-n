import type { Metadata } from "next";
import Link from "next/link";
import { Radar, ShieldCheck } from "lucide-react";
import { MarketingHeader } from "@/components/custom/MarketingHeader";
import { MarketingFooter } from "@/components/custom/MarketingFooter";
import { PublicScanClient } from "@/components/custom/PublicScanClient";
import { SITE_URL, VULNERABILITY_GUIDES } from "@/lib/seo-data";

export const metadata: Metadata = {
  title: "Free Instant Web Security & Header Scan | MIR-N",
  description:
    "Run a free, instant, non-destructive security surface check on your staging or production URL: HTTPS/HSTS, CSP, clickjacking, auth cookie flags, and exposed /.env or /.git paths.",
  alternates: {
    canonical: `${SITE_URL}/scan`,
  },
};

export default function FreeScanPage() {
  const featuredGuides = VULNERABILITY_GUIDES.slice(0, 4);

  return (
    <div className="mirn-canvas min-h-screen overflow-x-clip text-[#121324]">
      <MarketingHeader activePath="/scan" />

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#5b35d5] shadow-2xs backdrop-blur">
            <Radar className="h-3.5 w-3.5 text-[#6d4aff]" />
            Free Instant Surface &amp; Security Header Check
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#111322] sm:text-5xl sm:leading-[1.1]">
            Inspect your app&apos;s security surface{" "}
            <span className="bg-gradient-to-r from-[#6d4aff] to-[#8b5cf6] bg-clip-text text-transparent">
              in seconds.
            </span>
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#5c607a]">
            Paste any public staging or production URL to check HTTPS/HSTS, CSP,
            clickjacking headers, auth cookie flags, and exposed dotfiles—plus an
            actionable preview finding.
          </p>
        </section>

        <section className="mt-10">
          <PublicScanClient />
        </section>

        {/* What this free check covers vs full MIR-N Console */}
        <section className="mt-16">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#14162b]">
              <ShieldCheck className="h-5 w-5 text-[#6d4aff]" />
              Popular Business-Logic Vulnerability Guides
            </h2>
            <Link
              href="/vulnerabilities"
              className="text-xs font-semibold text-[#5b35d5] hover:underline"
            >
              View all {VULNERABILITY_GUIDES.length} guides →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {featuredGuides.map((g) => (
              <Link
                key={g.slug}
                href={`/vulnerabilities/${g.slug}`}
                className="mirn-glass-card group rounded-2xl p-5 transition-transform hover:-translate-y-0.5"
              >
                <span className="font-mono text-[11px] font-semibold text-[#6d4aff]">
                  {g.cwe} · {g.severity}
                </span>
                <h3 className="mt-1.5 text-sm font-bold text-[#14162b] group-hover:text-[#6d4aff]">
                  {g.shortTitle}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5c607a]">
                  {g.summary}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
