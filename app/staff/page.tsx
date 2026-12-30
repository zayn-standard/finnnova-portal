import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { EmptyState } from "@/components/ui";

export const metadata = { title: "Staff dashboard" };

export default async function StaffDashboardPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();

  return (
    <PortalShell
      eyebrow="Staff"
      title="Merchant upkeep"
      description={`Signed in as ${session.fullName}. Staff can complete enrollment on a merchant's behalf and manage the weekly ledger after activation.`}
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
    >
      <div className="grid gap-4">
        {store.merchants.length === 0 ? (
          <EmptyState title="No merchant files yet" body="Qualified files appear here after intake and enrollment begins." />
        ) : null}
        {store.merchants.map((merchant) => (
          <Link
            key={merchant.id}
            href={`/staff/merchants/${merchant.id}`}
            className="border border-line bg-card p-5 hover:border-ink"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words text-ink">{merchant.legalName}</h2>
                <p className="text-sm text-muted capitalize">{merchant.enrollmentStatus}</p>
              </div>
              <div className="text-sm sm:text-right">
                <p>Fee remaining {formatUsd(merchant.programFee - merchant.feeCollected)}</p>
                <p>Settlement available {formatUsd(merchant.settlementAvailable)}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {store.alerts.filter((alert) => alert.status === "open").length ? (
        <section className="mt-8 border border-line bg-card p-5">
          <h2 className="text-xl font-semibold text-ink">Missed-payment alerts</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {store.alerts.map((alert) => (
              <li key={alert.id}>{alert.message}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </PortalShell>
  );
}
