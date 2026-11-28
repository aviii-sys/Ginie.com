/**
 * Signed unsubscribe tokens: HMAC-SHA256 over the member's id. Anyone holding
 * the link can switch off that member's emails, and nothing else.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function signUnsubscribe(userId: string, secret: string): string {
  return createHmac("sha256", secret).update(`unsubscribe:v1:${userId.toLowerCase()}`).digest("base64url");
}

export function verifyUnsubscribe(userId: string | null, token: string | null, secret: string): boolean {
  if (!userId || !token || !UUID.test(userId)) return false;
  const expected = Buffer.from(signUnsubscribe(userId, secret));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Constant-time string comparison for shared secrets. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
