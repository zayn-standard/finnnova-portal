import Link from "next/link";
import { ButtonLink, Card, Disclaimer, Eyebrow } from "@/components/ui";

export const metadata = {
  title: "ISO partners",
};

export default function IsoPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-14 md:px-6">
      {/* DRAFT marketing copy pending compliance review. */}
      <Eyebrow>ISO partners</Eyebrow>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold">Refer merchants into a program that starts by explaining the debt</h1>
      <p className="mt-4 max-w-2xl text-muted">
        The public program advertises a 15% standard commission on FinNova fees
        actually collected. Each ISO receives a unique referral URL. The link
        stays inactive until the agreement, W-9, and ACH information are on file.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Card>
          <h2 className="text-xl font-semibold">Advertised rate</h2>
          <p className="mt-2 text-4xl font-semibold text-emerald">15%</p>
          <p className="mt-2 text-sm text-muted">Public standard rate. Negotiated starting offers are admin-only and not advertised here.</p>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">What ISOs see</h2>
          <p className="mt-2 text-sm text-muted">
            Business name, stage, enrolled debt, and program fee. Bank details,
            debt schedules, and identity documents stay hidden.
          </p>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">Portal</h2>
          <p className="mt-2 text-sm text-muted">
            After login, ISOs can review referred files, commissions, statements,
            training, and the level dashboard.
          </p>
        </Card>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/login">ISO portal login</ButtonLink>
        <ButtonLink href="/qualify" variant="light">Merchant qualification</ButtonLink>
      </div>
      <p className="mt-8 text-sm text-muted">
        Local demo codes (when Supabase is not configured): active{" "}
        <Link href="/r/FOUNDING1" className="text-emerald underline">/r/FOUNDING1</Link>
        , inactive{" "}
        <Link href="/r/PENDING1" className="text-emerald underline">/r/PENDING1</Link>.
      </p>
      <div className="mt-6">
        <Disclaimer />
      </div>
    </main>
  );
}
