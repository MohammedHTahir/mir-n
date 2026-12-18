# MIR-N — Map · Interrogate · Reproduce · Neutralize

**mir-n.com** — Hold a live mirror up to your app: **M**ap your GitHub code, **I**nterrogate auth and business-logic boundaries, **R**eproduce real exploits inside isolated Browserbase cloud browsers, and **N**eutralize them with copy-paste code patches — zero false positives.

## Core Capabilities
- **White-Box Threat Modeling:** Prioritizes `middleware`/`proxy`, API routes, auth handlers, webhooks, and DB schemas from GitHub to catch IDOR (`CWE-639`), auth bypass (`CWE-306`), token leaks (`CWE-200`), missing OAuth `state`, and security header misconfigurations.
- **Safe Declarative Cloud Runner (Zero-Eval):** Executes structured JSON verification plans (`goto`, `http_probe`, `check_headers`, `check_cookies`, `check_client_exposure`) via Playwright + Browserbase with strict same-origin pinning, SSRF private-IP blocking, and automatic secret redaction.
- **Mandatory Domain Ownership Verification:** Requires publishing a unique token at `/.well-known/mirn-verify.txt` or as a DNS `TXT` record before live probes are allowed.
- **Proof + Remediation Patches:** Captures sanitized HTTP evidence, Browserbase session video replay links, and copy-paste code patches.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file:
   ```env
   NEXT_PUBLIC_APP_URL=http://localhost:3000

   # Neon Postgres (Drizzle ORM)
   DATABASE_URL=

   # Clerk Auth
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
   NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

   # Whop Billing & Webhooks
   WHOP_API_KEY=
   WHOP_COMPANY_ID=
   WHOP_WEBHOOK_SECRET=
   WHOP_PLAN_STARTER=
   WHOP_PLAN_PRO=
   WHOP_PLAN_TEAM=

   # GitHub OAuth
   GITHUB_CLIENT_ID=
   GITHUB_CLIENT_SECRET=
   GITHUB_REDIRECT_URI=http://localhost:3000/api/github/callback

   # Gemini API
   GEMINI_API_KEY=

   # Browserbase Cloud Browsers
   BROWSERBASE_PROJECT_ID=
   BROWSERBASE_API_KEY=
   ```

3. Push the Drizzle schema to Neon:
   ```bash
   npm run db:push
   ```

4. Run locally:
   ```bash
   npm run dev
   ```
