import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoMerchantSummaries } from "@/lib/data/supabase-portal";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { isDemoMode } from "@/lib/supabase/env";
import { formatPercent, formatUsd } from "@/lib/format";

export const metadata = { title: "ISO dashboard" };

export default async function IsoDashboardPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const summaries = isDemoMode()
    ? (await getPhase2Store()).merchants
        .filter((merchant) => !session.isoId || merchant.isoId === session.isoId)
        .map((merchant) => ({
          id: merchant.id,
          business_name: merchant.legalName,
          stage: merchant.enrollmentStatus,
          enrolled_debt: merchant.enrolledDebt,
          program_fee: merchant.programFee,
        }))
    : await loadIsoMerchantSummaries();
  const progress = await loadIsoProgress(session.isoId);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">ISO portal</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Referred merchants</h1>
      <p className="mt-3 text-muted">
        Status only. This view does not show extra merchant PII.
      </p>
      {progress ? (
        <section className="mt-6 rounded-sm border border-line bg-card p-5">
          <p className="text-sm text-muted">Current commission rate</p>
          <p className="mt-1 text-2xl text-navy">{formatPercent(progress.commissionRate)}</p>
          <p className="mt-2 text-sm text-navy">{progress.progressLabel}</p>
          {progress.held ? (
            <p className="mt-1 text-sm text-muted">
              Tier is holding after a drop in active enrollments
              {progress.tierHeldUntil ? ` until ${progress.tierHeldUntil.slice(0, 10)}` : ""}.
            </p>
          ) : null}
          {!progress.trainingCompleted ? (
            <p className="mt-1 text-sm text-muted">
              Product training is required before a level-up applies. Complete the quiz in ISO resources.
            </p>
          ) : null}
        </section>
      ) : null}
      <ul className="mt-8 space-y-3">
        {summaries.map((merchant) => (
          <li key={merchant.id} className="rounded-sm border border-line bg-card p-4">
            <p className="font-medium text-navy">{merchant.business_name}</p>
            <p className="text-sm capitalize text-muted">{merchant.stage}</p>
            <p className="text-sm text-muted">
              Enrolled debt {formatUsd(Number(merchant.enrolled_debt || 0))}
              {merchant.program_fee != null ? ` · program fee ${formatUsd(Number(merchant.program_fee))}` : ""}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex gap-4 text-sm">
        <Link href="/iso/commissions" className="text-navy underline">
          Commissions
        </Link>
        <Link href="/iso/statements" className="text-navy underline">
          Monthly statement
        </Link>
        <Link href="/iso/resources" className="text-navy underline">
          Resources
        </Link>
        <Link href="/iso/files" className="text-navy underline">
          Files
        </Link>
      </div>
    </main>
  );
}
