import { EmbedReferForm } from "@/components/embed-refer-form";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";

export const metadata = {
  title: "Refer a business",
  robots: { index: false, follow: false },
};

/**
 * A partner's referral form, meant to sit inside an iframe on the partner's
 * own site. The root layout still renders the site header and footer, so this
 * page hides them and shows the form alone. The CSP for /embed allows framing
 * (see next.config.ts).
 */
export default async function EmbedReferPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const iso = await findIsoByReferralCode(code);
  const active = Boolean(iso && isoReferralIsActive(iso));

  return (
    <>
      <style>{`body > header, body > footer { display: none !important; }`}</style>
      <main className="mx-auto w-full max-w-md px-3 py-4">
        {active && iso ? (
          <EmbedReferForm code={iso.referralCode} />
        ) : (
          <p className="rounded-2xl border border-line bg-card p-5 text-sm text-ink">
            This partner link is not active yet. The partner needs to sign their agreement first.
          </p>
        )}
      </main>
    </>
  );
}
