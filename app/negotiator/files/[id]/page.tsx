import { redirect } from "next/navigation";
import { LegalEventForm, OfferActions, OfferForm, OutreachForm } from "@/components/phase3-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { outreachUnlockedAfterEnrollment } from "@/lib/enrollment/steps";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { NEGOTIATOR_NAV } from "@/lib/portal-nav";

export default async function NegotiatorFilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getPortalSession();
  if (!session || !["negotiator", "admin"].includes(session.role)) {
    redirect("/login");
  }
  const { id } = await params;
  const store = await getPhase2Store();
  const merchant = store.merchants.find((item) => item.id === id);
  if (!merchant) {
    redirect("/negotiator");
  }
  if (session.role === "negotiator" && merchant.assignedNegotiatorId !== session.userId) {
    redirect("/negotiator");
  }

  return (
    <PortalShell
      eyebrow="Negotiator"
      title={merchant.legalName}
      description={`Available settlement funds ${formatUsd(merchant.settlementAvailable)}`}
      nav={NEGOTIATOR_NAV}
    >
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Debts</h2>
        <ul className="mt-3 space-y-4 text-sm">
          {merchant.debts.map((debt) => (
            <li key={debt.id}>
              <p>
                {debt.funder} · {formatUsd(debt.originalBalance)} · {debt.status}
              </p>
              {debt.offers.map((offer) => (
                <div key={offer.id} className="mt-2">
                  <p className="text-muted">
                    Offer {formatUsd(offer.offeredAmount)} · {offer.status}
                  </p>
                  <OfferActions
                    merchantId={merchant.id}
                    offerId={offer.id}
                    role={session.role}
                    status={offer.status}
                  />
                </div>
              ))}
              <OfferForm merchantId={merchant.id} debtId={debt.id} />
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Payment history</h2>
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
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Outreach log</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.outreach.filter((item) => item.merchantId === merchant.id).length === 0 ? (
            <li>No outreach logged yet.</li>
          ) : null}
          {store.outreach
            .filter((item) => item.merchantId === merchant.id)
            .map((item) => (
              <li key={item.id}>
                {item.channel} · {item.outcome || "no outcome"} · {item.notes}
                {item.nextFollowUp ? ` · follow up ${item.nextFollowUp}` : ""}
              </li>
            ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Legal events</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.legalEvents.filter((item) => item.merchantId === merchant.id).length === 0 ? (
            <li>No legal events logged.</li>
          ) : null}
          {store.legalEvents
            .filter((item) => item.merchantId === merchant.id)
            .map((item) => (
              <li key={item.id}>
                {item.eventType} · {item.status}
                {item.answerDeadline ? ` · answer by ${item.answerDeadline}` : ""}
              </li>
            ))}
        </ul>
      </section>
      <OutreachForm
        merchantId={merchant.id}
        unlocked={outreachUnlockedAfterEnrollment(merchant.completedSteps)}
      />
      <LegalEventForm merchantId={merchant.id} />
      <p className="text-sm text-muted">
        Settlement acceptance stays blocked until the merchant approves in writing,
        admin or compliance approves, and available funds cover the offer.
      </p>
    </PortalShell>
  );
}
