import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 md:grid-cols-[1.3fr_0.7fr] md:items-center">
          <div>
            <p className="text-sm tracking-[0.22em] text-gold-soft uppercase">
              FinNova LLC d/b/a Finnova Relief
            </p>
            <h1 className="mt-4 max-w-2xl font-serif text-4xl leading-tight md:text-5xl">
              A single portal for merchant onboarding, ISO partners, and staff
              operations.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              FinNova is a Florida business debt settlement company. Merchants
              start with a qualification review. ISO partners refer merchants
              through a unique link. Staff keep the file, the disclosures, and
              the audit trail in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/qualify"
                className="rounded-sm bg-gold px-5 py-3 text-sm font-semibold text-navy-deep hover:bg-gold-soft"
              >
                Start merchant qualification
              </Link>
              <Link
                href="/iso"
                className="rounded-sm border border-white/30 px-5 py-3 text-sm text-white hover:bg-white/5"
              >
                ISO partner information
              </Link>
            </div>
          </div>
          <aside className="rounded-sm border border-white/10 bg-white/5 p-6">
            <p className="text-sm tracking-wide text-gold-soft uppercase">
              Phase 1 portal
            </p>
            <ul className="mt-4 space-y-3 text-sm text-white/85">
              <li>Public qualification with related entities, bank-statement addresses, and unsecured debts</li>
              <li>Automatic decline when a restricted state is present</li>
              <li>Plan and cost sheet: fee, weekly split, optional Citadel price</li>
              <li>ISO referral links that stay inactive until onboarding documents are on file</li>
            </ul>
          </aside>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 py-16 md:grid-cols-3">
        {[
          {
            title: "Merchants",
            body: "Enter business, owner, entity, banking, and debt information. If the file qualifies, review the program fee and weekly split before later disclosure and signing steps.",
          },
          {
            title: "ISO partners",
            body: "Each ISO receives a unique referral URL. The link tags referred merchants to that ISO and remains inactive until the agreement, W-9, and ACH information are marked on file.",
          },
          {
            title: "Staff",
            body: "The schema is ready for dashboards, the creditor desk, commission reports, and an append-only audit log. Role-based access keeps each party on its own records.",
          },
        ].map((card) => (
          <article key={card.title} className="rounded-sm border border-line bg-card p-6">
            <h2 className="font-serif text-2xl text-navy">{card.title}</h2>
            <p className="mt-3 text-muted">{card.body}</p>
          </article>
        ))}
      </section>

      <section className="border-y border-line bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="font-serif text-3xl text-navy">How onboarding will run</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              "Qualification form",
              "Plan and cost sheet",
              "Disclosures, verbal yes, and signer check",
              "E-sign packet and Zoom onboarding call",
            ].map((step, index) => (
              <li key={step} className="rounded-sm bg-cream p-4">
                <span className="text-xs tracking-wide text-gold uppercase">
                  Step {index + 1}
                </span>
                <p className="mt-2 font-medium text-navy">{step}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-muted">
            Steps 3 and 4 are reserved for a later phase. The database already
            includes disclosure, verbal-yes, signer, e-sign, and Reliant account
            tables.
          </p>
        </div>
      </section>
    </main>
  );
}
