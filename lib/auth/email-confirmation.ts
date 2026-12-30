import type { EmailOtpType } from "@supabase/supabase-js";
import { isSafeRelativePath } from "@/lib/auth/callback";
import { authCallbackOrigin } from "@/lib/auth/magic-link";
import { sendPortalEmail } from "@/lib/email/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

/**
 * A portal link that verifies a Supabase hashed token on our own callback
 * route. Unlike the default PKCE email link, it is not tied to the browser
 * that started the flow, so a partner can open it on a phone after signing
 * up on a laptop and still land on the next step.
 */
export function hashedTokenCallbackUrl(
  origin: string,
  options: { hashedToken: string; type: EmailOtpType; next?: string | null; door?: string | null },
): string {
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("token_hash", options.hashedToken);
  url.searchParams.set("type", options.type);
  if (options.door) url.searchParams.set("as", options.door);
  if (isSafeRelativePath(options.next)) url.searchParams.set("next", options.next);
  return url.toString();
}

export function confirmationEmailBody(link: string): string {
  return [
    "Confirm your email to continue FinNova Relief partner onboarding.",
    "Open this link on any device. It signs you in and takes you to your next step:",
    link,
    "The link works once. If it has expired, sign in with your password and a new one is sent automatically.",
    "If you did not create a partner account, ignore this email.",
  ].join("\n\n");
}

/**
 * Sends our own confirmation email for an account whose email is not yet
 * confirmed. Verifying the link confirms the email and signs the person in.
 */
export async function sendEmailConfirmationLink(options: {
  request: Request;
  email: string;
  next?: string | null;
  door?: string | null;
}): Promise<"sent" | "failed"> {
  try {
    const admin = createAdminClient();
    const origin = authCallbackOrigin(options.request);
    const generated = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: options.email,
      options: { redirectTo: `${origin}/auth/callback` },
    });
    const hashedToken = generated.data?.properties?.hashed_token;
    if (generated.error || !hashedToken) {
      logError("email_confirmation_link_failed", {
        message: generated.error?.message ?? "no_hashed_token",
      });
      return "failed";
    }
    const link = hashedTokenCallbackUrl(origin, {
      hashedToken,
      type: "magiclink",
      next: options.next,
      door: options.door,
    });
    await sendPortalEmail({
      to: options.email,
      template: "iso_email_confirm",
      body: confirmationEmailBody(link),
    });
    return "sent";
  } catch (error) {
    logError("email_confirmation_link_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return "failed";
  }
}
