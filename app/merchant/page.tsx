import { redirect } from "next/navigation";
import { EnrollmentTracker } from "@/components/enrollment-tracker";
import { getPortalSession } from "@/lib/auth/session";
import { getMerchantFile, getPhase2Store } from "@/lib/data/phase2-store";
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
      />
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
