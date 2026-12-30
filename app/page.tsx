import Link from "next/link";
import { FadeIn } from "@/components/fade-in";
import { ButtonLink, Disclaimer } from "@/components/ui";
import { AdvanceSelfCheck } from "@/components/mca-self-check";
import { WeeklyExplainer } from "@/components/weekly-explainer";
import { DraftBanner } from "@/components/draft-banner";
import { Reveal } from "@/components/reveal";
import { EDUCATION, FAQS, PROBLEM_CARDS, PROGRAM_STEPS } from "@/lib/marketing/copy";
import { ISO_COMMISSION_LINE, ISO_PUBLIC_TIERS } from "@/lib/marketing/iso-public";
import { pageMetadata } from "@/lib/marketing/metadata";
import { loadProgramSettings } from "@/lib/data/config";

export const metadata = pageMetadata({
  title: "Business debt, explained before anyone asks you to sign",
  description:
    "FinNova Relief helps owners see daily and weekly MCA debits in plain English, then review whether a structured settlement program is a fit.",
  path: "/",
});

export default async function HomePage() {
  const settings = await loadProgramSettings();
  return (
    <main>
      <section className="marketing-hero">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 md:grid-cols-[1.2fr_0.8fr] md:px-6 md:py-24">
          <FadeIn>
            <p className="text-sm font-medium text-emerald">For owners buried in daily and weekly debits</p>
            <h1 className="mt-4 max-w-3xl text-5xl leading-[0.98] font-semibold tracking-[-0.05em] text-ink md:text-7xl">
              The sale cleared. The MCA debit took the cash first.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
              Daily and weekly pulls can empty the operating account before payroll,
              rent, or vendors. FinNova Relief explains the debit picture in plain
              English, then reviews whether a structured settlement program is a fit.
              Results vary. This is not a loan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
              <ButtonLink href="/iso" variant="light">
                For ISOs & brokers
              </ButtonLink>
            </div>
            <p className="mt-6 text-sm text-muted">
              For businesses with $50,000+ in eligible business debt. Not available in WA, NJ, or PA. Other states stay in review until approved.
            </p>
          </FadeIn>
          <FadeIn delay={0.08}>
            <aside className="rounded-[2rem] bg-white/80 p-7 shadow-[var(--shadow)]">
              <p className="text-sm font-medium text-emerald">What usually shows up first</p>
              <ul className="mt-5 space-y-4 text-sm leading-6 text-ink">
                <li>Debits land before the day’s deposits can be used.</li>
                <li>A newer advance is covering an older one.</li>
                <li>A UCC lien, demand letter, or lawsuit has entered the picture.</li>
                <li>The books show sales, but the account still runs thin.</li>
              </ul>
            </aside>
          </FadeIn>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <DraftBanner />
      </div>

      <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
        <Reveal>
          <h2 className="max-w-2xl text-3xl font-semibold md:text-4xl">The pressure is specific. The explanation should be too.</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-2">
            {PROBLEM_CARDS.map((card) => (
              <article key={card.title}>
                <h3 className="text-xl font-semibold">{card.title}</h3>
                <p className="mt-2 text-muted">{card.body}</p>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
        <Reveal>
          <AdvanceSelfCheck />
        </Reveal>
      </section>

      <section className="bg-white/60">
        <div className="mx-auto max-w-6xl px-4 py-20 md:px-6">
          <Reveal>
            <p className="text-sm font-medium text-emerald">Understand MCAs</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold md:text-4xl">How stacking and collection pressure actually work</h2>
            <div className="mt-10 grid gap-8 md:grid-cols-2">
              {EDUCATION.map((item) => (
                <article key={item.title}>
                  <h3 className="text-xl font-semibold">{item.title}</h3>
                  <p className="mt-2 text-muted">{item.body}</p>
                </article>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
        <Reveal>
          <p className="text-sm font-medium text-emerald">Program path</p>
          <h2 className="mt-3 text-3xl font-semibold md:text-4xl">A review first. Enrollment only if the file fits.</h2>
          <ol className="mt-10 space-y-6">
            {PROGRAM_STEPS.map((step, index) => (
              <li key={step.title} className="grid gap-2 md:grid-cols-[8rem_1fr]">
                <span className="text-sm font-semibold text-emerald">Step {index + 1}</span>
                <div>
                  <p className="font-semibold">{step.title}</p>
                  <p className="mt-1 text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="bg-white/60">
        <div className="mx-auto max-w-6xl px-4 py-20 md:px-6">
          <Reveal>
            <p className="text-sm font-medium text-emerald">Program math</p>
            <h2 className="mt-3 text-3xl font-semibold md:text-4xl">See what the weekly payment is made of</h2>
            <p className="mt-3 max-w-2xl text-muted">
              This explainer uses the live program settings: a 22% fee on enrolled
              debt, collected at 33% of each cleared weekly payment when that state’s
              fee gate is on, and the current weekly minimum. It does not estimate savings or a settlement result.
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

      <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
        <Reveal>
          <p className="text-sm font-medium text-emerald">Partners</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold md:text-4xl">Grow with ISOs, with the rate ladder in the open</h2>
          <p className="mt-4 max-w-2xl text-muted">
            Partners get a real-time view of submitted files, enrolled files, payments clearing, and commissions. {ISO_COMMISSION_LINE}
          </p>
          <ol className="mt-10 grid gap-4 md:grid-cols-4">
            {ISO_PUBLIC_TIERS.map((tier) => (
              <li key={tier.rate} className="hover-lift rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow)]">
                <p className="text-3xl font-semibold tracking-tight text-emerald">{tier.rate}</p>
                <p className="mt-2 font-semibold">{tier.name}</p>
                <p className="mt-2 text-sm text-muted">{tier.unlock}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8">
            <ButtonLink href="/iso" variant="light">Become a partner</ButtonLink>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
        <Reveal>
          <h2 className="text-3xl font-semibold">Questions owners ask first</h2>
          <div className="mt-8 space-y-6">
            {FAQS.map((item) => (
              <article key={item.q}>
                <h3 className="font-semibold">{item.q}</h3>
                <p className="mt-2 text-muted">{item.a}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 text-sm text-muted">
            Looking for work? <Link href="/careers" className="text-emerald underline">Work at the shop</Link>.
          </p>
        </Reveal>
      </section>

      <section className="bg-[#102033] text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 md:flex-row md:items-center md:justify-between md:px-6">
          <div>
            <h2 className="text-3xl font-semibold">Start with a 15-minute review call</h2>
            <p className="mt-3 max-w-xl text-white/70">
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
