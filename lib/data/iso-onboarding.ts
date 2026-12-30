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
  };
}

const ISO_SELECT =
  "id, profile_id, legal_name, email, phone, referral_code, tier_code, commission_rate, dba_name, entity_type, company_state, website, years_in_business, signer_title, principal_address, book_profile, agreement_on_file, w9_on_file, ach_on_file, paid_explainer_acked_at, onboarding_completed_at, status";

const DEMO_ISO: IsoOnboardingRow = {
  id: "11111111-1111-4111-8111-111111111111",
  legalName: "Demo Founding ISO",
  email: "iso-founding@example.com",
  phone: "3055550100",
  referralCode: "FOUNDING1",
  tierCode: "starting_offer",
  commissionRate: 0.2,
  dbaName: "Founding Desk",
  entityType: "LLC",
  companyLegalName: "Demo Founding ISO",
  companyState: "FL",
  website: null,
  yearsInBusiness: 5,
  signerTitle: "Owner",
  principalAddress: "100 Main St, Miami, FL",
  bookProfile: { products: ["MCA / short-term working capital"] },
  agreementOnFile: true,
  w9OnFile: true,
  achOnFile: true,
  paidExplainerAckedAt: "2026-12-29T00:00:00.000Z",
  onboardingCompletedAt: "2026-12-29T00:00:00.000Z",
  status: "active",
  profileId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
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

export async function destinationForIsoSession(isoId: string | null): Promise<string> {
  const iso = await loadIsoOnboarding(isoId);
  if (!iso) return "/iso/dashboard";
  if (iso.status === "suspended") return "/iso/dashboard";
  if (isoNeedsOnboarding(iso)) {
    return isoOnboardingPath(nextIsoOnboardingStep(iso));
  }
  return "/iso/dashboard";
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
