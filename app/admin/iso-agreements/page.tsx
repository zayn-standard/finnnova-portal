import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "ISO agreements" };

export default async function AdminIsoAgreementsPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") redirect("/login");
  const versions = isDemoMode()
    ? []
    : ((await createAdminClient().from("iso_agreement_versions").select("id, version, title, active, effective_at, retired_at").order("effective_at", { ascending: false })).data ?? []);
  return (
    <PortalShell eyebrow="Admin" title="ISO agreement versions" description="Versions come from migrations. This screen is read-only." nav={ADMIN_NAV}>
      {versions.length === 0 ? (
        <p className="text-sm text-muted">{isDemoMode() ? "Agreement versions load from the hosted database." : "No agreement versions on this database yet."}</p>
      ) : null}
      <ul className="space-y-3">
        {versions.map((version) => (
          <li key={version.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="font-medium">{version.title} · {version.version}</p>
            <p className="text-sm text-muted">{version.active ? "Active" : "Retired"} · {String(version.effective_at).slice(0, 10)}</p>
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
