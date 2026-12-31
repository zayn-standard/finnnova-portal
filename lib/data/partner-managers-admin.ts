import type { PartnerManagerRow } from "@/components/admin-partner-managers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";

/** Every partner manager with how many partners they hold. Admin only; the admin client bypasses RLS. */
export async function listPartnerManagersForAdmin(): Promise<PartnerManagerRow[]> {
  if (isDemoMode()) {
    return [
      {
        id: "11111111-1111-4111-8111-aaaaaaaaaaaa",
        displayName: "Kiana Reyes",
        email: "kiana@example.com",
        phone: "3055550122",
        bookingUrl: "https://calendly.com/example/kiana",
        rotationOrder: 1,
        active: true,
        partnerCount: 1,
        lastAssignedAt: null,
      },
    ];
  }
  try {
    const admin = createAdminClient();
    const [{ data: managers, error }, { data: counts }] = await Promise.all([
      admin
        .from("partner_managers")
        .select("id, display_name, email, phone, booking_url, rotation_order, active, last_assigned_at")
        .order("rotation_order", { ascending: true })
        .order("created_at", { ascending: true }),
      admin.from("isos").select("manager_id").not("manager_id", "is", null),
    ]);
    if (error) throw error;
    const countByManager = new Map<string, number>();
    for (const row of counts ?? []) {
      const key = (row as { manager_id: string | null }).manager_id;
      if (key) countByManager.set(key, (countByManager.get(key) ?? 0) + 1);
    }
    return (managers ?? []).map((row) => ({
      id: row.id as string,
      displayName: row.display_name as string,
      email: row.email as string,
      phone: (row.phone as string | null) ?? null,
      bookingUrl: (row.booking_url as string | null) ?? null,
      rotationOrder: Number(row.rotation_order ?? 100),
      active: Boolean(row.active),
      partnerCount: countByManager.get(row.id as string) ?? 0,
      lastAssignedAt: (row.last_assigned_at as string | null) ?? null,
    }));
  } catch {
    logError("partner_managers_list_failed");
    return [];
  }
}
