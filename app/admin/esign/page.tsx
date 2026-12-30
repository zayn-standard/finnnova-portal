import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/portal-shell";
import { NewEnvelopeForm } from "@/components/esign-admin-forms";
import { EsignStatusPill } from "@/components/esign-status";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { ESIGN_SENDER_ROLES } from "@/lib/esign/guard";
import { listEnvelopes } from "@/lib/esign/service";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "E-sign" };
export const dynamic = "force-dynamic";

export default async function AdminEsignPage() {
  const session = await getPortalSession();
  if (!session || !(ESIGN_SENDER_ROLES as readonly string[]).includes(session.role)) redirect("/login");
  const demo = isDemoMode();
  const envelopes = demo ? [] : await listEnvelopes();
  const merchants = demo
    ? []
    : ((await createAdminClient().from("merchants").select("id, legal_business_name, owner_first_name, owner_last_name").order("created_at", { ascending: false }).limit(300)).data ?? []).map((m) => ({
        id: m.id as string,
        label: `${m.legal_business_name ?? "Merchant"} (${[m.owner_first_name, m.owner_last_name].filter(Boolean).join(" ")})`,
      }));
  return (
    <PortalShell eyebrow={session.role === "admin" ? "Admin" : "Staff"} title="E-sign" description="Send documents for electronic signature. Every open, signature, decline and download is logged with IP address and device, and the signed copy carries a certificate of completion." nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}>
      {demo ? <p className="rounded-lg border border-line bg-card p-4 text-sm text-muted">Connect Supabase to send documents for signature.</p> : null}
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold text-navy">New envelope</h2>
        <div className="mt-4"><NewEnvelopeForm merchants={merchants} /></div>
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold text-navy">Envelopes</h2>
        {envelopes.length ? (
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-card">
            {envelopes.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <Link href={`/admin/esign/${e.id}`} className="font-medium text-ink underline-offset-2 hover:underline">{e.title}</Link>
                  <p className="text-sm text-muted">
                    {e.signers.filter((s) => s.role === "signer").map((s) => `${s.name} (${s.status})`).join(", ") || "No signers"} · created {new Date(e.created_at).toLocaleDateString("en-US", { timeZone: "America/New_York" })}
                  </p>
                </div>
                <EsignStatusPill status={e.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">Nothing sent yet.</p>
        )}
      </section>
    </PortalShell>
  );
}
