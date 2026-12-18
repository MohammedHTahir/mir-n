import crypto from "crypto";

const WHOP_API_BASE =
  process.env.WHOP_API_BASE_URL || "https://api.whop.com/api/v1";

export type WhopCheckoutResponse = {
  id: string;
  purchase_url: string;
  redirect_url?: string;
};

/**
 * Creates a Whop Checkout Configuration (`POST /api/v1/checkout_configurations`)
 * with custom metadata so `payment.succeeded` webhooks map cleanly back to the user & plan.
 */
export async function createWhopCheckoutConfiguration({
  planId,
  redirectUrl,
  metadata,
}: {
  planId: string;
  redirectUrl: string;
  metadata: Record<string, string>;
}): Promise<WhopCheckoutResponse> {
  const apiKey = process.env.WHOP_API_KEY;
  const companyId = process.env.WHOP_COMPANY_ID;

  if (!apiKey) {
    throw new Error("WHOP_API_KEY is not configured.");
  }

  const payload: Record<string, unknown> = {
    variant_id: planId,
    redirect_url: redirectUrl,
    metadata,
  };

  if (companyId) {
    payload.account_id = companyId;
  }

  const res = await fetch(`${WHOP_API_BASE}/checkout_configurations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Whop checkout creation failed (HTTP ${res.status}): ${errText.slice(0, 240)}`
    );
  }

  const data = (await res.json()) as WhopCheckoutResponse;
  if (!data?.purchase_url) {
    throw new Error("Whop did not return a purchase_url.");
  }

  return data;
}

/**
 * Verifies Whop Standard Webhooks HMAC-SHA256 signatures.
 * Signed payload: `${webhook-id}.${webhook-timestamp}.${rawBody}`
 * Note: Whop `ws_...` secrets are used directly as UTF-8 bytes (not base64-decoded).
 */
export function verifyWhopWebhookSignature({
  rawBody,
  webhookId,
  webhookTimestamp,
  webhookSignature,
  secret,
  toleranceSeconds = 300,
}: {
  rawBody: string;
  webhookId: string;
  webhookTimestamp: string;
  webhookSignature: string;
  secret: string;
  toleranceSeconds?: number;
}): boolean {
  if (!webhookId || !webhookTimestamp || !webhookSignature || !secret) {
    return false;
  }

  // Prevent replay attacks using timestamp window
  const ts = Number(webhookTimestamp);
  if (Number.isNaN(ts)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > toleranceSeconds) {
    return false;
  }

  const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`;

  // Whop secrets (`ws_...`) are used as raw bytes; if a `whsec_` base64 secret is ever supplied, support that too.
  const keyBytes = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice("whsec_".length), "base64")
    : Buffer.from(secret, "utf8");

  const expectedSig = crypto
    .createHmac("sha256", keyBytes)
    .update(signedPayload)
    .digest("base64");

  // Header can contain space-separated signatures like: "v1,abc= v1,def="
  const candidates = webhookSignature
    .split(" ")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("v1,"))
    .map((part) => part.slice(3));

  const expectedBuf = Buffer.from(expectedSig, "utf8");
  return candidates.some((candidate) => {
    const candBuf = Buffer.from(candidate, "utf8");
    if (candBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candBuf, expectedBuf);
  });
}
