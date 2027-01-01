import { cookies } from "next/headers";
import { QualificationForm, type QualificationFormValues } from "@/components/qualification-form";
import { findIsoByReferralCode, isoReferralIsActive } from "@/lib/data/isos";
import { loadQualificationDraft } from "@/lib/data/qualification";
import { REFERRAL_COOKIE } from "@/lib/session-cookie";

export const metadata = {
  title: "Merchant qualification",
};

export default async function QualifyPage({
  searchParams,
}: {
  searchParams: Promise<{ resume?: string | string[]; ref?: string | string[] }>;
}) {
  const { resume, ref } = await searchParams;
  const resumeParam = Array.isArray(resume) ? resume[0] : resume;
  const referralInactive = (Array.isArray(ref) ? ref[0] : ref) === "inactive";

  // A saved form opened on another device: the draft carries the fields and the partner.
  const draft = resumeParam ? await loadQualificationDraft(resumeParam) : null;
  const resumeMissing = Boolean(resumeParam) && !draft;

  const cookieStore = await cookies();
  const referralCode = draft?.referralCode ?? cookieStore.get(REFERRAL_COOKIE)?.value ?? null;
  let referralActive = false;
  if (referralCode) {
    const iso = await findIsoByReferralCode(referralCode);
    referralActive = Boolean(iso && isoReferralIsActive(iso));
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-6 md:py-12">
      <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Merchant intake</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">Submit the business and debt file</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
        Share the business, ownership, bank-statement, and unsecured debt
        information. A declined file cannot proceed and cannot be resubmitted
        to get around the decision. This review is not an offer to settle any debt.
      </p>
      {draft ? (
        <p className="mt-4 rounded-md border border-line bg-card px-4 py-3 text-sm text-ink">
          Welcome back. Your saved answers are filled in below. Check them and finish when you are ready.
        </p>
      ) : null}
      {referralInactive ? (
        <p className="mt-4 rounded-md border border-line bg-card px-4 py-3 text-sm text-ink">
          That partner link is not active yet, so no partner is attached. You can still start your file below.
        </p>
      ) : null}
      {resumeMissing ? (
        <p className="mt-4 rounded-md border border-line bg-card px-4 py-3 text-sm text-ink">
          That saved link has expired or was already used. You can start a new form below.
        </p>
      ) : null}
      <div className="mt-6 rounded-3xl border border-line bg-card p-5 md:p-7">
        <QualificationForm
          referralCode={referralCode}
          referralActive={referralActive}
          initialValues={draft ? (draft.values as Partial<QualificationFormValues>) : undefined}
          resumeCode={draft?.resumeCode ?? null}
        />
      </div>
    </main>
  );
}
