import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export default function PrivacyPage() {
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
            <Lock className="h-3.5 w-3.5" /> Privacy &amp; Security Architecture
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#111322]">
            Privacy &amp; Data Handling Policy
          </h1>
          <p className="text-xs text-[#686b82]">
            Effective Date: December 2026 · MIR-N (mir-n.com)
          </p>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              1. Ephemeral Source Code Analysis
            </h2>
            <p>
              When you trigger threat modeling, MIR-N fetches security-relevant source files from
              GitHub in memory to synthesize verification hypotheses and remediation diffs. We do{" "}
              <strong>not</strong> clone or permanently store your repository source code in our
              database, and we never sell or use your private code to train public models.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              2. Encryption at Rest &amp; Automatic Secret Redaction
            </h2>
            <p>
              Optional staging authentication headers provided in Scope Config are encrypted at rest
              using <strong>AES-256-GCM</strong> and are never echoed back to browser clients.
              During live Browserbase runs, MIR-N automatically scans and redacts common secret
              formats (Stripe keys, GitHub tokens, AWS keys, Postgres URIs, private keys) before
              persisting evidence or console logs.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              3. Sub-Processors
            </h2>
            <p>
              MIR-N relies on trusted infrastructure providers to deliver verification: Clerk
              (authentication), Neon (PostgreSQL database), Google Gemini API (threat &amp; patch
              synthesis), Browserbase (isolated cloud browsers), Whop (billing), and Vercel
              (hosting).
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#3a3d56]">
            <h2 className="text-base font-bold text-[#14162b]">
              4. Data Deletion
            </h2>
            <p>
              You may disconnect repositories or delete security checks at any time directly inside
              the MIR-N Console. Deleting a repository immediately removes its encrypted staging
              credentials and configuration.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
