import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Check,
  Play,
  Radar,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MarketingHeader } from "@/components/custom/MarketingHeader";
import { MarketingFooter } from "@/components/custom/MarketingFooter";
import {
  COMPETITOR_COMPARISONS,
  getCompetitorComparison,
  SITE_URL,
} from "@/lib/seo-data";

export function generateStaticParams() {
  return COMPETITOR_COMPARISONS.map((c) => ({
    competitor: c.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ competitor: string }>;
}): Promise<Metadata> {
  const { competitor } = await params;
  const data = getCompetitorComparison(competitor);
  if (!data) {
    return { title: "Comparison Not Found | MIR-N" };
  }

  return {
    title: data.metaTitle,
    description: data.metaDescription,
    alternates: {
      canonical: `${SITE_URL}/vs/${data.slug}`,
    },
    openGraph: {
      title: data.metaTitle,
      description: data.metaDescription,
      url: `${SITE_URL}/vs/${data.slug}`,
      type: "website",
    },
  };
}

export default async function CompetitorComparisonPage({
  params,
}: {
  params: Promise<{ competitor: string }>;
}) {
  const { competitor } = await params;
  const data = getCompetitorComparison(competitor);
  if (!data) notFound();

  const otherComparisons = COMPETITOR_COMPARISONS.filter(
    (c) => c.slug !== data.slug
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: data.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="mirn-canvas min-h-screen overflow-x-clip text-[#121324]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHeader activePath="/vs" />

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#5b35d5] shadow-2xs backdrop-blur">
            <Scale className="h-3.5 w-3.5 text-[#6d4aff]" />
            Honest AppSec Comparison · {data.category}
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#111322] sm:text-5xl sm:leading-[1.1]">
            MIR-N vs{" "}
            <span className="bg-gradient-to-r from-[#6d4aff] to-[#8b5cf6] bg-clip-text text-transparent">
              {data.competitorName}
            </span>
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#5c607a]">
            {data.tagline}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/scan"
              className="mirn-btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold"
            >
              <Radar className="h-4 w-4" />
              Try Free /scan First
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/workspace"
              className="mirn-fade-pill inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold text-[#33364f] hover:text-[#6d4aff]"
            >
              <Play className="h-4 w-4" />
              Open MIR-N Console
            </Link>
          </div>
        </section>

        {/* Verdict */}
        <section className="mt-12 mirn-glass-card rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6d4aff]">
            <Sparkles className="h-4 w-4" />
            TL;DR Verdict
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#2c2f47] sm:text-base">
            {data.verdict}
          </p>
        </section>

        {/* Comparison Table */}
        <section className="mt-10 mirn-glass-card overflow-hidden rounded-3xl">
          <div className="border-b border-[#ebe6fa] bg-white/75 px-6 py-4">
            <h2 className="text-lg font-extrabold text-[#14162b]">
              Side-by-Side Comparison
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#ebe6fa] bg-[#f8f6fe] text-xs font-bold uppercase tracking-wider text-[#575b75]">
                  <th className="px-6 py-3.5">Capability</th>
                  <th className="px-6 py-3.5 text-[#5b35d5]">MIR-N</th>
                  <th className="px-6 py-3.5">{data.competitorName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efeaf9]">
                {data.comparisonRows.map((row) => (
                  <tr key={row.capability} className="bg-white/60">
                    <td className="px-6 py-4 font-semibold text-[#14162b]">
                      {row.capability}
                    </td>
                    <td className="px-6 py-4 font-medium text-[#2c225a]">
                      {row.mirn}
                    </td>
                    <td className="px-6 py-4 text-[#5c607a]">
                      {row.competitor}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Honest Strengths Split */}
        <section className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="mirn-kpi-safe rounded-3xl p-6 sm:p-7">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#14162b]">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Where MIR-N Wins
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#3a3d56]">
              {data.whereMirnWins.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-2xl bg-white/80 p-3.5 text-xs text-[#4b4f68]">
              <strong className="text-[#14162b]">Best for:</strong> {data.bestForMirn}
            </div>
          </div>

          <div className="mirn-glass-card rounded-3xl p-6 sm:p-7">
            <h2 className="text-base font-extrabold text-[#14162b]">
              Where {data.competitorName} Excels
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#4b4f68]">
              {data.competitorStrengths.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#6d4aff]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-2xl bg-[#f7f5fc] p-3.5 text-xs text-[#4b4f68]">
              <strong className="text-[#14162b]">Best for:</strong>{" "}
              {data.bestForCompetitor}
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="mt-10 mirn-glass-card rounded-3xl p-6 sm:p-8">
          <h2 className="text-lg font-extrabold text-[#14162b]">
            Common Questions: MIR-N vs {data.competitorName}
          </h2>
          <div className="mt-4 space-y-3.5">
            {data.faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl border border-[#ece7fa] bg-white/75 p-4"
              >
                <h3 className="text-sm font-bold text-[#14162b]">
                  {faq.question}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5c607a]">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Other Comparisons */}
        <section className="mt-12">
          <h2 className="text-base font-extrabold text-[#14162b]">
            Compare MIR-N with other tools
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {otherComparisons.map((c) => (
              <Link
                key={c.slug}
                href={`/vs/${c.slug}`}
                className="mirn-fade-pill rounded-2xl px-4 py-2.5 text-xs font-semibold text-[#33364f] transition-colors hover:text-[#6d4aff]"
              >
                MIR-N vs {c.competitorName}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
