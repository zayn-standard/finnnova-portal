import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";
import { PayoutForm } from "@/components/payout-form";

export const metadata = { title: "Admin commissions" };

export default async function AdminCommissionsPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const earned = store.commissions.reduce((sum, entry) => sum + entry.amount, 0);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-serif text-4xl text-navy">Commission ledger</h1>
      <p className="mt-3 text-muted">
        Commissions accrue when FinNova fees are collected from cleared payments
        and reverse when a payment is returned.
      </p>
      <p className="mt-6 text-2xl text-navy">{formatUsd(earned)} earned</p>
      <ul className="mt-6 space-y-2 text-sm">
        {store.commissions.map((entry) => (
          <li key={entry.id} className="rounded-sm border border-line bg-card p-3">
            {entry.occurredAt.slice(0, 10)} · {entry.entryType} · {formatUsd(entry.amount)}
          </li>
        ))}
      </ul>
      <PayoutForm />
      <ul className="mt-6 space-y-2 text-sm">
        {store.payouts.map((payout) => (
          <li key={payout.id}>
            Paid {formatUsd(payout.amount)} on {payout.paidAt} · {payout.reference}
          </li>
        ))}
      </ul>
    </main>
  );
}
