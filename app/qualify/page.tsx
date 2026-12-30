import { cookies } from "next/headers";
import { QualificationForm } from "@/components/qualification-form";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { REFERRAL_COOKIE } from "@/lib/session-cookie";

export const metadata = {
  title: "Merchant qualification",
};

export default async function QualifyPage() {
  const cookieStore = await cookies();
  const referralCode = cookieStore.get(REFERRAL_COOKIE)?.value ?? null;
  let referralActive = false;
  if (referralCode) {
    const iso = await findIsoByReferralCode(referralCode);
    referralActive = Boolean(iso && isoReferralIsActive(iso));
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-6 md:py-12">
      <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Merchant intake</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">Tell us about the debt picture</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
        Share the business, ownership, bank-statement, and unsecured debt
        information. Qualification is a hard gate. A declined file cannot proceed
        and cannot be resubmitted to get around the decision. This review is not
        an offer to settle any debt.
      </p>
      <div className="mt-6 border border-line bg-card p-5 md:p-7">
        <QualificationForm
          referralCode={referralCode}
          referralActive={referralActive}
        />
      </div>
    </main>
  );
}
