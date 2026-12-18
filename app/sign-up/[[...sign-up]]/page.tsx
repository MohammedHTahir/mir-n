import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { isClerkConfigured } from "@/lib/clerk-config";

export default function SignUpPage() {
  if (!isClerkConfigured()) {
    return (
      <main className="mirn-canvas flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <div className="mirn-glass-card max-w-md rounded-3xl p-8">
          <img src="/logo.svg" alt="MIR-N" className="mx-auto mb-5 h-10" />
          <h1 className="text-xl font-bold text-[#14162b]">
            Clerk Auth Not Configured Yet
          </h1>
          <p className="mt-2 text-sm text-[#5f637d]">
            Add your Clerk keys to <code>.env</code> to enable sign-up, or preview the
            MIR-N console immediately.
          </p>
          <Link
            href="/workspace"
            className="mirn-btn-primary mt-6 inline-flex items-center justify-center rounded-2xl px-6 py-3 text-sm font-semibold"
          >
            Open UI Preview Console
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mirn-canvas flex min-h-screen items-center justify-center">
      <SignUp />
    </main>
  );
}
