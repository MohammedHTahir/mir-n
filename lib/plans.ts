export type PlanId = "starter" | "pro" | "team";

export type BillingPlan = {
  id: PlanId;
  name: string;
  priceMonthly: number;
  credits: number;
  badge?: string;
  description: string;
  features: string[];
};

export const MIRN_PLANS: BillingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    priceMonthly: 29,
    credits: 2500,
    description: "For solo founders shipping production apps fast.",
    features: [
      "2,500 verification credits / month",
      "Up to 12 full repo threat models",
      "Browserbase session replays & HTTP proof",
      "Markdown & JSON audit report export",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceMonthly: 99,
    credits: 10000,
    badge: "Most Popular",
    description: "For SaaS teams verifying every staging release.",
    features: [
      "10,000 verification credits / month",
      "Multi-persona authenticated IDOR probing",
      "Encrypted staging headers (AES-256-GCM)",
      "Priority Gemini + Browserbase verification",
    ],
  },
  {
    id: "team",
    name: "Team",
    priceMonthly: 299,
    credits: 35000,
    description: "For agencies & security-conscious engineering orgs.",
    features: [
      "35,000 verification credits / month",
      "Unlimited connected GitHub repositories",
      "Audit-ready SOC2 & client report exports",
      "Dedicated rate-limit quota & support",
    ],
  },
];

export function getPlanById(id: string): BillingPlan | undefined {
  return MIRN_PLANS.find((p) => p.id === id);
}

export function getWhopPlanIdForPlan(planId: PlanId): string | undefined {
  if (planId === "starter") return process.env.WHOP_PLAN_STARTER;
  if (planId === "pro") return process.env.WHOP_PLAN_PRO;
  if (planId === "team") return process.env.WHOP_PLAN_TEAM;
  return undefined;
}

export function getPlanByWhopPlanId(whopPlanId: string): BillingPlan | undefined {
  if (!whopPlanId) return undefined;
  if (whopPlanId === process.env.WHOP_PLAN_STARTER) return getPlanById("starter");
  if (whopPlanId === process.env.WHOP_PLAN_PRO) return getPlanById("pro");
  if (whopPlanId === process.env.WHOP_PLAN_TEAM) return getPlanById("team");
  return undefined;
}
