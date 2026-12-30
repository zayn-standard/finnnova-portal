import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadSiteVideo } from "@/lib/data/site-videos";
import {
  ISO_ONBOARDING_LABELS,
  ISO_ONBOARDING_STEPS,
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
  if (step !== next) {
    redirect(isoOnboardingPath(next));
  }

  const index = ISO_ONBOARDING_STEPS.indexOf(step as IsoOnboardingStep);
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
    <main className="mx-auto max-w-3xl px-4 py-10 md:px-6">
      <p className="text-sm text-emerald">Step {index + 1} of {ISO_ONBOARDING_STEPS.length}</p>
      <div className="mt-2 h-2 rounded-full bg-line">
        <div className="h-2 rounded-full bg-emerald" style={{ width: `${((index + 1) / ISO_ONBOARDING_STEPS.length) * 100}%` }} />
      </div>
      <h1 className="mt-6 text-3xl font-semibold">{ISO_ONBOARDING_LABELS[step as IsoOnboardingStep]}</h1>
      {step === "company" ? (
        <>
          <VideoEmbed url={welcome} title="ISO welcome" />
          <div className="mt-6"><IsoCompanyForm /></div>
        </>
      ) : null}
      {step === "book" ? <div className="mt-6"><IsoBookForm /></div> : null}
      {step === "agreement" ? <div className="mt-6"><IsoAgreementForm rendered={rendered} /></div> : null}
      {step === "w9" ? <div className="mt-6"><IsoW9Form /></div> : null}
      {step === "payout" ? <div className="mt-6"><IsoPayoutForm /></div> : null}
      {step === "paid" ? (
        <div className="mt-6 space-y-4">
          <IsoHowPaid isoRate={iso.commissionRate} videoUrl={paidVideo} />
          <IsoPaidAck />
        </div>
      ) : null}
      {step === "done" ? (
        <div className="mt-6 space-y-4">
          <p>Your referral link is ready.</p>
          <p className="font-medium">/r/{iso.referralCode}</p>
          <Link className="inline-flex rounded-md bg-emerald px-5 py-3 text-sm font-semibold text-white" href="/iso/deals/new">
            Submit your first deal
          </Link>
          <section className="rounded-2xl border border-line bg-card p-5 text-sm leading-6">
            <h2 className="text-lg font-semibold">Quick start</h2>
            <p className="mt-2">What qualifies: unsecured business debt, $50,000 minimum, no Washington, New Jersey, or Pennsylvania.</p>
            <p className="mt-2">What not to say: no promised savings or results, never tell merchants to stop paying creditors, say short-term working capital, never mention Citadel.</p>
          </section>
          <Link className="text-emerald underline" href="/iso/dashboard">Open the ISO dashboard</Link>
        </div>
      ) : null}
    </main>
  );
}
