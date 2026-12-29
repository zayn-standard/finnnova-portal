import { redirect } from "next/navigation";
import { EnrollmentTracker } from "@/components/enrollment-tracker";
import { CancellationForm, ComplaintForm, DocumentUploadForm, OfferActions } from "@/components/phase3-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getMerchantFile, getPhase2Store } from "@/lib/data/phase2-store";
import { loadWireStepPosition } from "@/lib/data/config";
import { formatUsd } from "@/lib/format";

export const metadata = { title: "Merchant portal" };

export default async function MerchantPortalPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "merchant" || !session.merchantId) {
    redirect("/login");
  }
  const merchant = await getMerchantFile(session.merchantId);
  const store = await getPhase2Store();
  if (!merchant) {
    redirect("/login");
  }
  const wirePosition = await loadWireStepPosition();

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-12">
      <div>
        <p className="text-sm tracking-[0.18em] text-gold uppercase">Merchant</p>
        <h1 className="mt-2 font-serif text-4xl text-navy">{merchant.legalName}</h1>
        <p className="mt-2 capitalize text-muted">{merchant.enrollmentStatus}</p>
      </div>
      <EnrollmentTracker
        merchantId={merchant.id}
        completed={merchant.completedSteps}
        canAct
        role={session.role}
        wirePosition={wirePosition}
      />
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Documents</h2>
        <DocumentUploadForm documentType="client_document" />
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Offers presented to you</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {merchant.debts.every((debt) => debt.offers.every((offer) => offer.status === "draft")) ? (
            <li>No offers have been presented yet.</li>
          ) : null}
          {merchant.debts.flatMap((debt) =>
            debt.offers
              .filter((offer) => offer.status !== "draft")
              .map((offer) => (
                <li key={offer.id}>
                  {debt.funder} · {formatUsd(offer.offeredAmount)} · {offer.status}
                  <OfferActions
                    merchantId={merchant.id}
                    offerId={offer.id}
                    role={session.role}
                    status={offer.status}
                  />
                </li>
              )),
          )}
        </ul>
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Complaint log</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.complaints.filter((complaint) => complaint.merchantId === merchant.id).length === 0 ? (
            <li>No complaints logged.</li>
          ) : null}
          {store.complaints
            .filter((complaint) => complaint.merchantId === merchant.id)
            .map((complaint) => (
              <li key={complaint.id}>
                {complaint.channel} · {complaint.concern} · {complaint.status}
              </li>
            ))}
        </ul>
      </section>
      <ComplaintForm merchantId={merchant.id} />
      <CancellationForm merchantId={merchant.id} />
      {merchant.enrollmentStatus === "active" ? (
        <section className="rounded-sm border border-line bg-card p-5">
          <h2 className="font-serif text-2xl text-navy">Your ledger</h2>
          <p className="mt-2 text-sm">
            Remaining fee {formatUsd(merchant.programFee - merchant.feeCollected)}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {store.payments
              .filter((payment) => payment.merchantId === merchant.id)
              .map((payment) => (
                <li key={payment.id}>
                  {payment.scheduledFor} · {formatUsd(payment.amount)} · {payment.status}
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
