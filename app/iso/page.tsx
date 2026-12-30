import { ButtonLink, Disclaimer } from "@/components/ui";
import { IsoLadderChart } from "@/components/charts/iso-ladder-chart";
import { MarketingPage } from "@/components/marketing-page";
import { Reveal } from "@/components/reveal";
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

const DASHBOARD = [
  { title: "Files submitted", body: "Every deal you send, with its current stage." },
  { title: "Files enrolled", body: "Which files signed and started paying." },
  { title: "Payments clearing", body: "Cleared weekly payments on your enrolled files." },
  { title: "Commissions", body: "What has been earned, what is pending, and the monthly statement." },
];

export default function IsoPage() {
  return (
    <MarketingPage
      eyebrow="ISO and broker partners"
      title="Commission starts at 15% and is paid only on cleared merchant payments."
      lede="ISOs and brokers get a live view of submitted files, enrolled files, payments clearing, and commissions. The rate ladder is written down. Spiffs and bonuses are covered on the partner call."
      path="/iso"
      aside={<IsoLadderChart />}
    >
      <p className="max-w-3xl text-sm leading-6 text-muted">{ISO_COMMISSION_LINE}</p>
      {ISO_MONTHLY_ENROLLED_DEBT_THRESHOLDS.levelUp25 === null ? (
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Monthly enrolled-debt thresholds are not published. Ask on the partner call.
        </p>
      ) : null}

      <Reveal>
        <div className="mt-12 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-sm font-medium text-emerald">Partner dashboard</p>
            <h2 className="mt-2 text-3xl font-semibold md:text-4xl">What you see, the day a file moves</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {DASHBOARD.map((item) => (
                <article key={item.title} className="card-soft p-6">
                  <h3 className="font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
          <div className="rounded-3xl bg-cream p-6 md:p-8">
            <h2 className="text-xl font-semibold text-ink">What stays private</h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              Bank details, debt schedules, and identity documents stay hidden. A partner can opt in to a public spotlight. That directory is optional.
            </p>
          </div>
        </div>
      </Reveal>

      <div className="mt-12 flex flex-wrap gap-3">
        <ButtonLink href="/iso/apply">Become a partner</ButtonLink>
        <ButtonLink href="/login?as=iso" variant="light">Partner login</ButtonLink>
      </div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </MarketingPage>
  );
}
