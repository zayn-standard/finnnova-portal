import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding, destinationForIsoSession } from "@/lib/data/iso-onboarding";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { loadIsoGame } from "@/lib/data/iso-game";
import { syncIsoSpiffs } from "@/lib/data/iso-spiffs";
import { floorStats, loadIsoFiles, loadIsoMoney } from "@/lib/data/iso-files";
import { IsoShell } from "@/components/iso-shell";
import { IsoFloorBoard, IsoFloorGames } from "@/components/iso-floor";
import { IsoSpiffPanel } from "@/components/iso-spiff-panel";
import { SITE_URL } from "@/lib/marketing/site";
import { referralQrDataUrl } from "@/lib/iso/qr";

export const metadata = { title: "Partner floor" };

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
  const [files, money, progress, game, iso] = await Promise.all([
    loadIsoFiles(session.isoId),
    loadIsoMoney(session.isoId),
    loadIsoProgress(session.isoId),
    loadIsoGame(session.isoId),
    loadIsoOnboarding(session.isoId),
  ]);
  const spiffs = await syncIsoSpiffs(game?.isoId ?? session.isoId ?? "");
  const stats = floorStats(files, money);
  const referralUrl = iso ? `${SITE_URL}/r/${iso.referralCode}` : null;
  const qr = referralUrl && iso?.agreementOnFile && iso.status === "active" ? await referralQrDataUrl(referralUrl) : null;
  const level = game ? { name: game.levelName, rate: game.commissionRate } : iso ? { name: "Partner", rate: iso.commissionRate } : null;

  return (
    <IsoShell
      eyebrow="Partner floor"
      title={iso ? `Welcome back, ${iso.legalName}` : "Partner floor"}
      description="Your level, your meters, your table. Files, deal structure, and payouts each have their own place in the rail."
      level={level}
    >
      <IsoFloorBoard
        game={game}
        stats={stats}
        referralUrl={referralUrl}
        qr={qr}
        readiness={iso ? { agreement: iso.agreementOnFile, w9: iso.w9OnFile, ach: iso.achOnFile } : null}
      />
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
              Product training is required before a level-up applies. Finish the quiz under Resources.
            </p>
          ) : null}
        </div>
      ) : null}
      {spiffs ? <IsoSpiffPanel spiffs={spiffs} /> : null}
      {game ? <IsoFloorGames game={game} files={files} /> : null}
    </IsoShell>
  );
}
