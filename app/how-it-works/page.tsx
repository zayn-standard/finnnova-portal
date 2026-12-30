import { ButtonLink, Card, Disclaimer, Eyebrow } from "@/components/ui";
import { WeeklyExplainer } from "@/components/weekly-explainer";
import { PROGRAM_STEPS } from "@/lib/marketing/copy";
import { DraftBanner } from "@/components/draft-banner";
import { loadProgramSettings } from "@/lib/data/config";

export const metadata = { title: "How the program works" };

export default async function HowItWorksPage() {
  const settings = await loadProgramSettings();
  return (
    <main className="mx-auto max-w-6xl px-4 py-14 md:px-6">
      <DraftBanner />
      <Eyebrow>Program</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">How the FinNova program works</h1>
      <p className="mt-4 max-w-2xl text-muted">
        The path is qualify, review, one weekly payment through a dedicated
        Reliant account, negotiation with funders, and settlements only when an
        offer is approved. Results vary.
      </p>
      <ol className="mt-10 grid gap-4 md:grid-cols-2">
        {PROGRAM_STEPS.map((step, index) => (
          <li key={step.title}>
            <Card>
              <p className="text-xs font-semibold tracking-wide text-emerald uppercase">Step {index + 1}</p>
              <h2 className="mt-2 text-xl font-semibold">{step.title}</h2>
              <p className="mt-2 text-sm text-muted">{step.body}</p>
            </Card>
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
    </main>
  );
}
