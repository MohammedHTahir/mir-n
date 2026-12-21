import Link from "next/link";
import { COMPETITOR_COMPARISONS } from "@/lib/seo-data";

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/70 bg-white/55 py-12 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2">
              <img src="/logo.svg" alt="MIR-N" className="h-8 w-auto" />
            </Link>
            <p className="text-xs leading-relaxed text-[#686b82]">
              Map · Interrogate · Reproduce · Neutralize. Autonomous AppSec &amp;
              business-logic verification with zero false positives.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#14162b]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#5c607a]">
              <li>
                <Link href="/scan" className="hover:text-[#6d4aff]">
                  Free Surface Scan
                </Link>
              </li>
              <li>
                <Link href="/workspace" className="hover:text-[#6d4aff]">
                  MIR-N Console
                </Link>
              </li>
              <li>
                <Link href="/vulnerabilities" className="hover:text-[#6d4aff]">
                  Vulnerability Guides
                </Link>
              </li>
              <li>
                <Link href="/#capabilities" className="hover:text-[#6d4aff]">
                  Capabilities
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#14162b]">
              Comparisons
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#5c607a]">
              {COMPETITOR_COMPARISONS.map((c) => (
                <li key={c.slug}>
                  <Link href={`/vs/${c.slug}`} className="hover:text-[#6d4aff]">
                    MIR-N vs {c.competitorName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#14162b]">
              Legal &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#5c607a]">
              <li>
                <Link href="/privacy" className="hover:text-[#6d4aff]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#6d4aff]">
                  Terms of Service
                </Link>
              </li>
              <li>
                <a href="/llms.txt" className="hover:text-[#6d4aff]">
                  llms.txt
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#e9e4f7] pt-6 text-xs text-[#686b82]">
          <span>
            © {new Date().getFullYear()} MIR-N (mir-n.com) — Autonomous AppSec &amp; Business-Logic Verification.
          </span>
          <span>Starter $29/mo · Pro $99/mo · Team $299/mo</span>
        </div>
      </div>
    </footer>
  );
}
