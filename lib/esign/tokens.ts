import { createHash, randomBytes } from "node:crypto";

/** A signing link token: 32 random bytes, URL-safe. Only its hash is stored. */
export function newSigningToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSigningToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function looksLikeSigningToken(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{40,48}$/.test(value);
}
