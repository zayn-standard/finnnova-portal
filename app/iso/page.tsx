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
          <h2 className="font-serif text-xl text-navy">Commission</h2>
          <p className="mt-2 text-sm text-muted">
            The public program advertises a 15% standard rate. A starting offer
            can be negotiated with admin, defaulting to 20%. Level-ups to 25% at
            10 active enrollments and 30% at 20 active enrollments apply going
            forward only. Thresholds and rates are stored in the database.
          </p>
        </article>
        <article className="rounded-sm border border-line bg-card p-5">
          <h2 className="font-serif text-xl text-navy">ISO portal</h2>
          <p className="mt-2 text-sm text-muted">
            After login, ISOs can see referred merchant statuses, earned
            commissions, monthly statements, resources, training, and their
            document center.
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
