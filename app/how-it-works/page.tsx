import { ButtonLink, Disclaimer } from "@/components/ui";
import { WeeklyExplainer } from "@/components/weekly-explainer";
import { MarketingPage } from "@/components/marketing-page";
import { PROGRAM_STEPS } from "@/lib/marketing/copy";
import { pageMetadata } from "@/lib/marketing/metadata";
import { loadProgramSettings } from "@/lib/data/config";

export const metadata = pageMetadata({
  title: "How the program works",
  description:
    "Qualify, review the 22% fee on the cost sheet, make one weekly payment into a Reliant account the merchant owns, and negotiate with funders. Settlements happen only when an offer is approved.",
  path: "/how-it-works",
});

export default async function HowItWorksPage() {
  const settings = await loadProgramSettings();
  return (
    <MarketingPage
      eyebrow="Program"
      title="Qualify, review the 22% fee, then pay weekly into a Reliant account you own."
      lede="The path is qualify, review, one weekly payment through a dedicated Reliant account, negotiation with funders, and settlements only when an offer is approved. You may cancel within 5 business days of signing for a full refund. Results vary."
      path="/how-it-works"
    >
      <ol className="space-y-6">
        {PROGRAM_STEPS.map((step, index) => (
          <li key={step.title}>
            <p className="text-sm font-semibold text-emerald">Step {index + 1}</p>
            <h2 className="mt-1 text-xl font-semibold">{step.title}</h2>
            <p className="mt-2 text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-12">
        <h2 className="text-2xl font-semibold">Weekly payment explainer</h2>
        <div className="mt-6">
          <WeeklyExplainer
            programFeeRate={settings.programFeeRate}
            weeklyFeeCollectionRate={settings.weeklyFeeCollectionRate}
          />
        </div>
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <ButtonLink href="/qualify">Start qualification</ButtonLink>
        <Disclaimer compact />
      </div>
    </MarketingPage>
  );
}
