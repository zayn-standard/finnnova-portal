import { AdminOverrideDesk } from "@/components/admin-override-desk";
import { listDeclinedSessions } from "@/lib/data/qualification";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = {
  title: "Admin overrides",
};

export default async function AdminOverridesPage() {
  const files = await listDeclinedSessions();
  const demoMode = isDemoMode();

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">Admin</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Qualification overrides</h1>
      <p className="mt-3 text-muted">
        A declined file stays declined. Only an admin can override, and the
        override requires a written reason. Who, when, and why are written to the
        append-only audit log.
      </p>
      {demoMode ? (
        <p className="mt-4 rounded-sm border border-line bg-card px-4 py-3 text-sm text-muted">
          Local demo mode is on because Supabase is not configured. Start a demo
          admin session to exercise the override path. Production overrides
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
    </main>
  );
}
