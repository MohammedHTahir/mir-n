import crypto from "crypto";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";

export async function getAuthenticatedUser(): Promise<User | null> {
  const clerkUser = await currentUser();
  const email = clerkUser?.primaryEmailAddress?.emailAddress;

  if (!clerkUser || !email) {
    return null;
  }

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  if (existing.length > 0) {
    return existing[0];
  }

  const [created] = await db
    .insert(users)
    .values({
      email,
      name: clerkUser.fullName || clerkUser.username || "MIR-N Operator",
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  if (created) {
    return created;
  }

  const [retried] = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  return retried ?? null;
}

export function generateVerificationToken(): string {
  return `mirn-verify-${crypto.randomBytes(12).toString("hex")}`;
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  const parsed = new URL(withScheme);
  return parsed.origin;
}

const PRIVATE_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^::1$/,
  /^fc/i,
  /^fd/i,
  /^fe80:/i,
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

export function validateTargetUrl(rawUrl: string): {
  valid: boolean;
  origin?: string;
  hostname?: string;
  error?: string;
} {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      return { valid: false, error: "Target URL is required." };
    }
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withScheme);

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { valid: false, error: "Only http:// and https:// URLs are supported." };
    }

    const hostname = parsed.hostname.toLowerCase();

    if (
      BLOCKED_HOSTNAMES.has(hostname) ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      PRIVATE_IP_PATTERNS.some((re) => re.test(hostname))
    ) {
      return {
        valid: false,
        error:
          "Private, loopback, or cloud-metadata addresses cannot be scanned by Browserbase cloud browsers. Use a publicly reachable staging or production URL.",
      };
    }

    return {
      valid: true,
      origin: parsed.origin,
      hostname,
    };
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }
}
