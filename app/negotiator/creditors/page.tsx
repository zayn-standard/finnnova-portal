import { redirect } from "next/navigation";
import { CreditorImportForm } from "@/components/phase3-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";

export const metadata = { title: "Creditor directory" };

export default async function NegotiatorCreditorsPage() {
  const session = await getPortalSession();
  if (!session || !["negotiator", "admin", "staff", "compliance"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-serif text-4xl text-navy">Creditor directory</h1>
      <p className="mt-3 text-muted">
        Contacts carry department, phone, email, address, portal URL, source URL,
        and last verified date. The 45-funder file is imported here when it arrives.
      </p>
      {["admin", "negotiator"].includes(session.role) ? <CreditorImportForm /> : null}
      <ul className="mt-8 space-y-3">
        {store.creditors.map((creditor) => (
          <li key={creditor.id} className="rounded-sm border border-line bg-card p-4">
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
    </main>
  );
}
