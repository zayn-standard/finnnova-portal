import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { CreditorImportForm } from "@/components/phase3-forms";

export const metadata = { title: "Creditor desk" };

export default async function CreditorDeskPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">Creditor desk</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Funders and outreach</h1>
      <p className="mt-3 text-muted">
        The 45-funder directory is not seeded yet. Use the import path in
        `creditor_directory_imports` when that list is ready. Outreach unlocks
        after Zoom onboarding completions: e-sign, Reliant, Citadel, and
        outstanding documents.
      </p>
      {session.role === "admin" ? <CreditorImportForm /> : null}
      <ul className="mt-8 space-y-3">
        {store.creditors.map((creditor) => (
          <li key={creditor.id} className="rounded-sm border border-line bg-card p-4">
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
        <h2 className="font-serif text-2xl text-navy">Logged outreach</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.outreach.map((item) => (
            <li key={item.id}>{item.notes}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
