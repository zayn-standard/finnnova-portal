import { FadeIn } from "@/components/fade-in";
import { ButtonLink, Card, Disclaimer, Eyebrow } from "@/components/ui";
import { AdvanceSelfCheck } from "@/components/mca-self-check";
import { WeeklyExplainer } from "@/components/weekly-explainer";
import { DraftBanner } from "@/components/draft-banner";
import { EDUCATION, FAQS, PROBLEM_CARDS, PROGRAM_STEPS } from "@/lib/marketing/copy";
import { loadProgramSettings } from "@/lib/data/config";

export default async function HomePage() {
  const settings = await loadProgramSettings();
  return (
    <main>
      <section className="relative overflow-hidden bg-navy-deep text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(20,150,122,0.28),transparent_42%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1.15fr_0.85fr] md:px-6 md:py-24">
          <FadeIn>
            <Eyebrow tone="onDark">Business debt, explained clearly</Eyebrow>
            <h1 className="mt-4 max-w-3xl text-4xl leading-tight font-semibold tracking-tight md:text-6xl">
              Daily and weekly debits on short-term working capital can choke the cash your business just earned.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/75">
              Stacked business advances often pull from the same deposits. FinNova Relief
              helps owners see the problem in plain English, then review whether a
              structured settlement program is a fit. Results vary. This is not a loan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
              <ButtonLink href="/iso" variant="secondary">
                Become a partner
              </ButtonLink>
            </div>
            <p className="mt-6 text-sm text-white/60">
              For businesses with $50,000+ in eligible business debt. Not available in WA, NJ, or PA. Other states stay in review until approved.
            </p>
          </FadeIn>
          <FadeIn delay={0.08}>
            <aside className="glass rounded-[1.5rem] p-6 text-ink">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#0f7a62] uppercase">
                What owners usually feel first
              </p>
              <ul className="mt-4 space-y-4 text-sm">
                <li>Debits land before the day’s deposits can be used.</li>
                <li>A newer advance is covering an older one.</li>
                <li>A UCC lien, demand letter, or lawsuit has entered the picture.</li>
                <li>The books show sales, but the account still runs thin.</li>
              </ul>
            </aside>
          </FadeIn>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-8 md:px-6">
        <DraftBanner />
      </div>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-16 md:grid-cols-2 md:px-6 lg:grid-cols-4">
        {PROBLEM_CARDS.map((card) => (
          <Card key={card.title}>
            <h2 className="text-lg font-semibold text-ink">{card.title}</h2>
            <p className="mt-2 text-sm text-muted">{card.body}</p>
          </Card>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 md:px-6">
        <AdvanceSelfCheck />
      </section>

      <section className="border-y border-line bg-card/70">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
          <Eyebrow>Subject-matter briefing</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold">How short-term working capital, stacking, and collection pressure actually work</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {EDUCATION.map((item) => (
              <Card key={item.title}>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <Eyebrow>Program path</Eyebrow>
        <h2 className="mt-3 text-3xl font-semibold">How the program works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {PROGRAM_STEPS.map((step, index) => (
            <li key={step.title} className="rounded-[1.15rem] border border-line bg-card p-5">
              <span className="text-xs font-semibold tracking-wide text-emerald uppercase">
                Step {index + 1}
              </span>
              <p className="mt-2 font-semibold">{step.title}</p>
              <p className="mt-2 text-sm text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-card/70">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
          <Eyebrow>Program math</Eyebrow>
          <h2 className="mt-3 text-3xl font-semibold">See what the weekly payment is made of</h2>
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
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-2 md:px-6">
        <Card>
          <Eyebrow>Who it is for</Eyebrow>
          <h2 className="mt-3 text-2xl font-semibold">Built for operating businesses with material unsecured debt</h2>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            <li>At least $50,000 in eligible business debt</li>
            <li>Owners who need the debit picture explained before any enrollment step</li>
            <li>Not available in Washington, New Jersey, or Pennsylvania</li>
          </ul>
          <div className="mt-5">
            <ButtonLink href="/who-we-help" variant="light">Who we help</ButtonLink>
          </div>
        </Card>
        <Card>
          <Eyebrow>Partners</Eyebrow>
          <h2 className="mt-3 text-2xl font-semibold">Become a partner</h2>
          <p className="mt-3 text-sm text-muted">
            ISO partners receive a unique referral link. Commission is based on
            FinNova fees actually collected. Level-ups are described on the partner page.
          </p>
          <div className="mt-5">
            <ButtonLink href="/iso" variant="light">View the partner program</ButtonLink>
          </div>
        </Card>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 md:px-6">
        <Eyebrow>FAQ</Eyebrow>
        <h2 className="mt-3 text-3xl font-semibold">Questions owners ask first</h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((item) => (
            <Card key={item.q}>
              <h3 className="font-semibold">{item.q}</h3>
              <p className="mt-2 text-sm text-muted">{item.a}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-navy-deep text-white">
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
