import { redirect } from "next/navigation";
import { EnrollmentTracker } from "@/components/enrollment-tracker";
import { CancellationForm, ComplaintForm, DocumentUploadForm, OfferActions } from "@/components/phase3-forms";
import { VideoEmbed } from "@/components/video-embed";
import { getPortalSession } from "@/lib/auth/session";
import { getMerchantFile, getPhase2Store } from "@/lib/data/phase2-store";
import { loadSiteVideo } from "@/lib/data/site-videos";
import { loadWireStepPosition } from "@/lib/data/config";
import { loadRenderedDisclosure } from "@/lib/enrollment/load-disclosure";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { EmptyState } from "@/components/ui";
import { EsignEnvelopeList } from "@/components/esign-envelope-list";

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
  const disclosureBody = await loadRenderedDisclosure();
  const welcomeVideo = await loadSiteVideo("merchant_welcome");

  return (
    <PortalShell
      eyebrow="Merchant portal"
      title={merchant.legalName}
      description={`Enrollment status: ${merchant.enrollmentStatus}. This file holds documents, offers, complaints, and the weekly ledger.`}
    >
      <VideoEmbed url={welcomeVideo} title="Merchant welcome" />
      <EnrollmentTracker
        merchantId={merchant.id}
        completed={merchant.completedSteps}
        canAct
        role={session.role}
        disclosureBody={disclosureBody}
        wirePosition={wirePosition}
      />
      <EsignEnvelopeList merchantId={merchant.id} />
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Documents</h2>
        <DocumentUploadForm documentType="client_document" />
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Offers presented to you</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {merchant.debts.every((debt) => debt.offers.every((offer) => offer.status === "draft")) ? (
            <li>
              <EmptyState title="No offers yet" body="When a settlement offer is ready for your review, it will appear here." />
            </li>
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
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Complaint log</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.complaints.filter((complaint) => complaint.merchantId === merchant.id).length === 0 ? (
            <li>
              <EmptyState title="No complaints logged" body="If you need to record a concern, use the form below." />
            </li>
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
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold text-2xl text-navy">Your ledger</h2>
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
    </PortalShell>
  );
}
