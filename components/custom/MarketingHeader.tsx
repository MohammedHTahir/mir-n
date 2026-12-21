import Link from "next/link";
import { ArrowRight, Radar } from "lucide-react";

type MarketingHeaderProps = {
  activePath?: "/scan" | "/vulnerabilities" | "/vs";
};

export function MarketingHeader({ activePath }: MarketingHeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-white/70 bg-white/65 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center">
          <img src="/logo.svg" alt="MIR-N" className="h-9 w-auto" />
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-[#575b75] md:flex">
          <Link
            href="/scan"
            className={`inline-flex items-center gap-1.5 transition-colors hover:text-[#6d4aff] ${
              activePath === "/scan" ? "font-semibold text-[#6d4aff]" : ""
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            Free Scan
          </Link>
          <Link
            href="/vulnerabilities"
            className={`transition-colors hover:text-[#6d4aff] ${
              activePath === "/vulnerabilities" ? "font-semibold text-[#6d4aff]" : ""
            }`}
          >
            Vulnerabilities
          </Link>
          <Link
            href="/vs/snyk"
            className={`transition-colors hover:text-[#6d4aff] ${
              activePath === "/vs" ? "font-semibold text-[#6d4aff]" : ""
            }`}
          >
            Comparisons
          </Link>
          <Link href="/#capabilities" className="transition-colors hover:text-[#6d4aff]">
            Capabilities
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <Link
            href="/sign-in"
            className="hidden rounded-xl px-3.5 py-2 text-sm font-medium text-[#4c4f69] transition-colors hover:bg-white/70 hover:text-[#121324] sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/workspace"
            className="mirn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold sm:px-4 sm:text-sm"
          >
            Launch Console <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}
