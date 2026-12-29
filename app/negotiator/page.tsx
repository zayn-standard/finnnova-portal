import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";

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
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">Negotiator</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Assigned files</h1>
      <p className="mt-3 text-muted">
        Only assigned debts in negotiation. No ISO commissions, IDs, or full bank numbers.
      </p>
      <ul className="mt-8 space-y-3">
        {files.length === 0 ? (
          <li className="text-sm text-muted">No assigned files are in negotiation.</li>
        ) : null}
        {files.map((merchant) => (
          <li key={merchant.id} className="rounded-sm border border-line bg-card p-4">
            <Link href={`/negotiator/files/${merchant.id}`} className="font-medium text-navy underline">
              {merchant.legalName}
            </Link>
            <p className="text-sm text-muted">
              Available settlement funds {formatUsd(merchant.settlementAvailable)}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm">
        <Link href="/negotiator/creditors" className="text-navy underline">
          Creditor directory
        </Link>
      </p>
    </main>
  );
}
