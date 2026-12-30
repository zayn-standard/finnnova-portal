import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { STAFF_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Team commissions" };

export default async function TeamCommissionsPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  let rows: Array<{ id: string; commission_amount: number; iso_id: string }> = [];
  if (!isDemoMode()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("commission_ledger")
      .select("id, commission_amount, iso_id")
      .order("created_at", { ascending: false })
      .limit(100);
    rows = (data ?? []).map((row) => ({
      id: String(row.id),
      commission_amount: Number(row.commission_amount ?? 0),
      iso_id: String(row.iso_id),
    }));
  }
  return (
    <PortalShell
      eyebrow="Staff"
      title="Team commissions"
      description="Team leads see commissions for their own team. Bank details and program settings stay hidden."
      nav={STAFF_NAV}
      idleMinutes={30}
    >
      {rows.length === 0 ? <p>No commission rows are visible for this account.</p> : null}
      <ul className="space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-line bg-card p-3">
            {formatUsd(row.commission_amount)}
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
