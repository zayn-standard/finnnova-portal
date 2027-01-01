import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding, destinationForIsoSession } from "@/lib/data/iso-onboarding";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { loadIsoGame } from "@/lib/data/iso-game";
import { syncIsoSpiffs } from "@/lib/data/iso-spiffs";
import { floorStats, loadIsoFiles, loadIsoMoney } from "@/lib/data/iso-files";
import { loadPartnerManagerForIso } from "@/lib/data/partner-managers";
import { loadPartnerCallCard } from "@/lib/data/partner-mail";
import { IsoWeeklyCallCard } from "@/components/iso-call-card";
import { isoPayoutTodos } from "@/lib/iso/onboarding";
import { IsoShell } from "@/components/iso-shell";
import { IsoFloorBoard, IsoLatestDeals, IsoPartnerManagerCard, IsoTierCard } from "@/components/iso-floor";
import { IsoSpiffPanel } from "@/components/iso-spiff-panel";
import { IsoTour } from "@/components/iso-tour";
import { SITE_URL } from "@/lib/marketing/site";
import { referralQrDataUrl } from "@/lib/iso/qr";
import { foundingWelcomeLines, isFoundingRate } from "@/lib/partners/welcome";

export const metadata = { title: "Home" };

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
  const [files, money, progress, game, iso, manager, callCard] = await Promise.all([
    loadIsoFiles(session.isoId),
    loadIsoMoney(session.isoId),
    loadIsoProgress(session.isoId),
    loadIsoGame(session.isoId),
    loadIsoOnboarding(session.isoId),
    loadPartnerManagerForIso(session.isoId),
    loadPartnerCallCard(),
  ]);
  const spiffs = await syncIsoSpiffs(game?.isoId ?? session.isoId ?? "");
  const stats = floorStats(files, money);
  const referralUrl = iso ? `${SITE_URL}/r/${iso.referralCode}` : null;
  const qr = referralUrl && iso?.agreementOnFile && iso.status === "active" ? await referralQrDataUrl(referralUrl) : null;
  const level = game ? { name: game.levelName, rate: game.commissionRate } : iso ? { name: "Partner", rate: iso.commissionRate } : null;
  const setupTodos = iso ? isoPayoutTodos(iso) : [];
  const showTour = session.role === "iso" && Boolean(iso) && iso?.tourSeenAt == null;
  // The founding note stays on Home until the first deal is in.
  const welcome =
    session.role === "iso" && iso && iso.agreementOnFile && !iso.firstDealAt && isFoundingRate(iso.commissionRate)
      ? foundingWelcomeLines(iso.displayName || iso.legalName, iso.commissionRate)
      : null;

  return (
    <IsoShell
      eyebrow="Home"
      title={iso ? `Welcome back, ${iso.legalName}` : "Partner floor"}
      description="Everything you need to send a deal and see where it stands."
      level={level}
      partnerName={iso?.legalName}
    >
      {showTour ? <IsoTour /> : null}
      {welcome ? (
        <section className="felt rounded-3xl p-6 text-white">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">Founding partner</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">{welcome[0]}</h2>
          {welcome.slice(1).map((line) => (
            <p key={line} className="mt-2 text-sm leading-6 text-white/80">
              {line}
            </p>
          ))}
        </section>
      ) : null}
      <IsoFloorBoard game={game} stats={stats} referralUrl={referralUrl} qr={qr} setupTodos={setupTodos} />
      <IsoLatestDeals files={files} />
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div className="space-y-5">
          <IsoPartnerManagerCard manager={manager} />
          <IsoWeeklyCallCard card={callCard} />
        </div>
        <IsoTierCard game={game} fallbackActive={stats.active} />
      </div>
      {progress && (progress.held || !progress.trainingCompleted) ? (
        <div className="rounded-2xl border border-coin/50 bg-amber-50 px-5 py-4 text-sm text-ink">
          {progress.held ? (
            <p>
              Your tier is holding after a drop in active enrollments
              {progress.tierHeldUntil ? ` until ${progress.tierHeldUntil.slice(0, 10)}` : ""}.
            </p>
          ) : null}
          {!progress.trainingCompleted ? (
            <p className={progress.held ? "mt-1" : ""}>
              Product training is required before a level-up applies. Finish the quiz under Tools.
            </p>
          ) : null}
        </div>
      ) : null}
      {spiffs ? <IsoSpiffPanel spiffs={spiffs} /> : null}
    </IsoShell>
  );
}
