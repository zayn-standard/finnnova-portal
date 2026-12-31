import type { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

export type AdminClient = ReturnType<typeof createAdminClient>;

/** A match older than this is a possible duplicate; anything newer is treated as a repeat press. */
export const PARTNER_DEAL_DUPLICATE_WINDOW_MS = 10 * 60_000;

export function normalizePhoneDigits(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "");
}

export type DuplicateCandidate = {
  email: string;
  phone: string;
};

export type ExistingMerchantRow = {
  id: string;
  iso_id: string | null;
  legal_business_name?: string | null;
  business_email_normalized: string | null;
  owner_email_normalized?: string | null;
  business_phone: string | null;
  owner_phone: string | null;
  created_at: string;
};

/**
 * Pure duplicate check. Returns the oldest existing merchant that shares the
 * candidate's email or digits-only phone and was created more than ten
 * minutes ago, or null. Rows inside the window are repeat presses, not
 * duplicates, and are left to the same-partner dedupe.
 */
export function looksLikeDuplicate(
  candidate: DuplicateCandidate,
  existingRows: ExistingMerchantRow[],
  now: number = Date.now(),
): ExistingMerchantRow | null {
  const email = candidate.email.trim().toLowerCase();
  const digits = normalizePhoneDigits(candidate.phone);
  const cutoff = now - PARTNER_DEAL_DUPLICATE_WINDOW_MS;
  const matches = existingRows.filter((row) => {
    const createdAt = Date.parse(row.created_at);
    if (Number.isNaN(createdAt) || createdAt > cutoff) return false;
    const emailMatch =
      Boolean(email) &&
      (row.business_email_normalized?.toLowerCase() === email ||
        row.owner_email_normalized?.toLowerCase() === email);
    const phoneMatch =
      digits.length >= 7 &&
      (normalizePhoneDigits(row.business_phone) === digits ||
        normalizePhoneDigits(row.owner_phone) === digits);
    return emailMatch || phoneMatch;
  });
  matches.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  return matches[0] ?? null;
}

function quoted(value: string): string {
  return `"${value.replace(/"/g, "")}"`;
}

const CANDIDATE_COLUMNS =
  "id, iso_id, legal_business_name, business_email_normalized, owner_email_normalized, business_phone, owner_phone, created_at";

async function fetchCandidates(
  admin: AdminClient,
  email: string,
  rawPhone: string,
): Promise<ExistingMerchantRow[]> {
  const digits = normalizePhoneDigits(rawPhone);
  const phoneVariants = Array.from(new Set([rawPhone.trim(), digits].filter(Boolean)));
  const phoneList = `(${phoneVariants.map(quoted).join(",")})`;

  const byEmail = email
    ? admin
        .from("merchants")
        .select(CANDIDATE_COLUMNS)
        .or(`business_email_normalized.eq.${quoted(email)},owner_email_normalized.eq.${quoted(email)}`)
        .limit(50)
    : null;
  const byPhone = phoneVariants.length
    ? admin
        .from("merchants")
        .select(CANDIDATE_COLUMNS)
        .or(`business_phone.in.${phoneList},owner_phone.in.${phoneList}`)
        .limit(50)
    : null;

  const [emailResult, phoneResult] = await Promise.all([byEmail, byPhone]);
  const merged = new Map<string, ExistingMerchantRow>();
  for (const row of [...(emailResult?.data ?? []), ...(phoneResult?.data ?? [])] as ExistingMerchantRow[]) {
    merged.set(row.id, row);
  }
  return Array.from(merged.values());
}

export type PartnerDealStubInput = {
  isoId: string;
  referralCode: string;
  businessName: string;
  ownerName: string;
  phone: string;
  email: string;
  state: string;
  estimatedDebt: number;
  notes?: string | null;
  /** When the client agreed to be contacted. Null when the partner has not confirmed it. */
  contactConsentAt: string | null;
};

export type PartnerDealStubResult = {
  merchantId: string;
  /** Another file with the same email or phone already existed; staff gets an alert. */
  flagged: boolean;
  /** The same partner sent the same client in the last ten minutes; nothing new was created. */
  repeat: boolean;
};

/**
 * Creates the merchant row a partner-submitted deal starts with. The client
 * finishes the file from the partner's referral link later.
 *
 * Duplicates never move credit: this partner's row is created either way,
 * flagged, and staff decides from the alert.
 */
export async function createPartnerDealStub(
  admin: AdminClient,
  input: PartnerDealStubInput,
): Promise<PartnerDealStubResult> {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  const state = input.state.trim().toUpperCase();
  const [first, ...rest] = input.ownerName.trim().split(/\s+/);
  const now = Date.now();
  const windowStart = new Date(now - PARTNER_DEAL_DUPLICATE_WINDOW_MS).toISOString();

  const { data: recent } = await admin
    .from("merchants")
    .select("id")
    .eq("iso_id", input.isoId)
    .eq("business_email_normalized", email)
    .gte("created_at", windowStart)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (recent) {
    return { merchantId: recent.id as string, flagged: false, repeat: true };
  }

  const candidates = await fetchCandidates(admin, email, phone);
  const existing = looksLikeDuplicate({ email, phone }, candidates, now);
  const flaggedAt = existing ? new Date(now).toISOString() : null;

  const { data: merchant, error } = await admin
    .from("merchants")
    .insert({
      iso_id: input.isoId,
      referral_code_used: input.referralCode,
      legal_business_name: input.businessName.trim(),
      business_phone: phone,
      business_email: email,
      business_email_normalized: email,
      business_state: state,
      owner_first_name: first,
      owner_last_name: rest.join(" ") || first,
      owner_email: email,
      owner_email_normalized: email,
      owner_phone: phone,
      owner_state: state,
      status: "started",
      contact_consent_at: input.contactConsentAt,
      iso_estimated_debt: input.estimatedDebt,
      iso_notes: input.notes?.trim() || null,
      duplicate_flagged_at: flaggedAt,
    })
    .select("id")
    .single();
  if (error || !merchant) {
    throw error ?? new Error("partner_deal_insert_failed");
  }
  const merchantId = merchant.id as string;

  if (existing) {
    let partnerLabel = "no partner";
    if (existing.iso_id) {
      const { data: otherIso } = await admin
        .from("isos")
        .select("legal_name")
        .eq("id", existing.iso_id)
        .maybeSingle();
      partnerLabel = otherIso?.legal_name ? `partner ${otherIso.legal_name}` : "another partner";
    }
    const { error: alertError } = await admin.from("merchant_alerts").insert({
      merchant_id: merchantId,
      alert_type: "duplicate_partner_submission",
      message: `Possible duplicate: ${input.businessName.trim()} was already in the system (file ${existing.id.slice(0, 8)}, ${partnerLabel}). Credit stays where it was until admin decides.`,
    });
    if (alertError) {
      logError("partner_deal_duplicate_alert_failed", { merchantId });
    }
  }

  return { merchantId, flagged: Boolean(existing), repeat: false };
}
