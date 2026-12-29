import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";

export const metadata = { title: "Staff dashboard" };

export default async function StaffDashboardPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">Staff</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Merchant upkeep</h1>
      <p className="mt-3 text-muted">
        Signed in as {session.fullName}. Staff can complete enrollment on a
        merchant&apos;s behalf and manage the weekly ledger after activation.
      </p>
      <p className="mt-4 text-sm">
        <Link href="/staff/creditors" className="text-navy underline">
          Creditor desk
        </Link>
        {session.role === "admin" ? (
          <>
            {" · "}
            <Link href="/admin/commissions" className="text-navy underline">
              Commissions
            </Link>
            {" · "}
            <Link href="/admin/overrides" className="text-navy underline">
              Qualification overrides
            </Link>
            {" · "}
            <Link href="/admin/isos" className="text-navy underline">
              ISO rates
            </Link>
            {" · "}
            <Link href="/admin/iso-game" className="text-navy underline">
              ISO game
            </Link>
            {" · "}
            <Link href="/admin/program" className="text-navy underline">
              Program settings
            </Link>
          </>
        ) : null}
      </p>
      <div className="mt-8 grid gap-4">
        {store.merchants.map((merchant) => (
          <Link
            key={merchant.id}
            href={`/staff/merchants/${merchant.id}`}
            className="rounded-sm border border-line bg-card p-5 hover:border-navy"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl text-navy">{merchant.legalName}</h2>
                <p className="text-sm text-muted capitalize">{merchant.enrollmentStatus}</p>
              </div>
              <div className="text-right text-sm">
                <p>Fee remaining {formatUsd(merchant.programFee - merchant.feeCollected)}</p>
                <p>Settlement available {formatUsd(merchant.settlementAvailable)}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {store.alerts.filter((alert) => alert.status === "open").length ? (
        <section className="mt-8 rounded-sm border border-line bg-card p-5">
          <h2 className="font-serif text-xl text-navy">Missed-payment alerts</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {store.alerts.map((alert) => (
              <li key={alert.id}>{alert.message}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
