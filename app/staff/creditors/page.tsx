import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { CreditorImportForm } from "@/components/phase3-forms";
import { PortalShell } from "@/components/portal-shell";
import { STAFF_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Creditor desk" };

export default async function CreditorDeskPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  return (
    <PortalShell
      eyebrow="Creditor desk"
      title="Funders and outreach"
      description="The 45-funder directory is not seeded yet. Use the import path in creditor_directory_imports when that list is ready. Outreach unlocks after Zoom onboarding completions: e-sign, Reliant, Citadel, and outstanding documents."
      nav={STAFF_NAV}
    >
      {session.role === "admin" ? <CreditorImportForm /> : null}
      <ul className="mt-8 space-y-3">
        {store.creditors.map((creditor) => (
          <li key={creditor.id} className="rounded-2xl border border-line bg-card p-4">
            <p>{creditor.legalName}</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {creditor.contacts.map((contact) => (
                <li key={contact.id}>
                  {contact.department}
                  {contact.phone ? ` · ${contact.phone}` : ""}
                  {contact.email ? ` · ${contact.email}` : ""}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <section className="mt-8">
        <h2 className="font-semibold text-2xl text-navy">Logged outreach</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.outreach.map((item) => (
            <li key={item.id}>{item.notes}</li>
          ))}
        </ul>
      </section>
    </PortalShell>
  );
}
