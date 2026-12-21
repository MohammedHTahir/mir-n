import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { MarketingHeader } from "@/components/custom/MarketingHeader";
import { MarketingFooter } from "@/components/custom/MarketingFooter";
import {
  getVulnerabilityGuide,
  SITE_URL,
  VULNERABILITY_GUIDES,
} from "@/lib/seo-data";

export function generateStaticParams() {
  return VULNERABILITY_GUIDES.map((guide) => ({
    slug: guide.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getVulnerabilityGuide(slug);
  if (!guide) {
    return { title: "Vulnerability Guide Not Found | MIR-N" };
  }

  return {
    title: `${guide.title} | MIR-N`,
    description: guide.metaDescription,
    alternates: {
      canonical: `${SITE_URL}/vulnerabilities/${guide.slug}`,
    },
    openGraph: {
      title: `${guide.title} | MIR-N`,
      description: guide.metaDescription,
      url: `${SITE_URL}/vulnerabilities/${guide.slug}`,
      type: "article",
    },
  };
}

export default async function VulnerabilityGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getVulnerabilityGuide(slug);
  if (!guide) notFound();

  const related = VULNERABILITY_GUIDES.filter(
    (g) => g.slug !== guide.slug
  ).slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: guide.title,
        description: guide.metaDescription,
        url: `${SITE_URL}/vulnerabilities/${guide.slug}`,
        author: {
          "@type": "Organization",
          name: "MIR-N",
          url: SITE_URL,
        },
        publisher: {
          "@type": "Organization",
          name: "MIR-N",
          url: SITE_URL,
        },
        keywords: guide.stackTags.join(", "),
      },
      {
        "@type": "FAQPage",
        mainEntity: guide.faqs.map((faq) => ({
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
    <div className="mirn-canvas min-h-screen overflow-x-clip text-[#121324]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHeader activePath="/vulnerabilities" />

      <main className="mx-auto max-w-4xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        <Link
          href="/vulnerabilities"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5b35d5] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All Vulnerability Guides
        </Link>

        {/* Hero Card */}
        <article className="mt-5 space-y-8">
          <header className="mirn-glass-card rounded-3xl p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  guide.severity === "Critical"
                    ? "bg-rose-100/90 text-rose-700"
                    : "bg-orange-100/90 text-orange-700"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {guide.severity} Severity
              </span>
              <span className="rounded-full bg-[#efeaff] px-3 py-1 text-xs font-semibold text-[#5b35d5]">
                {guide.category}
              </span>
              <span className="rounded-full bg-white/85 px-3 py-1 font-mono text-xs text-[#575b75]">
                {guide.cwe}
              </span>
              <span className="rounded-full bg-white/85 px-3 py-1 text-xs text-[#575b75]">
                {guide.owasp}
              </span>
            </div>

            <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-[#111322] sm:text-4xl sm:leading-[1.15]">
              {guide.title}
            </h1>

            <p className="mt-4 text-base leading-relaxed text-[#4b4f68]">
              {guide.summary}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {guide.stackTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-xl border border-[#e5dff7] bg-white/80 px-3 py-1 text-xs font-semibold text-[#3f4259]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </header>

          {/* Why Static Scanners Miss It */}
          <section className="mirn-kpi-medium rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-2.5 text-sm font-bold text-[#14162b]">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Why Static Scanners (SAST) Miss This
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#42455d]">
              {guide.whyScannersMissIt}
            </p>
          </section>

          {/* Exploit Mechanics */}
          <section className="mirn-glass-card rounded-3xl p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-[#14162b]">
              How the Exploit Works
            </h2>
            <ol className="mt-4 space-y-3">
              {guide.exploitMechanics.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-2xl bg-white/75 p-4 text-sm leading-relaxed text-[#3a3d56]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#efeaff] font-mono text-xs font-bold text-[#5b35d5]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Vulnerable vs Fixed Code */}
          <section className="space-y-5">
            <div className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-[#6d4aff]" />
              <h2 className="text-xl font-extrabold text-[#14162b]">
                Vulnerable Pattern vs. Production Fix
              </h2>
            </div>

            <div className="mirn-glass-card overflow-hidden rounded-3xl border border-rose-200/70">
              <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/70 px-5 py-3">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-rose-700">
                  <XCircle className="h-4 w-4" />
                  Vulnerable ({guide.vulnerableCode.filename})
                </span>
                <span className="font-mono text-[11px] uppercase text-rose-600/80">
                  {guide.vulnerableCode.language}
                </span>
              </div>
              <pre className="overflow-x-auto bg-[#17182b] p-5 font-mono text-xs leading-relaxed text-rose-100">
                <code>{guide.vulnerableCode.code}</code>
              </pre>
            </div>

            <div className="mirn-glass-card overflow-hidden rounded-3xl border border-emerald-200/70">
              <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-5 py-3">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Secure Fix ({guide.fixedCode.filename})
                </span>
                <span className="font-mono text-[11px] uppercase text-emerald-600/80">
                  {guide.fixedCode.language}
                </span>
              </div>
              <pre className="overflow-x-auto bg-[#141726] p-5 font-mono text-xs leading-relaxed text-emerald-100">
                <code>{guide.fixedCode.code}</code>
              </pre>
            </div>
          </section>

          {/* How MIR-N Verifies */}
          <section className="mirn-kpi-safe rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-2.5 text-base font-extrabold text-[#14162b]">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              How MIR-N Verifies This With Zero False Positives
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#3a3d56]">
              {guide.howMirnVerifies}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/scan"
                className="mirn-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-semibold sm:text-sm"
              >
                <Radar className="h-4 w-4" />
                Run Free Surface Scan
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/workspace"
                className="mirn-fade-pill inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-semibold text-[#33364f] hover:text-[#6d4aff] sm:text-sm"
              >
                <Play className="h-4 w-4" />
                Prove Exploitability in Workspace
              </Link>
            </div>
          </section>

          {/* FAQs */}
          <section className="mirn-glass-card rounded-3xl p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-[#14162b]">
              Frequently Asked Questions
            </h2>
            <div className="mt-5 space-y-4">
              {guide.faqs.map((faq) => (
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

          {/* Related Guides */}
          <section>
            <h2 className="text-lg font-extrabold text-[#14162b]">
              Related Vulnerability Guides
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item.slug}
                  href={`/vulnerabilities/${item.slug}`}
                  className="mirn-glass-card group rounded-2xl p-5 transition-transform hover:-translate-y-0.5"
                >
                  <span className="font-mono text-[11px] font-semibold text-[#6d4aff]">
                    {item.cwe}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold text-[#14162b] group-hover:text-[#6d4aff]">
                    {item.shortTitle}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#5c607a]">
                    {item.summary}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </main>

      <MarketingFooter />
    </div>
  );
}
