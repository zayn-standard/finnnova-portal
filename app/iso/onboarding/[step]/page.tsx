import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadSiteVideo } from "@/lib/data/site-videos";
import {
  ISO_ONBOARDING_LABELS,
  ISO_ONBOARDING_STEPS,
  ISO_REQUIRED_ONBOARDING_STEPS,
  isLaterIsoOnboardingStep,
  isoOnboardingPath,
  nextIsoOnboardingStep,
  type IsoOnboardingStep,
} from "@/lib/iso/onboarding";
import {
  mailingAddressFromEnv,
  renderIsoAgreement,
} from "@/lib/iso/agreement";
import { IsoAgreementForm, IsoBookForm, IsoCompanyForm, IsoPaidAck, IsoPayoutForm, IsoW9Form } from "@/components/iso-onboarding-forms";
import { IsoHowPaid } from "@/components/iso-how-paid";
import { VideoEmbed } from "@/components/video-embed";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import Link from "next/link";

export default async function IsoOnboardingStepPage({
  params,
}: {
  params: Promise<{ step: string }>;
}) {
  const { step } = await params;
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    redirect("/login?as=iso");
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso) redirect("/login?as=iso");
  const next = nextIsoOnboardingStep(iso);
  if (!ISO_ONBOARDING_STEPS.includes(step as IsoOnboardingStep)) {
    redirect(isoOnboardingPath(next));
  }
  // W-9, payout details and the pay explainer open any time once the
  // agreement is signed. They gate payouts, not Home.
  const later = isLaterIsoOnboardingStep(step);
  if (later) {
    if (!iso.agreementOnFile) redirect(isoOnboardingPath(next));
  } else if (step !== next) {
    redirect(isoOnboardingPath(next));
  }

  const requiredSteps = ISO_REQUIRED_ONBOARDING_STEPS as readonly IsoOnboardingStep[];
  const index = requiredSteps.indexOf(step as IsoOnboardingStep);
  const welcome = step === "company" ? await loadSiteVideo("iso_welcome") : null;
  const paidVideo = step === "paid" ? await loadSiteVideo("iso_how_paid") : null;

  let rendered = "";
  if (step === "agreement" && !isDemoMode()) {
    const admin = createAdminClient();
    const { data: version } = await admin
      .from("iso_agreement_versions")
      .select("body")
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    const founding = iso.tierCode === "founding" || iso.commissionRate >= 0.2;
    rendered = renderIsoAgreement(
      {
        effectiveDate: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
        mailingAddress: mailingAddressFromEnv(),
        isoLegalName: iso.companyLegalName || iso.legalName,
        isoEntityType: iso.entityType || "business",
        isoAddress: iso.principalAddress || "",
        isoSignerName: iso.legalName,
        isoTitle: iso.signerTitle || "Authorized signer",
        isoCompany: iso.dbaName || iso.companyLegalName || iso.legalName,
        isoEmail: iso.email,
        isoPhone: iso.phone || "",
        isoState: iso.companyState || "",
        isoTier: founding ? "Founding" : "Standard",
        isoRate: founding ? "20%" : "15%",
        w9Status: iso.w9OnFile ? "Yes" : "Not yet received",
      },
      version?.body,
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 md:px-6 md:py-10">
      <section className="felt overflow-hidden rounded-3xl p-6 text-white md:p-8">
        {later ? (
          <Link href="/iso/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-coin hover:underline">
            <span aria-hidden="true">←</span> Back to Home
          </Link>
        ) : (
          <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">Partner onboarding</p>
        )}
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{ISO_ONBOARDING_LABELS[step as IsoOnboardingStep]}</h1>
          {later ? (
            <p className="text-sm text-white/70">Needed before your first payout, not before your first deal.</p>
          ) : (
            <p className="text-sm text-white/70">
              Step {index + 1} of {requiredSteps.length}
            </p>
          )}
        </div>
        {later ? null : (
          <ol className="mt-5 grid grid-cols-4 gap-1.5">
            {requiredSteps.map((item, itemIndex) => (
              <li key={item} className="min-w-0">
                <div className={`h-1.5 rounded-full ${itemIndex < index ? "bg-emerald-bright" : itemIndex === index ? "bg-coin" : "bg-white/15"}`} />
                <p className={`mt-1.5 hidden truncate text-[11px] sm:block ${itemIndex === index ? "font-semibold text-white" : "text-white/50"}`}>
                  {ISO_ONBOARDING_LABELS[item]}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
      <div className="stage mt-6 rounded-3xl border border-line bg-card p-6 md:p-8">
      {step === "company" ? (
        <>
          <VideoEmbed url={welcome} title="ISO welcome" />
          <div className="mt-6"><IsoCompanyForm /></div>
        </>
      ) : null}
      {step === "book" ? <div className="mt-6"><IsoBookForm /></div> : null}
      {step === "agreement" ? <div className="mt-6"><IsoAgreementForm rendered={rendered} /></div> : null}
      {step === "w9" ? (
        <div className="mt-6 space-y-4">
          {iso.w9OnFile ? <p className="text-sm text-emerald">Your W-9 is on file. Saving again replaces it.</p> : null}
          <IsoW9Form nextHref={iso.achOnFile ? "/iso/dashboard" : "/iso/onboarding/payout"} />
        </div>
      ) : null}
      {step === "payout" ? (
        <div className="mt-6 space-y-4">
          {iso.achOnFile ? <p className="text-sm text-emerald">Payout details are on file. Saving again replaces them.</p> : null}
          {!iso.w9OnFile ? (
            <p className="text-sm text-muted">
              Your W-9 comes first. <Link href="/iso/onboarding/w9" className="font-semibold text-emerald hover:underline">Add your W-9</Link>, then come back here.
            </p>
          ) : null}
          <IsoPayoutForm nextHref="/iso/dashboard" />
        </div>
      ) : null}
      {step === "paid" ? (
        <div className="mt-6 space-y-4">
          <IsoHowPaid isoRate={iso.commissionRate} videoUrl={paidVideo} />
          <IsoPaidAck nextHref="/iso/dashboard" />
        </div>
      ) : null}
      {step === "done" ? (
        <div className="mt-6 space-y-4">
          <div className="felt rounded-2xl p-6 text-white">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">You are on the floor</p>
            <p className="coin-shimmer mt-2 text-3xl font-semibold tracking-tight">Your referral link is live</p>
            <p className="mt-2 text-sm text-white/80">/r/{iso.referralCode}</p>
          </div>
          <p className="text-sm leading-6 text-ink">
            You can send deals now. Add your W-9 and payout details from Home whenever you like; they are only needed before your first payout.
          </p>
          <Link className="inline-flex rounded-full bg-emerald px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-bright" href="/iso/deals/new">
            Submit your first deal
          </Link>
          <section className="rounded-2xl border border-line bg-card p-5 text-sm leading-6">
            <h2 className="text-lg font-semibold">Quick start</h2>
            <p className="mt-2">What qualifies: unsecured business debt, $50,000 minimum, no Washington, New Jersey, or Pennsylvania.</p>
            <p className="mt-2">What not to say: no promised savings or results, never tell clients to stop paying creditors, say short-term working capital, never mention Citadel.</p>
          </section>
          <Link className="font-semibold text-emerald hover:underline" href="/iso/dashboard">Go to Home</Link>
        </div>
      ) : null}
      </div>
    </main>
  );
}
