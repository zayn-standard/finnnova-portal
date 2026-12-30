import { ComplianceNote } from "@/components/compliance-note";
import { JsonLd } from "@/components/json-ld";
import { MarketingPage } from "@/components/marketing-page";
import { pageMetadata } from "@/lib/marketing/metadata";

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

export default function FeesAndRisksPage() {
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
      <div className="max-w-3xl space-y-4 text-muted">
        <p>Funders may refuse to negotiate or to settle. Default, lawsuits, liens, and collection against a guarantor are possible. Forgiven debt may be taxable. This page is not tax or legal advice.</p>
        <p>You may cancel within 5 business days of signing for a full refund of program fees. Written cancellation terms are in the enrollment disclosure.</p>
        <p>The first payment is the merchant’s first scheduled deposit into the Reliant account after signing. There is no wire before signing.</p>
        <ComplianceNote />
      </div>
      <dl className="mt-10 max-w-3xl space-y-6">
        {FAQS.map((item) => (
          <div key={item.q}>
            <dt className="font-semibold text-ink">{item.q}</dt>
            <dd className="mt-2 text-muted">{item.a}</dd>
          </div>
        ))}
      </dl>
    </MarketingPage>
  );
}
