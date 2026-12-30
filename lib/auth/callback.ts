import type { EmailOtpType } from "@supabase/supabase-js";
import { canAccessPath, type AppRole } from "@/lib/auth/roles";
import { destinationAfterLogin } from "@/lib/auth/login-doors";

const EMAIL_OTP_TYPES = new Set<string>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export function isSafeRelativePath(path: string | null | undefined): path is string {
  return Boolean(path?.startsWith("/") && !path.startsWith("//") && !path.includes("://"));
}

export function emailOtpType(value: string | null | undefined): EmailOtpType {
  if (value && EMAIL_OTP_TYPES.has(value)) {
    return value as EmailOtpType;
  }
  return "magiclink";
}

export function readAuthCallbackParams(searchParams: URLSearchParams): {
  code: string | null;
  tokenHash: string | null;
  type: EmailOtpType;
  door: string | null;
  next: string | null;
} {
  return {
    code: searchParams.get("code"),
    tokenHash: searchParams.get("token_hash"),
    type: emailOtpType(searchParams.get("type")),
    door: searchParams.get("as"),
    next: searchParams.get("next"),
  };
}

/** Send leftover magic-link query params to the callback route. */
export function authCallbackForwardUrl(requestUrl: URL): URL | null {
  if (requestUrl.pathname === "/auth/callback" || requestUrl.pathname.startsWith("/api/")) {
    return null;
  }
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  if (!code && !tokenHash) {
    return null;
  }
  const dest = new URL(requestUrl.toString());
  dest.pathname = "/auth/callback";
  dest.hash = "";
  return dest;
}

export function destinationAfterAuth(options: {
  role: AppRole;
  door?: string | null;
  next?: string | null;
  type?: string | null;
}): string {
  const next = isSafeRelativePath(options.next) ? options.next : null;
  if (options.type === "recovery") {
    return next && next.startsWith("/reset-password") ? next : "/reset-password";
  }
  if (next && canAccessPath(options.role, next)) {
    return next;
  }
  return destinationAfterLogin(options.role, options.door);
}

export function portalEmailRedirectBase(): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  return `${site || "https://finnnovarelief.com"}/auth/callback`;
}
