import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function listedAdminEmails() {
  return (process.env.FINNOVA_ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => normalizeEmail(value))
    .filter(Boolean);
}

export async function syncPortalAccount(user: {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
}) {
  if (isDemoMode() || !user.email || !user.email_confirmed_at) {
    return;
  }

  const email = normalizeEmail(user.email);
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role, email")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) {
    return;
  }

  if (listedAdminEmails().includes(email) && profile.role !== "admin") {
    const { error } = await admin.from("profiles").update({ role: "admin" }).eq("id", user.id);
    if (!error) {
      await admin.from("audit_logs").insert({
        actor_id: user.id,
        actor_role: "admin",
        action: "admin.bootstrap",
        table_name: "profiles",
        record_id: user.id,
        metadata: { email, previousRole: profile.role },
      });
    }
  }

  const { data: isoRows } = await admin.from("isos").select("id, profile_id, email");
  const iso = (isoRows ?? []).find((row) => normalizeEmail(String(row.email ?? "")) === email);
  if (iso && !iso.profile_id) {
    await admin.from("isos").update({ profile_id: user.id }).eq("id", iso.id).is("profile_id", null);
    if (profile.role === "merchant" && !listedAdminEmails().includes(email)) {
      await admin.from("profiles").update({ role: "iso" }).eq("id", user.id);
    }
    await admin.from("audit_logs").insert({
      actor_id: user.id,
      actor_role: profile.role,
      action: "account.linked_iso",
      table_name: "isos",
      record_id: iso.id,
      metadata: { email },
    });
  }

  const { data: merchantRows } = await admin
    .from("merchants")
    .select("id, profile_id, business_email_normalized, owner_email_normalized")
    .is("profile_id", null);
  const matches = (merchantRows ?? []).filter(
    (row) =>
      normalizeEmail(String(row.business_email_normalized ?? "")) === email ||
      normalizeEmail(String(row.owner_email_normalized ?? "")) === email,
  );
  const merchant = matches.length === 1 ? matches[0] : null;
  if (merchant) {
    await admin
      .from("merchants")
      .update({ profile_id: user.id })
      .eq("id", merchant.id)
      .is("profile_id", null);
    await admin.from("audit_logs").insert({
      actor_id: user.id,
      actor_role: profile.role,
      action: "account.linked_merchant",
      table_name: "merchants",
      record_id: merchant.id,
      metadata: { email },
    });
  }
}
