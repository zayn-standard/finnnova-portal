"use client";

import { useState, type FormEvent } from "react";
import {
  DRAFT_DISCLOSURE_BODY,
  DRAFT_DISCLOSURE_TITLE,
  DRAFT_DISCLOSURE_VERSION,
  DRAFT_VERBAL_SCRIPT_BODY,
  STAFF_ONLY_STEPS,
} from "@/lib/enrollment/disclosures";
import {
  ENROLLMENT_STEP_LABELS,
  ENROLLMENT_STEPS,
  canCompleteStep,
  type EnrollmentStep,
} from "@/lib/enrollment/steps";

export function EnrollmentTracker({
  merchantId,
  completed,
  canAct,
  role,
}: {
  merchantId: string;
  completed: string[];
  canAct: boolean;
  role: string;
}) {
  const [steps, setSteps] = useState(completed);
  const [error, setError] = useState<string | null>(null);
  const staff = role === "admin" || role === "staff";

  async function complete(step: EnrollmentStep, extra: Record<string, unknown>) {
    setError(null);
    const response = await fetch("/api/enrollment/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ merchantId, step, ...extra }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      setError(data.error || "Step could not be completed.");
      return;
    }
    setSteps((current) => [...current, step]);
  }

  return (
    <ol className="space-y-3">
      {ENROLLMENT_STEPS.map((step, index) => {
        const done = steps.includes(step);
        const unlocked = canCompleteStep(step, steps);
        const staffOnly = (STAFF_ONLY_STEPS as readonly string[]).includes(step);
        const allowed = canAct && unlocked && !done && (!staffOnly || staff);
        return (
          <li key={step} className="rounded-sm border border-line bg-card p-4">
            <p className="text-xs tracking-wide text-gold uppercase">Step {index + 1}</p>
            <p className="font-medium text-navy">{ENROLLMENT_STEP_LABELS[step]}</p>
            <p className="text-sm text-muted">
              {done
                ? "Completed"
                : unlocked
                  ? staffOnly && !staff
                    ? "Waiting for staff"
                    : "Unlocked"
                  : "Locked until the previous step is complete"}
            </p>
            {allowed ? (
              <StepForm step={step} onSubmit={(extra) => void complete(step, extra)} />
            ) : null}
          </li>
        );
      })}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </ol>
  );
}

