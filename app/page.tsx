import Link from "next/link";
import { FadeIn } from "@/components/fade-in";
import { ButtonLink, Disclaimer } from "@/components/ui";
import { AdvanceSelfCheck } from "@/components/mca-self-check";
import { WeeklyExplainer } from "@/components/weekly-explainer";
import { IsoLadder } from "@/components/iso-ladder";
import { Reveal } from "@/components/reveal";
import { EDUCATION, FAQS, PROBLEM_CARDS, PROGRAM_STEPS } from "@/lib/marketing/copy";
import { ISO_COMMISSION_LINE } from "@/lib/marketing/iso-public";
import { pageMetadata } from "@/lib/marketing/metadata";
import { loadProgramSettings } from "@/lib/data/config";
import { AuthHashHandler } from "@/components/auth-hash-handler";

export const metadata = pageMetadata({
  title: "22% program fee. Weekly payments into an account you own.",
  description:
    "FinNova Relief reviews unsecured business debt for owners with at least $50,000 enrolled. The program fee is 22%. Weekly payments go into a Reliant account the merchant owns. Results vary. This is not a loan.",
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
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:px-6 md:py-16">
          <FadeIn>
            <p className="text-sm font-medium text-emerald">For owners with daily and weekly business-debt debits</p>
            <h1 className="mt-3 max-w-3xl text-[2.35rem] leading-[1.02] font-semibold tracking-[-0.045em] text-ink md:text-6xl">
              The 22% fee is written down. Weekly payments go into an account you own.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted md:text-lg md:leading-8">
              Daily and weekly pulls can empty the operating account before payroll,
              rent, or vendors. FinNova Relief shows the debit picture in plain
              English, then reviews whether the file fits. The program fee is 22% of
              enrolled debt. You may cancel within 5 business days of signing for a
              full refund. Results vary. This is not a loan.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
              <ButtonLink href="/iso" variant="light">
                For ISOs and brokers
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm leading-6 text-muted">
              For businesses with $50,000 or more in eligible business debt. Not available in WA, NJ, or PA. Other states stay in review until approved.
            </p>
          </FadeIn>
          <FadeIn delay={0.06}>
            <aside className="border-t border-line pt-5 md:border-t-0 md:border-l md:pt-1 md:pl-8">
              <p className="text-sm font-medium text-ink">What usually shows up first</p>
              <ul className="mt-4 divide-y divide-line">
                {FIRST_SIGNS.map((item) => (
                  <li key={item} className="py-3 text-sm leading-6 text-muted">{item}</li>
                ))}
              </ul>
            </aside>
          </FadeIn>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
        <Reveal>
          <h2 className="max-w-2xl text-3xl font-semibold">Daily and weekly debits hit the same deposits</h2>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {PROBLEM_CARDS.map((card) => (
              <article key={card.title} className="grid gap-2 py-5 md:grid-cols-[16rem_1fr] md:gap-8">
                <h3 className="text-base font-semibold">{card.title}</h3>
                <p className="text-sm leading-6 text-muted">{card.body}</p>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14 md:px-6 md:pb-16">
        <Reveal>
          <AdvanceSelfCheck />
        </Reveal>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
          <Reveal>
            <p className="text-sm font-medium text-emerald">Understand MCAs</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-semibold">How stacking and collection pressure work</h2>
            <div className="mt-8 divide-y divide-line border-y border-line">
              {EDUCATION.map((item) => (
                <article key={item.title} className="grid gap-2 py-5 md:grid-cols-[16rem_1fr] md:gap-8">
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="text-sm leading-6 text-muted">{item.body}</p>
                </article>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
        <Reveal>
          <p className="text-sm font-medium text-emerald">Program path</p>
          <h2 className="mt-2 text-3xl font-semibold">The file is reviewed before anyone enrolls</h2>
          <ol className="mt-8 divide-y divide-line border-y border-line">
            {PROGRAM_STEPS.map((step, index) => (
              <li key={step.title} className="grid gap-2 py-5 md:grid-cols-[6rem_1fr] md:gap-6">
                <span className="text-sm font-semibold text-emerald">Step {index + 1}</span>
                <div>
                  <p className="font-semibold">{step.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
          <Reveal>
            <p className="text-sm font-medium text-emerald">Program math</p>
            <h2 className="mt-2 text-3xl font-semibold">See what each weekly payment covers</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
              This explainer uses the live program settings: a 22% fee on enrolled
              debt, collected at 33% of each cleared weekly payment when that state’s
              fee collection is on for that state, and the current weekly minimum. It does not estimate savings or a settlement result.
            </p>
            <div className="mt-8">
              <WeeklyExplainer
                programFeeRate={settings.programFeeRate}
                weeklyFeeCollectionRate={settings.weeklyFeeCollectionRate}
              />
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-16">
        <Reveal>
          <p className="text-sm font-medium text-emerald">Partners</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-semibold">ISO commission starts at 15% and is paid on cleared payments</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Partners see submitted files, enrolled files, payments clearing, and commissions. {ISO_COMMISSION_LINE}
          </p>
          <div className="mt-8">
            <IsoLadder />
          </div>
          <div className="mt-8">
            <ButtonLink href="/iso" variant="light">Become a partner</ButtonLink>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14 md:px-6 md:pb-16">
        <Reveal>
          <h2 className="text-3xl font-semibold">Questions owners ask first</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {FAQS.map((item) => (
              <article key={item.q} className="py-5">
                <h3 className="font-semibold">{item.q}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.a}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">
            Looking for work? <Link href="/careers" className="text-emerald underline">See open roles</Link>.
          </p>
        </Reveal>
      </section>

      <section className="border-t border-line bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 md:flex-row md:items-center md:justify-between md:px-6">
          <div>
            <h2 className="text-3xl font-semibold text-white">Book a 15-minute review call</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
              A review call is not an offer to settle any debt.
            </p>
            <div className="mt-4">
              <Disclaimer compact tone="onDark" />
            </div>
          </div>
          <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
        </div>
      </section>
    </main>
  );
}
