import { ButtonLink, Disclaimer } from "@/components/ui";
import { IsoLadder } from "@/components/iso-ladder";
import { MarketingPage } from "@/components/marketing-page";
import {
  ISO_COMMISSION_LINE,
  ISO_MONTHLY_ENROLLED_DEBT_THRESHOLDS,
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
      <IsoLadder />
      <p className="mt-6 text-sm text-muted">{ISO_COMMISSION_LINE}</p>
      {ISO_MONTHLY_ENROLLED_DEBT_THRESHOLDS.levelUp25 === null ? (
        <p className="mt-2 text-sm text-muted">
          Monthly enrolled-debt thresholds are not published. Ask on the partner call.
        </p>
      ) : null}

      <div className="mt-12 grid gap-10 border-t border-line pt-10 md:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">What the dashboard shows</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line text-sm text-muted">
            <li className="py-3">Files submitted</li>
            <li className="py-3">Files enrolled</li>
            <li className="py-3">Payments clearing</li>
            <li className="py-3">Commissions</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl font-semibold">What stays private</h2>
          <p className="mt-4 text-sm leading-6 text-muted">
            Bank details, debt schedules, and identity documents stay hidden. A partner can opt in to a public spotlight. That directory is optional.
          </p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <ButtonLink href="/contact?type=iso">Become a partner</ButtonLink>
        <ButtonLink href="/login?as=iso" variant="light">Partner login</ButtonLink>
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
