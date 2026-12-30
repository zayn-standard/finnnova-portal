import { redirect } from "next/navigation";
import { AdminOverrideDesk } from "@/components/admin-override-desk";
import { getPortalSession } from "@/lib/auth/session";
import { listDeclinedSessions } from "@/lib/data/qualification";
import { isDemoMode } from "@/lib/supabase/env";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = {
  title: "Admin overrides",
};

export default async function AdminOverridesPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const files = await listDeclinedSessions();
  const demoMode = isDemoMode();

  return (
    <PortalShell
      eyebrow="Admin"
      title="Qualification overrides"
      description="A declined file stays declined. Only an admin can override, and the override requires a written reason. The admin name, time, and reason are written to the append-only audit log."
      nav={ADMIN_NAV}
    >
      {demoMode ? (
        <p className="mt-4 rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">
          Local storage is on because Supabase is not configured. Start a local
          admin session to use the override path. Production overrides
          require an authenticated admin.
        </p>
      ) : null}
      <div className="mt-8">
        <AdminOverrideDesk
          demoMode={demoMode}
          files={files.map((file) => ({
            id: file.id,
            merchantLabel: file.form.legalBusinessName || "Declined merchant",
            declineReasons: file.decision.declineReasons,
            overrideReason: file.override?.reason ?? null,
          }))}
        />
      </div>
    </PortalShell>
  );
}
