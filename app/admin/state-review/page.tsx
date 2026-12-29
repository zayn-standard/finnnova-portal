import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Awaiting state approval" };

export default async function StateReviewPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") redirect("/login");
  let rows: Array<{ id: string; legal_business_name: string; business_state: string | null; owner_state: string | null }> = [];
  if (!isDemoMode()) {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("merchants")
      .select("id, legal_business_name, business_state, owner_state")
      .eq("state_gate_status", "awaiting_state_approval")
      .order("created_at", { ascending: false });
    rows = data ?? [];
  }
  return (
    <PortalShell eyebrow="Admin" title="Awaiting state approval" nav={ADMIN_NAV} idleMinutes={30}>
      {rows.length === 0 ? <p>No leads are waiting on state approval.</p> : null}
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-line bg-card p-4 text-sm">
            {row.legal_business_name} · business {row.business_state} · owner {row.owner_state} · awaiting state approval
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
