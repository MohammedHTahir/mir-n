import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="mirn-canvas min-h-screen px-6 py-12 text-[#121324]">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            <img src="/logo.svg" alt="MIR-N" className="h-9 w-auto" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5b35d5] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <article className="mirn-glass-card space-y-6 rounded-3xl p-8 sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#efeaff] px-3 py-1 text-xs font-semibold text-[#5b35d5]">
            <ShieldCheck className="h-3.5 w-3.5" /> Legal &amp; Responsible Use
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#111322]">
            Terms of Service &amp; Authorized Testing Policy
          </h1>
          <p className="text-xs text-[#686b82]">
            Effective Date: December 2026 · MIR-N (mir-n.com)
          </p>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              1. Mandatory Authorization &amp; Domain Ownership
            </h2>
            <p>
              By running any live verification probe on <strong>MIR-N</strong>, you warrant
              that you either own the target domain/application or hold explicit, written
              authorization from the legal owner to perform automated security testing against it.
              MIR-N enforces cryptographic domain ownership verification via{" "}
              <code className="font-mono text-xs text-[#6d4aff]">/.well-known/mirn-verify.txt</code>{" "}
              or DNS <code className="font-mono text-xs text-[#6d4aff]">TXT</code> records before
              any live cloud browser probe can execute.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              2. Non-Destructive Verification Scope
            </h2>
            <p>
              MIR-N executes declarative, non-destructive HTTP and Playwright probes designed to
              verify authentication, authorization (IDOR/BOLA), cookie flags, headers, and
              client-side exposure. Attempting to use MIR-N for denial-of-service, credential
              stuffing, unauthorized third-party reconnaissance, or targeting private/cloud-metadata
              IP ranges is strictly prohibited and grounds for immediate account termination.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              3. Staging Recommended &amp; Limitation of Liability
            </h2>
            <p>
              We strongly recommend running live security probes against dedicated staging
              environments. MIR-N is provided &ldquo;as is&rdquo; as an engineering verification
              aid and does not replace formal penetration tests or compliance certifications.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              4. Credits, Subscriptions &amp; Billing
            </h2>
            <p>
              Subscription billing is processed securely by Whop. Verification credits are
              allocated automatically via verified webhook upon successful checkout completion
              and consumed when running AI threat modeling or Browserbase cloud verification sessions.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
