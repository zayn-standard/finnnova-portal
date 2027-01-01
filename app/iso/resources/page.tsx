import Link from "next/link";
import { redirect } from "next/navigation";
import { IsoTrainingQuiz } from "@/components/admin-program-forms";
import { CopyButton } from "@/components/copy-button";
import { IsoReadyToCopy } from "@/components/iso-tools";
import { IsoShell } from "@/components/iso-shell";
import { VideoEmbed } from "@/components/video-embed";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadSiteVideo } from "@/lib/data/site-videos";
import {
  EMBED_SECTION,
  FIT_CHECKLIST,
  THREE_QUESTIONS,
  TOOLS_PAGE,
  TRAINING_VIDEOS,
  TRAINING_VIDEOS_EMPTY,
  embedSnippet,
  resolveToolsPartner,
} from "@/lib/iso/tools-copy";

export const metadata = { title: TOOLS_PAGE.title };

const CARD = "rounded-3xl border border-line bg-card p-6";
const HEADING = "text-xl font-semibold tracking-tight text-ink";
const EYEBROW = "text-[11px] font-semibold tracking-[0.18em] uppercase";

export default async function IsoResourcesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const [store, progress, game, iso, videoUrls] = await Promise.all([
    getPhase2Store(),
    loadIsoProgress(session.isoId),
    loadIsoGame(session.isoId),
    loadIsoOnboarding(session.isoId),
    Promise.all(TRAINING_VIDEOS.map((video) => loadSiteVideo(video.slot))),
  ]);
  const partner = resolveToolsPartner(iso, { fullName: session.fullName, email: session.email });
  const videos = TRAINING_VIDEOS.map((video, index) => ({ ...video, url: videoUrls[index] })).filter((video) => video.url);
  const snippet = partner.referralCode ? embedSnippet(partner.referralCode) : null;

  return (
    <IsoShell
      eyebrow="Tools"
      title={TOOLS_PAGE.title}
      description={TOOLS_PAGE.description}
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      <div className="grid gap-5 lg:grid-cols-2">
        {/* 1. Who's a fit */}
        <section className={CARD}>
          <p className={`${EYEBROW} text-emerald`}>Who&apos;s a fit</p>
          <h2 className={`mt-1 ${HEADING}`}>Know it in one conversation</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-semibold text-ink">{FIT_CHECKLIST.fit.heading}</p>
              <ul className="mt-2 space-y-2 text-sm text-ink">
                {FIT_CHECKLIST.fit.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">{FIT_CHECKLIST.notFit.heading}</p>
              <ul className="mt-2 space-y-2 text-sm text-muted">
                {FIT_CHECKLIST.notFit.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-5 rounded-2xl bg-cream p-4">
            <p className="text-sm font-semibold text-ink">{FIT_CHECKLIST.sendUs.heading}</p>
            <p className="mt-1 text-sm text-ink">{FIT_CHECKLIST.sendUs.items.join(", ")}.</p>
            <p className="mt-1 text-sm text-muted">{FIT_CHECKLIST.sendUs.closing}</p>
          </div>
          <p className="mt-5 border-t border-line pt-4 text-sm font-medium text-danger">{FIT_CHECKLIST.note}</p>
        </section>

        {/* 2. Three questions to ask */}
        <section className={CARD}>
          <p className={`${EYEBROW} text-emerald`}>Three questions to ask</p>
          <h2 className={`mt-1 ${HEADING}`}>Keep it to three</h2>
          <ol className="mt-4 space-y-4">
            {THREE_QUESTIONS.map((item, index) => (
              <li key={item.question} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-coin text-sm font-semibold text-felt">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">&ldquo;{item.question}&rdquo;</p>
                  <p className="mt-1 text-sm text-muted">{item.ifYes}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* 3. Your one-page flyer */}
      <section className="felt rounded-3xl p-6 text-white">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className={`${EYEBROW} text-coin`}>Your one-page flyer</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Print it, hand it out, or attach it to an email</h2>
            <p className="mt-2 max-w-2xl text-sm text-white/75">
              Your name, phone, email, link, and QR code are already on it, with the FinNova Relief disclosures in the footer.
            </p>
          </div>
          {partner.linkActive ? (
            <a
              href="/api/iso/flyer"
              download
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-coin px-5 py-2.5 text-sm font-semibold text-felt transition hover:brightness-105"
            >
              Download your flyer (PDF)
            </a>
          ) : (
            <p className="text-sm text-white/75">Your flyer unlocks once your agreement is on file.</p>
          )}
        </div>
      </section>

      {/* Price a deal */}
      <section className={CARD}>
        <p className={`${EYEBROW} text-emerald`}>Price a deal</p>
        <h2 className={`mt-1 ${HEADING}`}>The calculator lives on the Submit a deal page</h2>
        <p className="mt-2 text-sm text-muted">
          Put in the enrolled debt and it shows the program fee, the weekly payment, and what the deal pays you at your rate. Illustration only; commission posts on fees that clear.
        </p>
        <Link href="/iso/deals/new" className="mt-4 inline-flex items-center rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white">
          Open the calculator
        </Link>
      </section>

      {/* 4. Ready to copy */}
      <section className={CARD}>
        <p className={`${EYEBROW} text-emerald`}>Ready to copy</p>
        <h2 className={`mt-1 ${HEADING}`}>Texts, emails, and posts with your link filled in</h2>
        <p className="mt-2 text-sm text-muted">Each one carries your name and your link. Copy, paste, send.</p>
        <IsoReadyToCopy partnerName={partner.partnerName} referralUrl={partner.referralUrl} phone={partner.phone} />
      </section>

      {/* 5. Put a form on your website */}
      <section className={CARD}>
        <p className={`${EYEBROW} text-emerald`}>{EMBED_SECTION.heading}</p>
        <h2 className={`mt-1 ${HEADING}`}>Paste this where you want the form to appear</h2>
        <p className="mt-2 text-sm text-muted">{EMBED_SECTION.explanation}</p>
        {snippet ? (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
            <pre className="min-w-0 flex-1 overflow-x-auto rounded-2xl bg-cream p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all text-ink">
              <code>{snippet}</code>
            </pre>
            <CopyButton text={snippet} label="Copy snippet" size="md" />
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">The snippet is built from a partner&apos;s referral code and shows on a partner&apos;s own Tools page.</p>
        )}
      </section>

      {/* 6. Training videos */}
      <section className={CARD}>
        <p className={`${EYEBROW} text-emerald`}>Training videos</p>
        <h2 className={`mt-1 ${HEADING}`}>Short walkthroughs from FinNova</h2>
        {videos.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{TRAINING_VIDEOS_EMPTY}</p>
        ) : (
          <div className="mt-4 grid gap-5 md:grid-cols-3">
            {videos.map((video) => (
              <div key={video.slot}>
                <p className="text-sm font-semibold text-ink">{video.title}</p>
                <VideoEmbed url={video.url} title={video.title} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. Product training */}
      <section className={`rounded-3xl p-6 ${progress?.trainingCompleted ? "border border-line bg-card" : "felt text-white"}`}>
        <p className={`${EYEBROW} ${progress?.trainingCompleted ? "text-emerald" : "text-coin"}`}>Product training</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">{progress?.trainingCompleted ? "Training complete" : "Unlock your next level"}</h2>
        <p className={`mt-2 text-sm ${progress?.trainingCompleted ? "text-muted" : "text-white/75"}`}>
          Level-ups apply only after this training is complete, unless admin turns the gate off.
        </p>
        {progress?.trainingCompleted ? null : (
          <div className="mt-4 rounded-2xl bg-white p-4 text-ink">
            <IsoTrainingQuiz />
          </div>
        )}
      </section>

      {store.resources.length > 0 ? (
        <section className={CARD}>
          <p className={`${EYEBROW} text-emerald`}>From FinNova</p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {store.resources.map((resource) => (
              <li key={resource.id} className="flex items-center justify-between gap-3 py-3">
                <p className="font-semibold text-ink">{resource.title}</p>
                <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold capitalize text-muted">{resource.resourceType}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </IsoShell>
  );
}
