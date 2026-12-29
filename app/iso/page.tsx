import Link from "next/link";

export const metadata = {
  title: "ISO partners",
};

export default function IsoPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">ISO partners</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Referral program</h1>
      <p className="mt-4 text-muted">
        Each ISO receives a unique referral URL in the form{" "}
        <code className="rounded-sm bg-card px-1">/r/[code]</code>. A merchant who
        starts from an active link is tagged to that ISO. The link stays inactive
        until the ISO agreement, W-9, and ACH information are marked on file.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <article className="rounded-sm border border-line bg-card p-5">
          <h2 className="font-serif text-xl text-navy">Tiers</h2>
          <p className="mt-2 text-sm text-muted">
            Founding ISOs (the first 20) are stored at 20%. Later ISOs are stored
            at 15%. A future 25% level-up exists with a threshold still to be
            decided; the rate and threshold live on the ISO tier records, not in
            application code.
          </p>
        </article>
        <article className="rounded-sm border border-line bg-card p-5">
          <h2 className="font-serif text-xl text-navy">Later phase</h2>
          <p className="mt-2 text-sm text-muted">
            The ISO dashboard, scripts, guides, marketing materials, and monthly
            commission reports are reserved for a later phase. Commission report
            tables are already in the schema.
          </p>
        </article>
      </div>
      <p className="mt-8 text-sm text-muted">
        Local demo codes (when Supabase is not configured): active{" "}
        <Link href="/r/FOUNDING1" className="text-navy underline">
          /r/FOUNDING1
        </Link>
        , inactive{" "}
        <Link href="/r/PENDING1" className="text-navy underline">
          /r/PENDING1
        </Link>
        .
      </p>
    </main>
  );
}
