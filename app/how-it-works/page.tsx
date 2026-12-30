import { ButtonLink, Disclaimer } from "@/components/ui";
import { WeeklyExplainer } from "@/components/weekly-explainer";
import { MarketingPage } from "@/components/marketing-page";
import { ProgramFacts } from "@/components/charts/program-facts";
import { ProgramPath } from "@/components/charts/program-path";
import { Reveal } from "@/components/reveal";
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
      <Reveal>
        <p className="text-sm font-medium text-emerald">Five steps</p>
        <h2 className="mt-2 text-3xl font-semibold md:text-4xl">The file is reviewed before anyone enrolls</h2>
        <div className="mt-10">
          <ProgramPath />
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-16">
          <p className="text-sm font-medium text-emerald">Program terms</p>
          <h2 className="mt-2 text-3xl font-semibold md:text-4xl">Four numbers, and none of them move</h2>
          <div className="mt-8">
            <ProgramFacts />
          </div>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-16 grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div>
            <p className="text-sm font-medium text-emerald">Weekly payment explainer</p>
            <h2 className="mt-2 text-3xl font-semibold md:text-4xl">Put in your own numbers</h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              Enter the enrolled debt and a weekly payment. The explainer shows the program fee, the share of each payment that goes toward it while it is being collected, and how many weeks that takes. The cost sheet you would sign uses the same math.
            </p>
          </div>
          <div className="rounded-3xl border border-line bg-white p-6 md:p-8">
            <WeeklyExplainer
              programFeeRate={settings.programFeeRate}
              weeklyFeeCollectionRate={settings.weeklyFeeCollectionRate}
            />
          </div>
        </div>
      </Reveal>

      <div className="mt-12 flex flex-wrap items-center gap-4">
        <ButtonLink href="/qualify">Start qualification</ButtonLink>
        <ButtonLink href="/book" variant="light">Book a 15-minute review call</ButtonLink>
      </div>
      <div className="mt-6">
        <Disclaimer compact />
      </div>
    </MarketingPage>
  );
}
