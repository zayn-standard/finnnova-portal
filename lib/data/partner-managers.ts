import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";

/** What a partner may see about the person looking after them. */
export type PartnerManagerContact = { displayName: string; email: string; phone: string | null; bookingUrl: string | null };

export type PartnerManagerRow = PartnerManagerContact & {
  id: string;
  profileId: string | null;
  rotationOrder: number;
  active: boolean;
  lastAssignedAt: string | null;
};

const DEMO_ISO_ID = "11111111-1111-4111-8111-111111111111";

const DEMO_MANAGER: PartnerManagerRow = {
  id: "99999999-9999-4999-8999-999999999999",
  profileId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  displayName: "Kiana Reyes",
  email: "kiana@example.com",
  phone: "3055550122",
  bookingUrl: "https://calendly.com/example/kiana",
  rotationOrder: 1,
  active: true,
  lastAssignedAt: null,
};

function mapManager(row: Record<string, unknown>): PartnerManagerRow {
  return {
    id: String(row.id),
    profileId: row.profile_id ? String(row.profile_id) : null,
    displayName: String(row.display_name ?? ""),
    email: String(row.email ?? ""),
    phone: row.phone ? String(row.phone) : null,
    bookingUrl: row.booking_url ? String(row.booking_url) : null,
    rotationOrder: Number(row.rotation_order ?? 100),
    active: Boolean(row.active),
    lastAssignedAt: row.last_assigned_at ? String(row.last_assigned_at) : null,
  };
}

/** The partner manager assigned to one partner, or null while nobody is assigned yet. */
export async function loadPartnerManagerForIso(isoId: string | null): Promise<PartnerManagerContact | null> {
  if (!isoId) return null;
  if (isDemoMode()) {
    if (isoId !== DEMO_ISO_ID) return null;
    return { displayName: DEMO_MANAGER.displayName, email: DEMO_MANAGER.email, phone: DEMO_MANAGER.phone, bookingUrl: DEMO_MANAGER.bookingUrl };
  }
  try {
    const supabase = createAdminClient();
    const { data: iso, error: isoError } = await supabase.from("isos").select("manager_id").eq("id", isoId).maybeSingle();
    if (isoError) throw isoError;
    const managerId = (iso as { manager_id?: string | null } | null)?.manager_id;
    if (!managerId) return null;
    const { data, error } = await supabase
      .from("partner_managers")
      .select("display_name, email, phone, booking_url")
      .eq("id", managerId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as Record<string, unknown>;
    return {
      displayName: String(row.display_name ?? ""),
      email: String(row.email ?? ""),
      phone: row.phone ? String(row.phone) : null,
      bookingUrl: row.booking_url ? String(row.booking_url) : null,
    };
  } catch {
    logError("partner_manager_load_failed");
    return null;
  }
}

/** Every partner manager, active first, in rotation order. */
export async function listPartnerManagers(): Promise<PartnerManagerRow[]> {
  if (isDemoMode()) return [DEMO_MANAGER];
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("partner_managers")
      .select("id, profile_id, display_name, email, phone, booking_url, rotation_order, active, last_assigned_at")
      .order("active", { ascending: false })
      .order("rotation_order", { ascending: true });
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map(mapManager);
  } catch {
    logError("partner_manager_list_failed");
    return [];
  }
}

/**
 * Round-robin assignment through the `assign_partner_manager` RPC (service
 * role). Returns the manager id, or null when no active manager exists, the
 * partner already has one, or the call fails. No-op in demo mode.
 */
export async function assignPartnerManager(isoId: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("assign_partner_manager", { target_iso: isoId });
    if (error) throw error;
    return data ? String(data) : null;
  } catch {
    logError("partner_manager_assign_failed");
    return null;
  }
}
