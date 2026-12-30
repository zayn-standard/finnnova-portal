import { redirect } from "next/navigation";
import Link from "next/link";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoMerchantSummaries } from "@/lib/data/supabase-portal";
import { loadIsoOnboarding, destinationForIsoSession } from "@/lib/data/iso-onboarding";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { loadIsoGame } from "@/lib/data/iso-game";
import { IsoGamePanel } from "@/components/iso-game-panel";
import { IsoSpiffPanel } from "@/components/iso-spiff-panel";
import { syncIsoSpiffs } from "@/lib/data/iso-spiffs";
import { isDemoMode } from "@/lib/supabase/env";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { EmptyState } from "@/components/ui";
import { ISO_NAV } from "@/lib/portal-nav";
import { SITE_URL } from "@/lib/marketing/site";
import { referralQrDataUrl } from "@/lib/iso/qr";

export const metadata = { title: "ISO dashboard" };

export default async function IsoDashboardPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  if (session.role === "iso") {
    const next = await destinationForIsoSession(session.isoId);
    if (next !== "/iso/dashboard") {
      redirect(next);
    }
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
  const spiffs = await syncIsoSpiffs(game?.isoId ?? session.isoId ?? "");
  const iso = await loadIsoOnboarding(session.isoId);
  const store = await getPhase2Store();
  const commissions = store.commissions.filter((entry) => !session.isoId || entry.isoId === session.isoId);
  const earned = commissions.reduce((sum, entry) => sum + entry.amount, 0);
  const paid = store.payouts
    .filter((payout) => !session.isoId || payout.isoId === session.isoId)
    .reduce((sum, payout) => sum + payout.amount, 0);
  const pending = Math.max(0, earned - paid);
  const enrolled = summaries.filter((merchant) => merchant.stage === "active").length;
  const referralUrl = iso ? `${SITE_URL}/r/${iso.referralCode}` : null;
  const qr = referralUrl && iso?.agreementOnFile && iso.status === "active" ? await referralQrDataUrl(referralUrl) : null;
  const payoutReady = Boolean(iso?.w9OnFile && iso?.achOnFile);

  return (
    <PortalShell
      eyebrow="ISO portal"
      title="Partner dashboard"
      description="Deal counts, commissions, payout readiness, and your referral link. Bank details, debt schedules, recordings, and identity documents stay hidden."
      nav={ISO_NAV}
    >
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs uppercase text-muted">Deals submitted</p>
          <p className="mt-1 text-2xl text-navy">{summaries.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs uppercase text-muted">Active files</p>
          <p className="mt-1 text-2xl text-navy">{enrolled}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs uppercase text-muted">Commission earned</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(earned)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs uppercase text-muted">Next payout</p>
          <p className="mt-1 text-2xl text-navy">{formatUsd(pending)}</p>
        </div>
      </div>

      {iso ? (
        <section className="mt-6 rounded-2xl border border-line bg-card p-5">
          <h2 className="text-xl font-semibold">Documents</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>Agreement: {iso.agreementOnFile ? "On file" : "Needed"}</li>
            <li>W-9: {iso.w9OnFile ? "On file" : "Needed before the first payout"}</li>
            <li>ACH: {iso.achOnFile ? "On file" : "Needed before the first payout"}</li>
          </ul>
          {!payoutReady ? (
            <p className="mt-3 text-sm text-muted">Payouts stay blocked until the W-9 and ACH details are on file.</p>
          ) : null}
        </section>
      ) : null}

      {referralUrl ? (
        <section className="mt-6 rounded-2xl border border-line bg-card p-5">
          <h2 className="text-xl font-semibold">Referral link</h2>
          <p className="mt-2 text-sm">{referralUrl}</p>
          {qr ? (
            // Data URL QR codes are generated on the server for this partner.
            // eslint-disable-next-line @next/next/no-img-element
            <img className="mt-4 h-40 w-40" src={qr} alt="Referral QR code" />
          ) : (
            <p className="mt-3 text-sm text-muted">The referral link turns on after the agreement is signed.</p>
          )}
          <div className="mt-4">
            <Link className="rounded-md bg-emerald px-4 py-2 text-sm font-semibold text-white" href="/iso/deals/new">
              Submit a deal
            </Link>
          </div>
        </section>
      ) : null}

      {spiffs ? <IsoSpiffPanel spiffs={spiffs} /> : null}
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
      <ul className="mt-6 space-y-3">
        {summaries.length === 0 ? (
          <li>
            <EmptyState title="No referred merchants yet" body="Submit a deal or share the referral link to tag a new file to this ISO." />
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
