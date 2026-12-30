/**
 * Internal lead alerts. When a review-call request comes in on /book, the
 * team gets one email per address in LEAD_NOTIFY_EMAILS. The lead's own
 * confirmation stays on the email automation (merchant.review_call_booked),
 * which is paused until an admin turns it on.
 */

export const DEFAULT_LEAD_NOTIFY_EMAILS = ["zayn@finnnovarelief.com", "jana@finnnovarelief.com"] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function leadNotifyRecipients(raw: string | undefined = process.env.LEAD_NOTIFY_EMAILS): string[] {
  const parsed = (raw ?? "")
    .split(/[,;\s]+/)
    .map((value) => value.trim().toLowerCase())
    .filter((value) => EMAIL_RE.test(value));
  const unique = Array.from(new Set(parsed));
  return unique.length ? unique : [...DEFAULT_LEAD_NOTIFY_EMAILS];
}

export type LeadRequest = {
  fullName: string;
  email: string;
  phone?: string | null;
  businessName?: string | null;
  preferredTimes: string;
  notes?: string | null;
  callConsent: boolean;
  textConsent: boolean;
  source?: string | null;
  receivedAt?: Date;
};

export function formatLeadNotification(lead: LeadRequest, siteOrigin: string): string {
  const when = (lead.receivedAt ?? new Date()).toLocaleString("en-US", {
    timeZone: "America/New_York",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const lines = [
    `A new review call request came in on ${siteOrigin}/book.`,
    "",
    `Name: ${lead.fullName}`,
    `Business: ${lead.businessName?.trim() || "Not given"}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone?.trim() || "Not given"}`,
    `Preferred times: ${lead.preferredTimes}`,
    `Notes: ${lead.notes?.trim() || "None"}`,
    `OK to call: ${lead.callConsent ? "Yes" : "No"}`,
    `OK to text: ${lead.textConsent ? "Yes" : "No"}`,
    `Source: ${lead.source?.trim() || "Direct"}`,
    `Received: ${when} ET`,
    "",
    `All requests: ${siteOrigin}/admin/leads`,
  ];
  return lines.join("\n");
}

export const LEAD_SOURCE_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/i;

export function normalizeLeadSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return LEAD_SOURCE_RE.test(trimmed) ? trimmed.toLowerCase() : null;
}
