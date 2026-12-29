export const metadata = {
  title: "Portal",
};

export default function PortalPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">App shell</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">FinNova portal</h1>
      <p className="mt-3 text-muted">
        This shell will hold staff, ISO, and merchant dashboards. Phase 1 keeps
        the public qualification path live and leaves authenticated workspaces
        for a later phase.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          ["Staff", "Merchant files, creditor desk, and audit review"],
          ["ISO", "Referral link, materials, and commission reports"],
          ["Merchant", "Onboarding steps, disclosures, and documents"],
        ].map(([title, body]) => (
          <article key={title} className="rounded-sm border border-line bg-card p-5">
            <h2 className="font-serif text-xl text-navy">{title}</h2>
            <p className="mt-2 text-sm text-muted">{body}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
