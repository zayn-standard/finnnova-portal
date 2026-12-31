import Link from "next/link";
import { FadeIn } from "@/components/fade-in";
import { ButtonLink, Disclaimer } from "@/components/ui";
import { AdvanceSelfCheck } from "@/components/mca-self-check";
import { Reveal } from "@/components/reveal";
import { PaymentReliefChart } from "@/components/charts/payment-relief-chart";
import { StackingScroll } from "@/components/charts/stacking-scroll";
import { ProgramFacts } from "@/components/charts/program-facts";
import { IsoLadderChart } from "@/components/charts/iso-ladder-chart";
import { ProgramPath } from "@/components/charts/program-path";
import { EDUCATION, FAQS, PROBLEM_CARDS } from "@/lib/marketing/copy";
import { ISO_COMMISSION_LINE } from "@/lib/marketing/iso-public";
import { pageMetadata } from "@/lib/marketing/metadata";
import { HOME_FACTS } from "@/lib/marketing/chart-math";
import { loadProgramSettings } from "@/lib/data/config";
import { AuthHashHandler } from "@/components/auth-hash-handler";

export const metadata = pageMetadata({
  title: "Drowning in MCA pulls? One weekly payment you can breathe on.",
  description:
    "Daily MCA debits replaced by one weekly payment into an account you own. For businesses with $50,000 or more in unsecured business debt. Results vary. This is not a loan.",
  path: "/",
});

const FIRST_SIGNS = [
  "Debits land before the day’s deposits can be used.",
  "A newer advance is covering an older one.",
  "A UCC lien, demand letter, or lawsuit has entered the picture.",
  "Sales are coming in, and the account still runs thin.",
];

export default async function HomePage() {
  const settings = await loadProgramSettings();
  return (
    <main>
      <AuthHashHandler />

      <section className="hero-wash relative overflow-hidden border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-14 pb-12 md:px-6 md:pt-20 md:pb-16 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12">
          <FadeIn>
            <p className="text-sm font-medium text-emerald">Business debt relief for owners with daily MCA pulls</p>
            <h1 className="mt-3 max-w-2xl text-[2.35rem] leading-[1.02] font-semibold tracking-[-0.045em] text-ink md:text-6xl">
              Drowning in MCA pulls? Get relief this week.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted md:text-lg md:leading-8">
              Stop watching the account drain before payroll. FinNova Relief turns a
              stack of daily and weekly debits into one weekly payment you can plan
              around, paid into an account you own. A 15-minute call tells you whether
              your file fits. Cancel within 5 business days of signing for a full refund.
              Results vary. This is not a loan.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/book">See what your week could look like</ButtonLink>
              <ButtonLink href="/iso" variant="light">
                For ISOs and brokers
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm leading-6 text-muted">
              For businesses with $50,000 or more in eligible business debt. Not available in WA, NJ, or PA. Other states stay in review until approved.
            </p>
          </FadeIn>
          <FadeIn delay={0.08}>
            <PaymentReliefChart
              programFeeRate={settings.programFeeRate}
              weeklyFeeCollectionRate={settings.weeklyFeeCollectionRate}
              defaultDebt={200_000}
              defaultWeeklyDebits={12_000}
            />
          </FadeIn>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
        <Reveal>
          <p className="text-sm font-medium text-emerald">Program terms</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-semibold md:text-4xl">What the program looks like from your side</h2>
          <div className="mt-8">
            <ProgramFacts facts={HOME_FACTS} />
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14 md:px-6 md:pb-16">
        <Reveal>
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-emerald">What usually shows up first</p>
              <h2 className="mt-2 text-3xl font-semibold md:text-4xl">Daily and weekly debits hit the same deposits</h2>
              <ul className="mt-6 space-y-3">
                {FIRST_SIGNS.map((item) => (
                  <li key={item} className="flex gap-3 text-sm leading-6 text-muted">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {PROBLEM_CARDS.map((card) => (
                <article key={card.title} className="card-soft p-6">
                  <h3 className="text-base font-semibold text-ink">{card.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{card.body}</p>
                </article>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      <section className="surface-deep text-white">
        <StackingScroll />
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
        <Reveal>
          <AdvanceSelfCheck />
        </Reveal>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
          <Reveal>
            <p className="text-sm font-medium text-emerald">Understand MCAs</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-semibold md:text-4xl">The terms owners run into</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {EDUCATION.map((item) => (
                <article key={item.title} className="rounded-3xl bg-cream p-6">
                  <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
                </article>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20">
        <Reveal>
          <p className="text-sm font-medium text-emerald">Program path</p>
          <h2 className="mt-2 text-3xl font-semibold md:text-4xl">The file is reviewed before anyone enrolls</h2>
          <div className="mt-10">
            <ProgramPath />
          </div>
        </Reveal>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
          <Reveal>
            <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
              <div>
                <p className="text-sm font-medium text-emerald">Partners</p>
                <h2 className="mt-2 text-3xl font-semibold md:text-4xl">ISO commission starts at 15% and climbs with active files</h2>
                <p className="mt-3 text-sm leading-6 text-muted">
                  Partners see submitted files, enrolled files, payments clearing, and commissions. {ISO_COMMISSION_LINE}
                </p>
                <div className="mt-6">
                  <ButtonLink href="/iso" variant="light">Become a partner</ButtonLink>
                </div>
              </div>
              <IsoLadderChart />
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
        <Reveal>
          <h2 className="text-3xl font-semibold md:text-4xl">Questions owners ask first</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {FAQS.filter((item) => item.q !== "How is the weekly payment used?").map((item) => (
              <article key={item.q} className="card-soft p-6">
                <h3 className="font-semibold text-ink">{item.q}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.a}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">
            Looking for work? <Link href="/careers" className="text-emerald underline">See open roles</Link>.
          </p>
        </Reveal>
      </section>

      <section className="surface-deep text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-14 md:flex-row md:items-center md:justify-between md:px-6 md:py-16">
          <div>
            <h2 className="text-3xl font-semibold text-white md:text-4xl">Book a 15-minute review call</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">
              A review call is not an offer to settle any debt.
            </p>
            <div className="mt-4">
              <Disclaimer compact tone="onDark" />
            </div>
          </div>
          <ButtonLink href="/book">See what your week could look like</ButtonLink>
        </div>
      </section>
    </main>
  );
}
