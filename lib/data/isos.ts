import { isReferralLinkActive } from "@/lib/iso/tiers";
import { demoFindIsoByCode } from "@/lib/data/demo-store";
import type { IsoRecord } from "@/lib/data/types";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

export async function findIsoByReferralCode(
  code: string,
): Promise<IsoRecord | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return null;
  }

  if (isDemoMode()) {
    return demoFindIsoByCode(normalized);
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("isos")
      .select(
        "id, legal_name, email, referral_code, tier_code, commission_rate, agreement_on_file, w9_on_file, ach_on_file, status",
      )
      .eq("referral_code", normalized)
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (!data) {
      return null;
    }
    return {
      id: data.id,
      legalName: data.legal_name,
      email: data.email,
      referralCode: data.referral_code,
      tierCode: data.tier_code,
      commissionRate: Number(data.commission_rate),
      agreementOnFile: Boolean(data.agreement_on_file),
      w9OnFile: Boolean(data.w9_on_file),
      achOnFile: Boolean(data.ach_on_file),
      status: String(data.status ?? "pending"),
    };
  } catch {
    logError("iso_lookup_failed");
    return null;
  }
}

export function isoReferralIsActive(iso: IsoRecord): boolean {
  return isReferralLinkActive(iso);
}
