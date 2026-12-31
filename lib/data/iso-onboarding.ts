import { generateReferralCode } from "@/lib/iso/tiers";
import {
  isoNeedsOnboarding,
  isoOnboardingPath,
  nextIsoOnboardingStep,
  type IsoOnboardingRecord,
} from "@/lib/iso/onboarding";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

export type IsoOnboardingRow = IsoOnboardingRecord & {
  id: string;
  legalName: string;
  email: string;
  phone: string | null;
  referralCode: string;
  tierCode: string;
  commissionRate: number;
  dbaName: string | null;
  entityType: string | null;
  website: string | null;
  yearsInBusiness: number | null;
  signerTitle: string | null;
  principalAddress: string | null;
  profileId: string | null;
  /** The name shown on the leaderboard and to the team; the partner can change it. */
  displayName: string | null;
  managerId: string | null;
  signupSource: string | null;
  firstDealAt: string | null;
  tourSeenAt: string | null;
};

function mapRow(row: Record<string, unknown>): IsoOnboardingRow {
  return {
    id: String(row.id),
    legalName: String(row.legal_name ?? ""),
    email: String(row.email ?? ""),
    phone: row.phone ? String(row.phone) : null,
    referralCode: String(row.referral_code ?? ""),
    tierCode: String(row.tier_code ?? "standard"),
    commissionRate: Number(row.commission_rate ?? 0.15),
    dbaName: row.dba_name ? String(row.dba_name) : null,
    entityType: row.entity_type ? String(row.entity_type) : null,
    companyLegalName: row.legal_name ? String(row.legal_name) : null,
    companyState: row.company_state ? String(row.company_state) : null,
    website: row.website ? String(row.website) : null,
    yearsInBusiness: row.years_in_business == null ? null : Number(row.years_in_business),
    signerTitle: row.signer_title ? String(row.signer_title) : null,
    principalAddress: row.principal_address ? String(row.principal_address) : null,
    bookProfile: (row.book_profile as Record<string, unknown> | null) ?? {},
    agreementOnFile: Boolean(row.agreement_on_file),
    w9OnFile: Boolean(row.w9_on_file),
    achOnFile: Boolean(row.ach_on_file),
    paidExplainerAckedAt: row.paid_explainer_acked_at ? String(row.paid_explainer_acked_at) : null,
    onboardingCompletedAt: row.onboarding_completed_at ? String(row.onboarding_completed_at) : null,
    status: String(row.status ?? "pending"),
    profileId: row.profile_id ? String(row.profile_id) : null,
    displayName: row.display_name ? String(row.display_name) : null,
    managerId: row.manager_id ? String(row.manager_id) : null,
    signupSource: row.signup_source ? String(row.signup_source) : null,
    firstDealAt: row.first_deal_at ? String(row.first_deal_at) : null,
    tourSeenAt: row.tour_seen_at ? String(row.tour_seen_at) : null,
  };
}

const ISO_SELECT =
  "id, profile_id, legal_name, email, phone, referral_code, tier_code, commission_rate, dba_name, entity_type, company_state, website, years_in_business, signer_title, principal_address, book_profile, agreement_on_file, w9_on_file, ach_on_file, paid_explainer_acked_at, onboarding_completed_at, status, display_name, manager_id, signup_source, first_deal_at, tour_seen_at";

const DEMO_ISO: IsoOnboardingRow = {
  id: "11111111-1111-4111-8111-111111111111",
  legalName: "Founding ISO",
  email: "iso-founding@example.com",
  phone: "3055550100",
  referralCode: "FOUNDING1",
  tierCode: "starting_offer",
  commissionRate: 0.2,
  dbaName: "Founding Desk",
  entityType: "LLC",
  companyLegalName: "Founding ISO",
  companyState: "FL",
  website: null,
  yearsInBusiness: 5,
  signerTitle: "Owner",
  principalAddress: "100 Main St, Miami, FL",
  bookProfile: { products: ["Short-term working capital"] },
  agreementOnFile: true,
  w9OnFile: true,
  achOnFile: true,
  paidExplainerAckedAt: "2026-12-29T00:00:00.000Z",
  onboardingCompletedAt: "2026-12-29T00:00:00.000Z",
  status: "active",
  profileId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  displayName: "Founding Desk",
  managerId: "99999999-9999-4999-8999-999999999999",
  signupSource: "direct",
  firstDealAt: "2026-12-23T16:00:00.000Z",
  tourSeenAt: "2026-12-29T00:00:00.000Z",
};

export async function loadIsoOnboarding(isoId: string | null): Promise<IsoOnboardingRow | null> {
  if (!isoId) {
    return null;
  }
  if (isDemoMode()) {
    return isoId === DEMO_ISO.id ? DEMO_ISO : { ...DEMO_ISO, id: isoId };
  }
  try {
    const supabase = createAdminClient();
    const { data } = await supabase.from("isos").select(ISO_SELECT).eq("id", isoId).maybeSingle();
    return data ? mapRow(data as Record<string, unknown>) : null;
  } catch {
    logError("iso_onboarding_load_failed");
    return null;
  }
}

export async function loadIsoOnboardingByEmail(email: string): Promise<IsoOnboardingRow | null> {
  if (isDemoMode()) return null;
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("isos")
    .select(ISO_SELECT)
    .eq("email_normalized", email.trim().toLowerCase())
    .maybeSingle();
  return data ? mapRow(data as Record<string, unknown>) : null;
}

/**
 * Where a partner lands after sign-in: the first unfinished required step
 * (company, book, agreement), otherwise Home. W-9 and payout details never
 * redirect; they are to-dos on Home.
 */
export async function destinationForIsoSession(isoId: string | null): Promise<string> {
  const iso = await loadIsoOnboarding(isoId);
  if (!iso) return "/iso/dashboard";
  if (iso.status === "suspended") return "/iso/dashboard";
  if (isoNeedsOnboarding(iso)) {
    return isoOnboardingPath(nextIsoOnboardingStep(iso));
  }
  return "/iso/dashboard";
}

/** Stamps the first-sign-in tour as seen. Demo mode has nothing to write. */
export async function markIsoTourSeen(isoId: string): Promise<boolean> {
  if (isDemoMode()) return true;
  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("isos").update({ tour_seen_at: new Date().toISOString() }).eq("id", isoId).is("tour_seen_at", null);
    if (error) throw error;
    return true;
  } catch {
    logError("iso_tour_seen_failed");
    return false;
  }
}

export async function uniqueReferralCode(): Promise<string> {
  const supabase = createAdminClient();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateReferralCode();
    const { data } = await supabase.from("isos").select("id").eq("referral_code", code).maybeSingle();
    if (!data) return code;
  }
  return generateReferralCode(10);
}

export async function writeIsoAudit(options: {
  actorId: string | null;
  actorRole: string | null;
  action: string;
  recordId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}) {
  if (isDemoMode()) return;
  try {
    const supabase = createAdminClient();
    await supabase.from("audit_logs").insert({
      actor_id: options.actorId,
      actor_role: options.actorRole,
      action: options.action,
      table_name: "isos",
      record_id: options.recordId,
      ip_address: options.ipAddress ?? null,
      user_agent: options.userAgent ?? null,
      metadata: options.metadata ?? {},
    });
  } catch {
    logError("iso_audit_failed", { action: options.action });
  }
}
