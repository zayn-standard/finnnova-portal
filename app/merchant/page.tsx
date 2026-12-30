import { redirect } from "next/navigation";
import { EnrollmentTracker } from "@/components/enrollment-tracker";
import { CancellationForm, ComplaintForm, DocumentUploadForm, OfferActions } from "@/components/phase3-forms";
import { VideoEmbed } from "@/components/video-embed";
import { getPortalSession } from "@/lib/auth/session";
import { getMerchantFile, getPhase2Store } from "@/lib/data/phase2-store";
import { loadSiteVideo } from "@/lib/data/site-videos";
import { loadWireStepPosition } from "@/lib/data/config";
import { loadRenderedDisclosure } from "@/lib/enrollment/load-disclosure";
import { ENROLLMENT_STEPS } from "@/lib/enrollment/steps";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { MerchantHero } from "@/components/merchant-hero";
import { EsignEnvelopeList } from "@/components/esign-envelope-list";
import { stageLabel } from "@/lib/iso/stages";

export const metadata = { title: "Your file" };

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
  const [wirePosition, disclosureBody, welcomeVideo] = await Promise.all([
    loadWireStepPosition(),
    loadRenderedDisclosure(),
    loadSiteVideo("merchant_welcome"),
  ]);
  const payments = store.payments.filter((payment) => payment.merchantId === merchant.id).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  const next = payments.find((payment) => payment.status === "scheduled") ?? null;
  const offers = merchant.debts.flatMap((debt) => debt.offers.filter((offer) => offer.status !== "draft").map((offer) => ({ debt, offer })));
  const complaints = store.complaints.filter((complaint) => complaint.merchantId === merchant.id);
  const nav = [
    { href: "#enrollment", label: "Enrollment steps" },
    { href: "#documents", label: "Documents" },
    { href: "#offers", label: "Offers" },
    { href: "#ledger", label: "Payments" },
    { href: "#help", label: "Help and concerns" },
  ];

  return (
    <PortalShell
      eyebrow="Merchant portal"
      brand="Your file"
      title={merchant.legalName}
      description="Your enrollment steps, documents, settlement offers, and weekly payments, all in one place."
      nav={nav}
      badge={{ label: "Status", value: stageLabel(merchant.enrollmentStatus), note: `${merchant.completedSteps.length} of ${ENROLLMENT_STEPS.length} steps done` }}
      action={null}
    >
      <MerchantHero
        stage={merchant.enrollmentStatus}
        enrolledDebt={merchant.enrolledDebt}
        programFee={merchant.programFee}
        feeCollected={merchant.feeCollected}
        weeklyPayment={merchant.programWeeklyPayment ?? merchant.weeklyPayment}
        settlementAvailable={merchant.settlementAvailable}
        nextPayment={next ? { date: next.scheduledFor, amount: next.amount } : null}
        stepsDone={merchant.completedSteps.length}
        stepsTotal={ENROLLMENT_STEPS.length}
      />
      {welcomeVideo ? (
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Welcome</h2>
          <VideoEmbed url={welcomeVideo} title="Merchant welcome" />
        </section>
      ) : null}
      <section id="enrollment" className="min-w-0 rounded-3xl border border-line bg-card p-6">
        <h2 className="text-xl font-semibold tracking-tight text-ink">Enrollment steps</h2>
        <p className="mt-1 text-sm text-muted">Each step unlocks the next. The first payment is the first scheduled deposit into the Reliant account after signing.</p>
        <div className="mt-4">
          <EnrollmentTracker
            merchantId={merchant.id}
            completed={merchant.completedSteps}
            canAct
            role={session.role}
            disclosureBody={disclosureBody}
            wirePosition={wirePosition}
          />
        </div>
      </section>
      <div id="documents" className="grid gap-5 lg:grid-cols-2">
        <EsignEnvelopeList merchantId={merchant.id} />
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Upload a document</h2>
          <p className="mt-1 text-sm text-muted">Statements, notices, or anything the team asked for.</p>
          <DocumentUploadForm documentType="client_document" />
        </section>
      </div>
      <section id="offers" className="min-w-0 rounded-3xl border border-line bg-card p-6">
        <h2 className="text-xl font-semibold tracking-tight text-ink">Offers presented to you</h2>
        {offers.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            No offers yet. When a settlement offer is ready for your review, it appears here with the terms.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line text-sm">
            {offers.map(({ debt, offer }) => (
              <li key={offer.id} className="py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-ink">{debt.funder}</p>
                  <p>
                    <span className="coin-text text-lg font-semibold">{formatUsd(offer.offeredAmount)}</span>
                    <span className="ml-2 rounded-full bg-cream px-2.5 py-1 text-xs font-semibold capitalize text-ink">{offer.status}</span>
                  </p>
                </div>
                <OfferActions merchantId={merchant.id} offerId={offer.id} role={session.role} status={offer.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {merchant.enrollmentStatus === "active" ? (
        <section id="ledger" className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Weekly payments</h2>
            <p className="text-sm text-muted">Remaining fee {formatUsd(Math.max(0, merchant.programFee - merchant.feeCollected))}</p>
          </div>
          {payments.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Your schedule appears once the first draw is set.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead>
                  <tr className="text-xs tracking-[0.12em] text-muted uppercase">
                    <th className="py-2 font-semibold">Date</th>
                    <th className="text-right font-semibold">Amount</th>
                    <th className="text-right font-semibold">To the fee</th>
                    <th className="text-right font-semibold">To settlement</th>
                    <th className="text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-t border-line">
                      <td className="py-2.5 tabular-nums">{payment.scheduledFor}</td>
                      <td className="text-right tabular-nums">{formatUsd(payment.amount)}</td>
                      <td className="text-right tabular-nums text-muted">{payment.status === "cleared" ? formatUsd(payment.feeCollected) : "—"}</td>
                      <td className="text-right tabular-nums text-muted">{payment.status === "cleared" ? formatUsd(payment.settlementCredit) : "—"}</td>
                      <td className="text-right">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${payment.status === "cleared" ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : payment.status === "scheduled" ? "bg-sky-50 text-sky-800 ring-sky-200" : "bg-rose-50 text-rose-800 ring-rose-200"}`}>{payment.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
      <div id="help" className="grid gap-5 lg:grid-cols-2">
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Concerns</h2>
          {complaints.length === 0 ? (
            <p className="mt-1 text-sm text-muted">Nothing logged. If something is wrong, tell us here and it gets a response clock.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {complaints.map((complaint) => (
                <li key={complaint.id} className="py-2.5">
                  <p className="font-semibold text-ink">{complaint.concern}</p>
                  <p className="text-xs text-muted">
                    {complaint.channel} · {complaint.status}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <ComplaintForm merchantId={merchant.id} />
        </section>
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Leaving the program</h2>
          <p className="mt-1 text-sm text-muted">You can cancel at any time. Your settlement fund stays yours.</p>
          <CancellationForm merchantId={merchant.id} />
        </section>
      </div>
    </PortalShell>
  );
}
