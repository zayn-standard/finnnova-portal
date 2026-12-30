import { Disclaimer } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { MarketingPage } from "@/components/marketing-page";
import { FAQS } from "@/lib/marketing/copy";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "FAQ",
  description: "Plain answers about the FinNova Relief program, the 22% fee, eligibility, cancellation, and what qualification does not decide.",
  path: "/faq",
});

export default function FaqPage() {
  return (
    <MarketingPage
      eyebrow="FAQ"
      title="Program rules, fees, and what qualification does not decide"
      lede="These answers describe the program rules. They are not an offer to settle any debt."
      path="/faq"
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
      <div className="max-w-3xl space-y-6">
        {FAQS.map((item) => (
          <article key={item.q}>
            <h2 className="font-semibold">{item.q}</h2>
            <p className="mt-2 text-muted">{item.a}</p>
          </article>
        ))}
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
