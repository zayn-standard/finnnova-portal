import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string | null {
  return process.env.CRON_SECRET?.trim() || null;
}

export function unsubscribeToken(email: string): string | null {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(email.trim().toLowerCase()).digest("hex");
}

export function unsubscribeUrl(email: string, origin: string): string | null {
  const token = unsubscribeToken(email);
  if (!token) return null;
  const url = new URL("/unsubscribe", origin);
  url.searchParams.set("email", email.trim().toLowerCase());
  url.searchParams.set("token", token);
  return url.toString();
}

export function unsubscribeTokenMatches(email: string, token: string): boolean {
  const expected = unsubscribeToken(email);
  if (!expected || expected.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}
