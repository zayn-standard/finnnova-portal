import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getQualificationSession } from "@/lib/data/qualification";
import { QUALIFICATION_COOKIE } from "@/lib/session-cookie";

export const metadata = {
  title: "Unable to proceed",
};

function declineCopy(reasons: string[]): { title: string; body: string } {
  if (reasons.includes("other_program")) {
    return {
      title: "Another program is already on file",
      body: "FinNova does not dual-enroll. Written cancellation of the other program is required before this file can proceed.",
    };
  }
  if (reasons.includes("ineligible_debt")) {
    return {
      title: "This file lists debt the program cannot enroll",
      body: "The current setting rejects a file that includes secured, consumer, or personal debt. Whether mixed files should instead strip those debts is still an open owner decision.",
    };
  }
  if (reasons.includes("prior_decline")) {
    return {
      title: "This file was already declined",
      body: "A previous qualification for this business or owner was declined. The decision stays on file, and a new submission cannot be used to get around it. If you believe this is an error, contact FinNova staff. Only an admin can override a decline, and that override is recorded.",
    };
  }
  if (reasons.includes("restricted_state") && reasons.includes("minimum_debt")) {
    return {
      title: "We are unable to offer a program at this time",
      body: "Based on the information provided, this file does not meet FinNova’s current qualification requirements. We appreciate you taking the time to apply. This decision is final unless an admin records an override.",
    };
  }
  if (reasons.includes("minimum_debt")) {
    return {
      title: "We are unable to offer a program at this time",
      body: "The total unsecured business debt listed on this file is below the current minimum required to qualify. We appreciate you taking the time to apply. This decision is kept on file and cannot be reversed by submitting the form again.",
    };
  }
  return {
    title: "We are unable to offer a program at this time",
    body: "Based on the information provided, FinNova cannot enroll this business. We appreciate you taking the time to apply. This decision is kept on file and cannot be reversed by submitting the form again.",
  };
}

export default async function DeclinedPage() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(QUALIFICATION_COOKIE)?.value;
  if (!sessionId) {
    redirect("/qualify");
  }
  const session = await getQualificationSession(sessionId);
  if (!session) {
    redirect("/qualify");
  }
  if (session.qualified) {
    redirect("/qualify/plan");
  }

  const copy = declineCopy(session.decision.declineReasons);

  return (
    <main className="mx-auto max-w-2xl px-4 py-16 md:px-6">
      <div className="rounded-2xl border border-line bg-card p-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-emerald uppercase">Qualification result</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">{copy.title}</h1>
        <p className="mt-4 text-muted">{copy.body}</p>
        <p className="mt-6 text-sm text-muted">
          FinNova LLC d/b/a Finnova Relief · finnnovarelief.com
        </p>
        <Link href="/" className="mt-8 inline-block text-sm text-navy underline">
          Return to the homepage
        </Link>
      </div>
    </main>
  );
}