function StepForm({
  step,
  onSubmit,
}: {
  step: EnrollmentStep;
  onSubmit: (extra: Record<string, unknown>) => void;
}) {
  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (step === "plan_review") {
      onSubmit({ planReviewed: form.get("planReviewed") === "on" });
    } else if (step === "disclosures") {
      onSubmit({
        disclosureAccepted: form.get("disclosureAccepted") === "on",
        disclosureVersionId: DRAFT_DISCLOSURE_VERSION,
      });
    } else if (step === "verbal_yes") {
      onSubmit({
        zoomLink: String(form.get("zoomLink") || ""),
        recordingFileName: String(form.get("recordingFileName") || "") || undefined,
        providerRecordingId: String(form.get("providerRecordingId") || "") || undefined,
        attestedScriptRead: form.get("attestedScriptRead") === "on",
      });
    } else if (step === "signer_verification") {
      onSubmit({
        signerFullName: String(form.get("signerFullName") || ""),
        signerTitle: String(form.get("signerTitle") || ""),
        ownershipPercent: Number(form.get("ownershipPercent") || 0),
        idFileName: String(form.get("idFileName") || ""),
        signerNotes: String(form.get("signerNotes") || ""),
      });
    } else if (step === "esign") {
      onSubmit({ esignConfirmed: form.get("esignConfirmed") === "on" });
    } else if (step === "reliant_handoff") {
      onSubmit({
        achDay: String(form.get("achDay") || ""),
        weeklyAmount: Number(form.get("weeklyAmount") || 0),
      });
    } else {
      onSubmit({
        zoomScheduledAt: String(form.get("zoomScheduledAt") || ""),
        zoomAgenda: String(form.get("zoomAgenda") || ""),
        zoomNotes: String(form.get("zoomNotes") || ""),
        zoomCompleted: form.get("zoomCompleted") === "on",
      });
    }
  }

  return (
    <form onSubmit={handle} className="mt-4 space-y-3 text-sm">
      {step === "plan_review" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="planReviewed" required />
          <span>I reviewed the plan and cost sheet. The sheet shows the program fee and weekly split only.</span>
        </label>
      ) : null}
      {step === "disclosures" ? (
        <div className="space-y-3">
          <p className="font-medium text-navy">{DRAFT_DISCLOSURE_TITLE}</p>
          <pre className="whitespace-pre-wrap rounded-sm bg-cream p-3 text-xs">{DRAFT_DISCLOSURE_BODY}</pre>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="disclosureAccepted" required />
            <span>I have read this disclosure, including the 5-business-day cancellation window notice.</span>
          </label>
        </div>
      ) : null}
      {step === "verbal_yes" ? (
        <div className="grid gap-3">
          <p className="text-xs text-muted">{DRAFT_VERBAL_SCRIPT_BODY}</p>
          <input className="rounded-sm border border-line px-3 py-2" name="zoomLink" placeholder="Zoom link" required />
          <input className="rounded-sm border border-line px-3 py-2" name="recordingFileName" placeholder="Recording file name" />
          <input className="rounded-sm border border-line px-3 py-2" name="providerRecordingId" placeholder="Provider recording ID" />
          <label className="flex items-start gap-2">
            <input type="checkbox" name="attestedScriptRead" required />
            <span>I attest that the versioned verbal-yes script was read.</span>
          </label>
        </div>
      ) : null}
      {step === "signer_verification" ? (
        <div className="grid gap-3">
          <input className="rounded-sm border border-line px-3 py-2" name="signerFullName" placeholder="Signer name" required />
          <input className="rounded-sm border border-line px-3 py-2" name="signerTitle" placeholder="Title" required />
          <input className="rounded-sm border border-line px-3 py-2" name="ownershipPercent" type="number" min="0" max="100" placeholder="Ownership %" required />
          <input className="rounded-sm border border-line px-3 py-2" name="idFileName" placeholder="ID file name" required />
          <textarea className="rounded-sm border border-line px-3 py-2" name="signerNotes" placeholder="Staff verification notes" />
        </div>
      ) : null}
      {step === "esign" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="esignConfirmed" required />
          <span>Send and record one packet: FinNova enrollment, Reliant account/ACH agreement, and Citadel enrollment if selected. Demo mode uses the mock e-sign adapter.</span>
        </label>
      ) : null}
      {step === "reliant_handoff" ? (
        <div className="grid gap-3">
          <p className="text-xs text-muted">RAM Payment LLC dba Reliant. Demo mode uses the mock Reliant client.</p>
          <input className="rounded-sm border border-line px-3 py-2" name="achDay" placeholder="ACH day" defaultValue="Monday" required />
          <input className="rounded-sm border border-line px-3 py-2" name="weeklyAmount" type="number" min="1" placeholder="Weekly amount" required />
        </div>
      ) : null}
      {step === "zoom_onboarding" ? (
        <div className="grid gap-3">
          <input className="rounded-sm border border-line px-3 py-2" name="zoomScheduledAt" type="datetime-local" required />
          <textarea className="rounded-sm border border-line px-3 py-2" name="zoomAgenda" placeholder="Agenda and checklist" required />
          <textarea className="rounded-sm border border-line px-3 py-2" name="zoomNotes" placeholder="Call notes" />
          <label className="flex items-start gap-2">
            <input type="checkbox" name="zoomCompleted" required />
            <span>Mark the onboarding call complete.</span>
          </label>
        </div>
      ) : null}
      <button className="rounded-sm bg-navy px-3 py-2 text-sm text-white" type="submit">
        Complete step
      </button>
    </form>
  );
}
