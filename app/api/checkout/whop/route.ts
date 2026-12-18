import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPlanById, getWhopPlanIdForPlan } from "@/lib/plans";
import { createWhopCheckoutConfiguration } from "@/lib/whop";

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!process.env.WHOP_API_KEY) {
      return NextResponse.json(
        { error: "Whop billing is not configured yet (set WHOP_API_KEY in .env)." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const plan = getPlanById(String(body.planId || ""));

    if (!plan) {
      return NextResponse.json(
        { error: "Invalid planId. Choose starter, pro, or team." },
        { status: 400 }
      );
    }

    const whopPlanId = getWhopPlanIdForPlan(plan.id);
    if (!whopPlanId) {
      return NextResponse.json(
        {
          error: `Whop Plan ID for "${plan.name}" is missing (set WHOP_PLAN_${plan.id.toUpperCase()} in .env).`,
        },
        { status: 503 }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    const checkout = await createWhopCheckoutConfiguration({
      planId: whopPlanId,
      redirectUrl: `${appUrl}/workspace?billing=success&plan=${plan.id}`,
      metadata: {
        userId: String(user.id),
        userEmail: user.email,
        planId: plan.id,
        credits: String(plan.credits),
      },
    });

    return NextResponse.json({
      checkoutId: checkout.id,
      url: checkout.purchase_url,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Whop checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
