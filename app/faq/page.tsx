import { ButtonLink, Disclaimer } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { MarketingPage } from "@/components/marketing-page";
import { Reveal } from "@/components/reveal";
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
      <Reveal>
        <div className="grid gap-4 md:grid-cols-2">
          {FAQS.map((item) => (
            <article key={item.q} className="card-soft p-6">
              <h2 className="font-semibold text-ink">{item.q}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{item.a}</p>
            </article>
          ))}
        </div>
      </Reveal>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
        <ButtonLink href="/fees-and-risks" variant="light">Fees and risks</ButtonLink>
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
