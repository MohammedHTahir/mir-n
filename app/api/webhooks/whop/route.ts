import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { billingEvents, users } from "@/db/schema";
import { getPlanById, getPlanByWhopPlanId } from "@/lib/plans";
import { verifyWhopWebhookSignature } from "@/lib/whop";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const secret = process.env.WHOP_WEBHOOK_SECRET || "";

  if (!secret) {
    return NextResponse.json(
      { error: "WHOP_WEBHOOK_SECRET is not configured" },
      { status: 500 }
    );
  }

  const webhookId = req.headers.get("webhook-id") || "";
  const webhookTimestamp = req.headers.get("webhook-timestamp") || "";
  const webhookSignature = req.headers.get("webhook-signature") || "";

  const isValid = verifyWhopWebhookSignature({
    rawBody,
    webhookId,
    webhookTimestamp,
    webhookSignature,
    secret,
  });

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid Whop webhook signature" },
      { status: 401 }
    );
  }

  let payload: Record<string, any>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventType = String(payload.type || payload.action || "");
  const eventId = String(payload.id || webhookId);
  const data = payload.data || {};

  if (eventType === "payment.succeeded" || eventType === "payment_succeeded") {
    const metadata = data.metadata || {};
    const whopPlanId = String(
      data.plan?.id || data.variant?.id || data.plan_id || data.variant_id || ""
    );

    const matchedPlan =
      getPlanById(String(metadata.planId || "")) ||
      getPlanByWhopPlanId(whopPlanId);

    const creditsToGrant = matchedPlan
      ? matchedPlan.credits
      : Math.max(0, Number(metadata.credits || 0));

    // Resolve user by metadata.userId first, fallback to payer email
    let targetUserId = Number(metadata.userId || 0);
    if (!targetUserId) {
      const payerEmail = String(
        data.user?.email || metadata.userEmail || data.email || ""
      ).trim();
      if (payerEmail) {
        const [found] = await db
          .select()
          .from(users)
          .where(eq(users.email, payerEmail));
        if (found) targetUserId = found.id;
      }
    }

    if (targetUserId && creditsToGrant > 0 && eventId) {
      // Parse amount in cents if available
      const rawAmount = data.total?.amount ?? data.final_amount ?? null;
      const amountCents =
        rawAmount !== null ? Math.round(Number(rawAmount) * 100) : null;
      const currency = String(data.total?.currency || data.currency || "usd");

      const inserted = await db
        .insert(billingEvents)
        .values({
          providerEventId: eventId,
          provider: "whop",
          userId: targetUserId,
          planId: matchedPlan?.id || String(metadata.planId || "") || null,
          eventType,
          creditsAdded: creditsToGrant,
          amountCents: Number.isFinite(amountCents) ? amountCents : null,
          currency,
        })
        .onConflictDoNothing({ target: billingEvents.providerEventId })
        .returning();

      if (inserted.length > 0) {
        await db
          .update(users)
          .set({ credits: sql`${users.credits} + ${creditsToGrant}` })
          .where(eq(users.id, targetUserId));
      }
    }
  }

  return NextResponse.json({ received: true });
}
