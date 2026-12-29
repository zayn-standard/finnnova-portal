import { redirect } from "next/navigation";
import { CreditorImportForm } from "@/components/phase3-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { PortalShell } from "@/components/portal-shell";
import { NEGOTIATOR_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Creditor directory" };

export default async function NegotiatorCreditorsPage() {
  const session = await getPortalSession();
  if (!session || !["negotiator", "admin", "staff", "compliance"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  return (
    <PortalShell
      eyebrow="Negotiator"
      title="Creditor directory"
      description="Contacts carry department, phone, email, address, portal URL, source URL, and last verified date. The 45-funder file is imported here when it arrives."
      nav={NEGOTIATOR_NAV}
    >
      {["admin", "negotiator"].includes(session.role) ? <CreditorImportForm /> : null}
      <ul className="mt-8 space-y-3">
        {store.creditors.map((creditor) => (
          <li key={creditor.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="font-medium text-navy">{creditor.legalName}</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {creditor.contacts.map((contact) => (
                <li key={contact.id}>
                  {contact.department}
                  {contact.phone ? ` · ${contact.phone}` : ""}
                  {contact.email ? ` · ${contact.email}` : ""}
                  {contact.sourceUrl ? ` · ${contact.sourceUrl}` : ""}
                  {contact.lastVerifiedAt ? ` · verified ${contact.lastVerifiedAt.slice(0, 10)}` : ""}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
