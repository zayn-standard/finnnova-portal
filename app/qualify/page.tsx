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
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">Merchant intake</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Qualification form</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Provide business, entity, owner, bank-statement, and unsecured debt
        information. Qualification is a hard gate. A declined file cannot proceed
        and cannot be resubmitted to get around the decision.
      </p>
      <div className="mt-8">
        <QualificationForm
          referralCode={referralCode}
          referralActive={referralActive}
        />
      </div>
    </main>
  );
}
