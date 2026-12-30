import { ButtonLink } from "@/components/ui";
import { MarketingPage } from "@/components/marketing-page";
import { Reveal } from "@/components/reveal";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "Who we help",
  description:
    "FinNova Relief reviews operating businesses with at least $50,000 in eligible unsecured business debt. Washington, New Jersey, and Pennsylvania are blocked.",
  path: "/who-we-help",
});

const FIT = [
  {
    figure: "$50,000",
    label: "Minimum eligible debt",
    body: "Operating businesses with at least $50,000 in eligible unsecured business debt, including merchant cash advances and other business advances.",
  },
  {
    figure: "3 states",
    label: "Cannot enroll",
    body: "Washington, New Jersey, and Pennsylvania are blocked. A business or owner address in one of those states stops the file.",
  },
  {
    figure: "Review",
    label: "Other states",
    body: "A lead from any other state can be captured while that state is still in review. No agreement is generated or sent until both the business state and the owner state are approved.",
  },
];

export default function WhoWeHelpPage() {
  return (
    <MarketingPage
      eyebrow="Who we help"
      title="Operating businesses with at least $50,000 in eligible unsecured debt."
      lede="FinNova Relief reviews files for operating businesses with at least $50,000 in eligible unsecured business debt, including merchant cash advances and other business advances."
      path="/who-we-help"
    >
      <Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {FIT.map((item) => (
            <article key={item.label} className="card-soft p-6">
              <p className="text-4xl font-semibold tracking-tight text-ink">{item.figure}</p>
              <h2 className="mt-3 font-semibold text-ink">{item.label}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
            </article>
          ))}
        </div>
      </Reveal>
      <p className="mt-8 max-w-3xl text-sm leading-6 text-muted">
        This page does not promise that a funder will negotiate, and it does not describe a loan.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
        <ButtonLink href="/how-it-works" variant="light">How the program works</ButtonLink>
      </div>
    </MarketingPage>
  );
}
