import { Disclaimer } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { MarketingPage } from "@/components/marketing-page";
import { Reveal } from "@/components/reveal";
import { StackingScroll } from "@/components/charts/stacking-scroll";
import { EDUCATION, PROBLEM_CARDS } from "@/lib/marketing/copy";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Understand MCAs",
  description:
    "Plain-English education on merchant cash advances, stacking, reconciliation, UCC liens, and collection pressure. Not legal advice.",
  path: "/learn",
});

export default function LearnPage() {
  return (
    <MarketingPage
      eyebrow="Education"
      title="How MCA debits, stacking, liens, and lawsuits work"
      lede="This page explains the mechanics. It is not legal advice, and it is not a promise about any funder."
      path="/learn"
      after={
        <section className="surface-deep text-white">
          <StackingScroll />
        </section>
      }
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: EDUCATION.map((item) => ({
            "@type": "Question",
            name: item.title,
            acceptedAnswer: { "@type": "Answer", text: item.body },
          })),
        }}
      />
      <Reveal>
        <p className="text-sm font-medium text-emerald">What usually shows up first</p>
        <h2 className="mt-2 text-3xl font-semibold md:text-4xl">The pressure points</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {PROBLEM_CARDS.map((card) => (
            <article key={card.title} className="card-soft p-6">
              <h3 className="font-semibold text-ink">{card.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{card.body}</p>
            </article>
          ))}
        </div>
      </Reveal>
      <Reveal>
        <div className="mt-14">
          <p className="text-sm font-medium text-emerald">The terms</p>
          <h2 className="mt-2 text-3xl font-semibold md:text-4xl">What the words in the contract mean</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {EDUCATION.map((item) => (
              <article key={item.title} className="rounded-3xl bg-cream p-6">
                <h3 className="font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </Reveal>
      <div className="mt-10">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
