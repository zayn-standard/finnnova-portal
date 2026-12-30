import { ComplianceNote } from "@/components/compliance-note";
import { JsonLd } from "@/components/json-ld";
import { MarketingPage } from "@/components/marketing-page";
import { Reveal } from "@/components/reveal";
import { WeeklySplitChart } from "@/components/charts/weekly-split-chart";
import { pageMetadata } from "@/lib/marketing/metadata";
import { loadProgramSettings } from "@/lib/data/config";

export const metadata = pageMetadata({
  title: "Fees and risks",
  description:
    "The FinNova Relief program fee is 22% of enrolled debt. When fee collection is on for a state, the fee is collected as 33% of each cleared weekly payment. You may cancel within 5 business days of signing for a full refund.",
  path: "/fees-and-risks",
});

const FAQS = [
  {
    q: "What is the program fee?",
    a: "The program fee is 22% of enrolled debt. When fee collection is on for a state, that fee is collected as 33% of each cleared weekly payment. After the fee is collected, 100% of each payment goes to settlement savings.",
  },
  {
    q: "Can a funder refuse to settle?",
    a: "Yes. Funders may refuse to negotiate or to settle. Default, lawsuits, liens, and collection against a guarantor are possible.",
  },
  {
    q: "When is the first payment?",
    a: "The first payment is the merchant’s first scheduled deposit into the Reliant account after signing. The merchant owns that account. There is no wire before signing.",
  },
];

const RISKS = [
  {
    title: "Funders can say no",
    body: "Funders may refuse to negotiate or to settle. Default, lawsuits, liens, and collection against a guarantor are possible while accounts are unpaid.",
  },
  {
    title: "Forgiven debt may be taxable",
    body: "A settled balance can have tax consequences. This page is not tax or legal advice. Ask a licensed professional about your situation.",
  },
  {
    title: "Five business days to cancel",
    body: "You may cancel within 5 business days of signing for a full refund of program fees. Written cancellation terms are in the enrollment disclosure.",
  },
  {
    title: "No wire before signing",
    body: "The first payment is the merchant’s first scheduled deposit into the Reliant account after signing. The merchant owns that account.",
  },
];

export default async function FeesAndRisksPage() {
  const settings = await loadProgramSettings();
  return (
    <MarketingPage
      eyebrow="Fees and risks"
      title="The program fee is 22% of enrolled debt. The risks are written down too."
      lede="When fee collection is on for a state, the fee is collected as 33% of each cleared weekly payment. Fee collection stays off for a state until an admin records attorney approval. You may cancel within 5 business days of signing for a full refund of program fees."
      path="/fees-and-risks"
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }}
      />
      <Reveal>
        <p className="text-sm font-medium text-emerald">The fee, week by week</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-semibold md:text-4xl">Where each weekly payment goes</h2>
        <div className="mt-8">
          <WeeklySplitChart
            programFeeRate={settings.programFeeRate}
            weeklyFeeCollectionRate={settings.weeklyFeeCollectionRate}
          />
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-16">
          <p className="text-sm font-medium text-emerald">The risks</p>
          <h2 className="mt-2 text-3xl font-semibold md:text-4xl">What can go wrong, in writing</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {RISKS.map((item) => (
              <article key={item.title} className="card-soft p-6">
                <h3 className="font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
              </article>
            ))}
          </div>
          <div className="mt-6 max-w-3xl text-sm leading-6 text-muted">
            <ComplianceNote />
          </div>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-16">
          <h2 className="text-3xl font-semibold md:text-4xl">Questions about the fee</h2>
          <dl className="mt-6 grid gap-4 md:grid-cols-3">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-3xl bg-cream p-6">
                <dt className="font-semibold text-ink">{item.q}</dt>
                <dd className="mt-2 text-sm leading-6 text-muted">{item.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>
    </MarketingPage>
  );
}
