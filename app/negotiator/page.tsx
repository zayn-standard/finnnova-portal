import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { EmptyState } from "@/components/ui";
import { NEGOTIATOR_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Negotiator desk" };

export default async function NegotiatorDeskPage() {
  const session = await getPortalSession();
  if (!session || !["negotiator", "admin"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const files = store.merchants.filter((merchant) => {
    const assigned =
      session.role === "admin" || merchant.assignedNegotiatorId === session.userId;
    return (
      assigned &&
      merchant.debts.some((debt) =>
        ["in_negotiation", "offer_received", "lawsuit", "presented"].includes(debt.status) ||
        debt.status === "in_negotiation",
      )
    );
  });

  return (
    <PortalShell
      eyebrow="Negotiator"
      title="Assigned files"
      description="Only assigned debts in negotiation. No ISO commissions, IDs, or full bank numbers."
      nav={NEGOTIATOR_NAV}
    >
      <ul className="space-y-3">
        {files.length === 0 ? (
          <li>
            <EmptyState title="No assigned files in negotiation" body="Files appear here after outreach can start and a debt is assigned." />
          </li>
        ) : null}
        {files.map((merchant) => (
          <li key={merchant.id} className="rounded-2xl border border-line bg-card p-4">
            <Link href={`/negotiator/files/${merchant.id}`} className="font-medium text-navy underline">
              {merchant.legalName}
            </Link>
            <p className="text-sm text-muted">
              Available settlement funds {formatUsd(merchant.settlementAvailable)}
            </p>
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
