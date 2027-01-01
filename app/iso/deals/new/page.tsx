import Link from "next/link";
import { redirect } from "next/navigation";
import { IsoDealForm } from "@/components/iso-onboarding-forms";
import { IsoEarningsCalculator } from "@/components/iso-earnings-calculator";
import { VideoEmbed } from "@/components/video-embed";
import { IsoShell } from "@/components/iso-shell";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadSiteVideo } from "@/lib/data/site-videos";
import { PROGRAM_FEE_RATE } from "@/lib/iso/earnings";

export const metadata = { title: "Structure a deal" };

const STEPS = [
  ["Submit", "You enter the business, the owner, and the unsecured debt total. The merchant gets a link to start."],
  ["Qualify", "The merchant answers the qualifier. FinNova reviews the file and the state rules."],
  ["Enroll", "Agreement, cost sheet, and the weekly draw are set with the merchant. The file goes active."],
  ["Collect", "Each cleared weekly payment collects part of the program fee. Your commission posts on that fee."],
] as const;

export default async function IsoDealPage() {
  const session = await getPortalSession();
  if (!session) redirect("/login?as=iso");
  if (session.role !== "iso" || !session.isoId) {
    // Staff and admin can open the page from the partner rail. The form itself
    // posts to the signed-in partner's account, so it only runs under a partner login.
    return (
      <IsoShell eyebrow="Structure a deal" title="Structure a deal" action={null} partnerName={session.fullName}>
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">This form belongs to a partner login</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
            A deal submitted here is credited to the partner who is signed in, so it only runs under a partner account. You are signed in as {session.role === "admin" ? "admin" : "staff"}. To try the form, sign in with a partner login. To see a partner&apos;s deals, open them under Partners on your desk.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/staff/partners" className="inline-flex items-center rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white">
              Partners
            </Link>
            <Link href="/iso/dashboard" className="inline-flex items-center rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink">
              Partner Home
            </Link>
          </div>
        </section>
      </IsoShell>
    );
  }
  const [iso, game, submitVideo] = await Promise.all([
    loadIsoOnboarding(session.isoId),
    loadIsoGame(session.isoId),
    loadSiteVideo("iso_submit_deal"),
  ]);
  if (!iso?.agreementOnFile) redirect("/iso/onboarding/agreement");
  const rate = game?.commissionRate ?? iso.commissionRate;
  return (
    <IsoShell
      eyebrow="Structure a deal"
      title="Structure a deal"
      description={`One product: business debt settlement for unsecured business debt. Minimum $50,000. Not available in WA, NJ, or PA. The program fee is ${Math.round(PROGRAM_FEE_RATE * 100)}% of enrolled debt and your commission is ${Math.round(rate * 100)}% of the fee as it is collected.`}
      level={game ? { name: game.levelName, rate } : { name: "Partner", rate }}
      action={null}
    >
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Submit the file</h2>
          <p className="mt-1 text-sm text-muted">Fill in what you know. The merchant finishes the rest from their link.</p>
          <div className="mt-5">
            <IsoDealForm />
          </div>
        </section>
        <div className="space-y-5">
          <section className="felt rounded-3xl p-6 text-white">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">Run the numbers</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">What this file pays you</h2>
            <p className="mt-1 text-sm text-white/70">Move the sliders. Illustration only, on your current rate. Commission posts only on fees that actually clear.</p>
            <IsoEarningsCalculator isoRate={rate} tone="dark" />
          </section>
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">How a file moves</h2>
            <ol className="mt-4 space-y-3">
              {STEPS.map(([title, body], index) => (
                <li key={title} className="flex gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-felt text-xs font-bold text-coin">{index + 1}</span>
                  <div>
                    <p className="font-semibold text-ink">{title}</p>
                    <p className="text-sm text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          {submitVideo ? (
            <section className="rounded-3xl border border-line bg-card p-6">
              <h2 className="text-xl font-semibold tracking-tight text-ink">Watch it done</h2>
              <VideoEmbed url={submitVideo} title="How to submit a deal" />
            </section>
          ) : null}
        </div>
      </div>
    </IsoShell>
  );
}
