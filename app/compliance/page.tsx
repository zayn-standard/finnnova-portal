import { redirect } from "next/navigation";
import { ComplaintForm, OfferActions, RetentionForm } from "@/components/phase3-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";

export const metadata = { title: "Compliance" };

export default async function CompliancePage() {
  const session = await getPortalSession();
  if (!session || !["compliance", "admin"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-12">
      <h1 className="font-serif text-4xl text-navy">Compliance review</h1>
      <p className="text-muted">
        Read-only across files, with complaint clocks and retention flags. Consent
        records cannot be edited here.
      </p>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Merchant files</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.merchants.map((merchant) => (
            <li key={merchant.id}>
              {merchant.legalName} · {merchant.enrollmentStatus}
              {merchant.legalHold ? " · legal hold" : ""}
              {merchant.pendingLawsuit ? " · pending lawsuit" : ""}
              {merchant.otherProgramEnrolled ? " · other program flagged" : ""}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Complaints</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.complaints.map((complaint) => (
            <li key={complaint.id}>
              {complaint.channel} · {complaint.concern} · Reliant notice due{" "}
              {complaint.reliantNoticeDueAt?.slice(0, 10) ?? "unset"}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Presented offers</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {store.merchants.flatMap((merchant) =>
            merchant.debts.flatMap((debt) =>
              debt.offers.map((offer) => (
                <li key={offer.id}>
                  {merchant.legalName} · {debt.funder} · {formatUsd(offer.offeredAmount)} · {offer.status}
                  <OfferActions merchantId={merchant.id} offerId={offer.id} role={session.role} />
                </li>
              )),
            ),
          )}
        </ul>
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Open alerts</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.alerts.map((alert) => (
            <li key={alert.id}>{alert.message}</li>
          ))}
        </ul>
      </section>
      <ComplaintForm />
      {store.merchants[0] ? <RetentionForm merchantId={store.merchants[0].id} /> : null}
    </main>
  );
}
