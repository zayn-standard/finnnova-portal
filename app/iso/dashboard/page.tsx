import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoMerchantSummaries } from "@/lib/data/supabase-portal";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { loadIsoGame } from "@/lib/data/iso-game";
import { IsoGamePanel } from "@/components/iso-game-panel";
import { isDemoMode } from "@/lib/supabase/env";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { EmptyState } from "@/components/ui";
import { ISO_NAV } from "@/lib/portal-nav";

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
  const game = await loadIsoGame(session.isoId);

  return (
    <PortalShell
      eyebrow="ISO portal"
      title="Referred merchants"
      description="This view shows business name, stage, enrolled debt, and program fee. Bank details, debt schedules, recordings, and identity documents stay hidden."
      nav={ISO_NAV}
    >
      {game ? <IsoGamePanel game={game} /> : null}
      {progress && (progress.held || !progress.trainingCompleted) ? (
        <section className="mt-6 rounded-2xl border border-line bg-card p-5">
          {progress.held ? (
            <p className="text-sm text-muted">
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
      <ul className="space-y-3">
        {summaries.length === 0 ? (
          <li>
            <EmptyState title="No referred merchants yet" body="Active referral links will tag new files to this ISO." />
          </li>
        ) : null}
        {summaries.map((merchant) => (
          <li key={merchant.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="font-medium text-navy">{merchant.business_name}</p>
            <p className="text-sm capitalize text-muted">{merchant.stage}</p>
            <p className="text-sm text-muted">
              Enrolled debt {formatUsd(Number(merchant.enrolled_debt || 0))}
              {merchant.program_fee != null ? ` · program fee ${formatUsd(Number(merchant.program_fee))}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
