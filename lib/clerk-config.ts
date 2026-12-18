export function isClerkConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
  return Boolean(
    key &&
      (key.startsWith("pk_test_") || key.startsWith("pk_live_")) &&
      !key.includes("Y2xlcmsuZXhhbXBsZS5jb20k")
  );
}
