import { ButtonLink, Disclaimer } from "@/components/ui";
import { MarketingPage } from "@/components/marketing-page";
import { Reveal } from "@/components/reveal";
import {
  ISO_COMMISSION_LINE,
  ISO_MONTHLY_ENROLLED_DEBT_THRESHOLDS,
  ISO_PUBLIC_TIERS,
} from "@/lib/marketing/iso-public";
import { pageMetadata } from "@/lib/marketing/metadata";

export const metadata = pageMetadata({
  title: "ISO and broker partners",
  description:
    "FinNova Relief partner program for ISOs and brokers. Starting commission 15%, up to 20%, with level-ups at 10 and 20 active files. Commissions paid only on cleared merchant payments.",
  path: "/iso",
});

export default function IsoPage() {
  return (
    <MarketingPage
      eyebrow="ISO and broker partners"
      title="A partner program that grows with the files you actually place."
      lede="FinNova works with ISOs and brokers who want a clear debit conversation for the merchant, a live file view, and a commission ladder that is written down. Spiffs and bonuses are covered on the partner call."
      path="/iso"
    >
      <Reveal>
        <ol className="grid gap-4 md:grid-cols-4">
          {ISO_PUBLIC_TIERS.map((tier, index) => (
            <li key={tier.rate} className="hover-lift rounded-[1.8rem] bg-white p-6 shadow-[var(--shadow)]">
              <p className="text-sm text-muted">Step {index + 1}</p>
              <p className="mt-3 text-4xl font-semibold tracking-tight text-emerald">{tier.rate}</p>
              <h2 className="mt-3 text-xl font-semibold">{tier.name}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{tier.unlock}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted">{ISO_COMMISSION_LINE}</p>
        {ISO_MONTHLY_ENROLLED_DEBT_THRESHOLDS.levelUp25 === null ? (
          <p className="mt-2 text-sm text-muted">
            Monthly enrolled-debt thresholds are not published. Ask on the partner call.
          </p>
        ) : null}
      </Reveal>

      <Reveal className="mt-16 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-semibold">What the dashboard shows</h2>
          <ul className="mt-4 space-y-3 text-muted">
            <li>Files submitted</li>
            <li>Files enrolled</li>
            <li>Payments clearing</li>
            <li>Commissions</li>
          </ul>
        </div>
        <div>
          <h2 className="text-2xl font-semibold">What stays private</h2>
          <p className="mt-4 text-muted">
            Bank details, debt schedules, and identity documents stay hidden. A partner can opt in to a public spotlight. That directory is optional.
          </p>
        </div>
      </Reveal>

      <div className="mt-12 flex flex-wrap gap-3">
        <ButtonLink href="/contact?type=iso">Become a partner</ButtonLink>
        <ButtonLink href="/login?as=iso" variant="light">Partner login</ButtonLink>
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
