import { Disclaimer } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { MarketingPage } from "@/components/marketing-page";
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
      title="Understand the MCA problem before anyone talks about a program."
      lede="FinNova’s role on this page is to explain the mechanics. This is not legal advice, and it is not a promise about any funder."
      path="/learn"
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
      <div className="grid gap-8 md:grid-cols-2">
        {PROBLEM_CARDS.map((card) => (
          <article key={card.title}>
            <h2 className="text-xl font-semibold">{card.title}</h2>
            <p className="mt-2 text-muted">{card.body}</p>
          </article>
        ))}
      </div>
      <div className="mt-10 space-y-8">
        {EDUCATION.map((item) => (
          <article key={item.title}>
            <h2 className="text-xl font-semibold">{item.title}</h2>
            <p className="mt-2 text-muted">{item.body}</p>
          </article>
        ))}
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
