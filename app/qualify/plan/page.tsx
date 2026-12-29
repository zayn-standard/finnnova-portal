import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PlanSelector } from "@/components/plan-selector";
import { loadCitadelTiers } from "@/lib/data/config";
import { getQualificationSession } from "@/lib/data/qualification";
import { QUALIFICATION_COOKIE } from "@/lib/session-cookie";

export const metadata = {
  title: "Plan and cost sheet",
};

export default async function PlanPage() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(QUALIFICATION_COOKIE)?.value;
  if (!sessionId) {
    redirect("/qualify");
  }
  const session = await getQualificationSession(sessionId);
  if (!session) {
    redirect("/qualify");
  }
  if (!session.qualified || !session.costSheet) {
    redirect("/qualify/declined");
  }

  const tiers = await loadCitadelTiers();

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">Qualified file</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Review the plan and cost sheet</h1>
      <p className="mt-3 text-muted">
        After this review, enrollment continues with sales close, disclosures,
        recorded verbal yes, signer verification, Zoom onboarding, e-sign, then
        the wire (after e-sign until compliance approves an earlier wire),
        Reliant, Citadel, outstanding documents, creditor outreach, and the
        weekly draw. This sheet shows only the program fee, the weekly split,
        and the optional Citadel price.
      </p>
      {session.override ? (
        <p className="mt-4 rounded-sm border border-line bg-card px-4 py-3 text-sm text-navy">
          This file proceeded after an admin override recorded on{" "}
          {new Date(session.override.createdAt).toLocaleString()}.
        </p>
      ) : null}
      <div className="mt-8">
        <PlanSelector initialSheet={session.costSheet} tiers={tiers} />
      </div>
    </main>
  );
}
