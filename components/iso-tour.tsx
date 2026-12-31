"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export const ISO_TOUR_STEPS: Array<{ title: string; body: string }> = [
  {
    title: "Send a deal two ways",
    body:
      "Fill out the deal form with the client's details, or share your referral link and let the client start on their own. Either way the deal lands under My deals with your name on it.",
  },
  {
    title: "What qualifies",
    body:
      "Unsecured business debt of $50,000 and up, outside Washington, New Jersey, and Pennsylvania. Call it short-term working capital, and never tell a client to stop paying a creditor.",
  },
  {
    title: "How you get paid",
    body:
      "Your commission is your rate times the program fees FinNova actually collects, and it posts as client payments clear. Any estimate you see is an estimate, not a promise.",
  },
  {
    title: "Track every deal",
    body:
      "My deals shows each deal's stage, what is still missing, and who moves next. Open a deal to see the details and message the team about it.",
  },
  {
    title: "W-9 and payout details",
    body:
      "Both are needed before your first payout, not before your first deal. Add them from Home or under your name whenever you like.",
  },
];

/**
 * The first-sign-in tour: a dismissible panel at the top of Home, five short
 * steps, never a blocking modal. Skip and Done both record the tour as seen.
 */
export function IsoTour() {
  const [step, setStep] = useState(0);
  const [hidden, setHidden] = useState(false);
  const action = usePortalAction();
  const current = ISO_TOUR_STEPS[step];
  const last = step === ISO_TOUR_STEPS.length - 1;

  async function finish() {
    await action.run(() => postJson("/api/iso/tour", {}), {
      failure: "That did not save. You can close the tour and it will show again next time.",
      refresh: false,
      onSuccess: () => setHidden(true),
    });
  }

  if (hidden || !current) return null;

  return (
    <section
      className="rounded-3xl border border-line bg-card p-6"
      role="region"
      aria-labelledby="iso-tour-title"
      data-testid="iso-tour"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald uppercase">Quick tour</p>
        <p className="text-xs text-muted">
          {step + 1} of {ISO_TOUR_STEPS.length}
        </p>
      </div>
      <h2 id="iso-tour-title" className="mt-2 text-xl font-semibold tracking-tight text-ink">
        {current.title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{current.body}</p>
      <ol className="mt-4 flex gap-1.5" aria-hidden="true">
        {ISO_TOUR_STEPS.map((item, index) => (
          <li key={item.title} className={`h-1.5 w-8 rounded-full ${index <= step ? "bg-emerald" : "bg-cream"}`} />
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {step > 0 ? (
          <ActionButton type="button" variant="secondary" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={action.pending}>
            Back
          </ActionButton>
        ) : null}
        {last ? (
          <ActionButton type="button" state={action.state} pendingLabel="Saving" doneLabel="Done" onClick={() => void finish()}>
            Done
          </ActionButton>
        ) : (
          <ActionButton type="button" onClick={() => setStep((value) => Math.min(ISO_TOUR_STEPS.length - 1, value + 1))} disabled={action.pending}>
            Next
          </ActionButton>
        )}
        {!last ? (
          <ActionButton type="button" variant="ghost" state={action.state} pendingLabel="Saving" doneLabel="Done" onClick={() => void finish()}>
            Skip tour
          </ActionButton>
        ) : null}
      </div>
      <div className="mt-3">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </section>
  );
}
