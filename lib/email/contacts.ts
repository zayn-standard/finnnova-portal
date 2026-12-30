import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

export async function merchantEmail(merchantId: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("merchants")
      .select("business_email, owner_email, iso_id")
      .eq("id", merchantId)
      .maybeSingle();
    return data?.business_email || data?.owner_email || null;
  } catch {
    return null;
  }
}

export async function merchantIsoEmail(merchantId: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data: merchant } = await supabase
      .from("merchants")
      .select("iso_id")
      .eq("id", merchantId)
      .maybeSingle();
    if (!merchant?.iso_id) return null;
    const { data: iso } = await supabase
      .from("isos")
      .select("email")
      .eq("id", merchant.iso_id)
      .maybeSingle();
    return iso?.email ?? null;
  } catch {
    return null;
  }
}

export async function paymentMerchantId(paymentId: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("weekly_payments")
      .select("merchant_id")
      .eq("id", paymentId)
      .maybeSingle();
    return data?.merchant_id ?? null;
  } catch {
    return null;
  }
}

export async function merchantHasClearedPayment(merchantId: string): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const supabase = createAdminClient();
    const { count } = await supabase
      .from("weekly_payments")
      .select("id", { count: "exact", head: true })
      .eq("merchant_id", merchantId)
      .eq("status", "cleared");
    return (count ?? 0) <= 1;
  } catch {
    return false;
  }
}

export async function esignComplete(merchantId: string): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("step_completions")
      .select("id")
      .eq("merchant_id", merchantId)
      .eq("step_key", "esign")
      .limit(1);
    return Boolean(data?.length);
  } catch {
    return false;
  }
}
