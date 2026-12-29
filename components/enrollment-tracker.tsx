"use client";

import { useState, type FormEvent } from "react";
import {
  DRAFT_DISCLOSURE_BODY,
  DRAFT_DISCLOSURE_TITLE,
  DRAFT_DISCLOSURE_VERSION,
  DRAFT_VERBAL_SCRIPT_BODY,
  STAFF_ONLY_STEPS,
  ZOOM_ONBOARDING_HOSTS,
} from "@/lib/enrollment/disclosures";
import {
  DEFAULT_WIRE_STEP_POSITION,
  ENROLLMENT_STEP_LABELS,
  canCompleteStep,
  enrollmentStepOrder,
  normalizeCompletedSteps,
  type EnrollmentStep,
  type WireStepPosition,
} from "@/lib/enrollment/steps";

export function EnrollmentTracker({
  merchantId,
  completed,
  canAct,
  role,
  wirePosition = DEFAULT_WIRE_STEP_POSITION,
}: {
  merchantId: string;
  completed: string[];
  canAct: boolean;
  role: string;
  wirePosition?: WireStepPosition;
}) {
  const [steps, setSteps] = useState(normalizeCompletedSteps(completed));
  const [error, setError] = useState<string | null>(null);
  const staff = role === "admin" || role === "staff";
  const order = enrollmentStepOrder(wirePosition);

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
      {wirePosition === "after_esign" ? (
        <li className="rounded-2xl border border-line bg-cream p-3 text-sm text-muted">
          Wire collection currently defaults to after e-sign. Collecting a wire on the
          closing call, before signed agreements, needs compliance and attorney review
          under advance-fee rules.
        </li>
      ) : (
        <li className="rounded-2xl border border-line bg-cream p-3 text-sm text-danger">
          Wire is configured on the closing call, before signed agreements. This needs
          compliance and attorney review under advance-fee rules.
        </li>
      )}
      {order.map((step, index) => {
        const done = steps.includes(step);
        const unlocked = canCompleteStep(step, steps, wirePosition);
        const staffOnly = (STAFF_ONLY_STEPS as readonly string[]).includes(step);
        const merchantOnly = step === "disclosures" || step === "esign";
        const allowed =
          canAct &&
          unlocked &&
          !done &&
          (!staffOnly || staff) &&
          (!merchantOnly || role === "merchant");
        return (
          <li key={step} className="rounded-2xl border border-line bg-card p-4">
            <p className="text-xs font-semibold tracking-wide text-emerald uppercase">Step {index + 1}</p>
            <p className="font-medium text-navy">{ENROLLMENT_STEP_LABELS[step]}</p>
            <p className="text-sm text-muted">
              {done
                ? "Completed"
                : unlocked
                  ? staffOnly && !staff
                    ? "Waiting for staff"
                    : merchantOnly && role !== "merchant"
                      ? "Waiting for the merchant"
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
    if (step === "sales_close") {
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
      onSubmit({ reliantAccountConfirmed: true });
    } else if (step === "zoom_onboarding") {
      onSubmit({
        zoomScheduledAt: String(form.get("zoomScheduledAt") || ""),
        zoomAgenda: String(form.get("zoomAgenda") || ""),
        zoomNotes: String(form.get("zoomNotes") || ""),
        zoomHost: String(form.get("zoomHost") || ""),
        zoomCompleted: form.get("zoomCompleted") === "on",
      });
    } else if (step === "wire") {
      onSubmit({
        wireStatus: String(form.get("wireStatus") || "expected"),
        wireAmount: Number(form.get("wireAmount") || 0),
        wireDate: String(form.get("wireDate") || ""),
        wireReference: String(form.get("wireReference") || ""),
        wirePurpose: String(form.get("wirePurpose") || ""),
      });
    } else if (step === "citadel_setup") {
      onSubmit({ citadelSetupConfirmed: form.get("citadelSetupConfirmed") === "on" });
    } else if (step === "outstanding_documents") {
      onSubmit({
        outstandingDocumentsCleared: form.get("outstandingDocumentsCleared") === "on",
      });
    } else {
      onSubmit({
        achDay: String(form.get("achDay") || ""),
        weeklyAmount: Number(form.get("weeklyAmount") || 0),
        weeklyDrawConfirmed: form.get("weeklyDrawConfirmed") === "on",
      });
    }
  }

  return (
    <form onSubmit={handle} className="mt-4 space-y-3 text-sm">
      {step === "sales_close" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="planReviewed" required />
          <span>Sales close is complete. The plan and cost sheet were reviewed.</span>
        </label>
      ) : null}
      {step === "disclosures" ? (
        <div className="space-y-3">
          <p className="font-medium text-navy">{DRAFT_DISCLOSURE_TITLE}</p>
          <pre className="whitespace-pre-wrap rounded-2xl bg-cream p-3 text-xs">{DRAFT_DISCLOSURE_BODY}</pre>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="disclosureAccepted" required />
            <span>I have read this disclosure, including the 5-business-day cancellation window notice.</span>
          </label>
        </div>
      ) : null}
      {step === "verbal_yes" ? (
        <div className="grid gap-3">
          <p className="text-xs text-muted">{DRAFT_VERBAL_SCRIPT_BODY}</p>
          <input className="rounded-2xl border border-line px-3 py-2" name="zoomLink" placeholder="Zoom link" required />
          <p className="text-xs text-muted">Upload a recording file name or store a provider recording ID.</p>
          <input className="rounded-2xl border border-line px-3 py-2" name="recordingFileName" placeholder="Recording file name" />
          <input className="rounded-2xl border border-line px-3 py-2" name="providerRecordingId" placeholder="Provider recording ID" />
          <label className="flex items-start gap-2">
            <input type="checkbox" name="attestedScriptRead" required />
            <span>I attest that the versioned verbal-yes script was read.</span>
          </label>
        </div>
      ) : null}
      {step === "signer_verification" ? (
        <div className="grid gap-3">
          <input className="rounded-2xl border border-line px-3 py-2" name="signerFullName" placeholder="Signer name" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="signerTitle" placeholder="Title" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="ownershipPercent" type="number" min="0" max="100" placeholder="Ownership %" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="idFileName" placeholder="ID file name" required />
          <textarea className="rounded-2xl border border-line px-3 py-2" name="signerNotes" placeholder="Staff verification notes" />
        </div>
      ) : null}
      {step === "esign" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="esignConfirmed" required />
          <span>Send and record one packet: FinNova enrollment, Reliant account/ACH agreement, and Citadel enrollment if selected. Demo mode uses the mock e-sign adapter.</span>
        </label>
      ) : null}
      {step === "reliant_handoff" ? (
        <p className="text-xs text-muted">
          Open the Reliant (RAM) account. Weekly draw setup happens after outreach unlocks.
        </p>
      ) : null}
      {step === "zoom_onboarding" ? (
        <div className="grid gap-3">
          <select className="rounded-2xl border border-line px-3 py-2" name="zoomHost" required defaultValue="">
            <option value="" disabled>
              Call host
            </option>
            {ZOOM_ONBOARDING_HOSTS.map((host) => (
              <option key={host} value={host}>
                {host}
              </option>
            ))}
          </select>
          <input className="rounded-2xl border border-line px-3 py-2" name="zoomScheduledAt" type="datetime-local" required />
          <textarea className="rounded-2xl border border-line px-3 py-2" name="zoomAgenda" placeholder="Agenda: agreements, Reliant, Citadel, outstanding documents" required />
          <textarea className="rounded-2xl border border-line px-3 py-2" name="zoomNotes" placeholder="Call notes" />
          <label className="flex items-start gap-2">
            <input type="checkbox" name="zoomCompleted" required />
            <span>Mark the onboarding call complete.</span>
          </label>
        </div>
      ) : null}
      {step === "wire" ? (
        <div className="grid gap-3">
          <select className="rounded-2xl border border-line px-3 py-2" name="wireStatus" defaultValue="expected">
            <option value="expected">Expected</option>
            <option value="received">Received</option>
          </select>
          <input className="rounded-2xl border border-line px-3 py-2" name="wireAmount" type="number" min="1" step="0.01" placeholder="Amount" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="wireDate" type="date" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="wireReference" placeholder="Reference" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="wirePurpose" placeholder="Purpose" required />
        </div>
      ) : null}
      {step === "citadel_setup" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="citadelSetupConfirmed" required />
          <span>Citadel setup is complete, or Citadel was not selected.</span>
        </label>
      ) : null}
      {step === "outstanding_documents" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="outstandingDocumentsCleared" required />
          <span>Outstanding documents are cleared. Creditor outreach unlocks after this step.</span>
        </label>
      ) : null}
      {step === "weekly_draw" ? (
        <div className="grid gap-3">
          <input className="rounded-2xl border border-line px-3 py-2" name="achDay" placeholder="ACH day" defaultValue="Monday" required />
          <input className="rounded-2xl border border-line px-3 py-2" name="weeklyAmount" type="number" min="1" placeholder="Weekly amount" required />
          <label className="flex items-start gap-2">
            <input type="checkbox" name="weeklyDrawConfirmed" required />
            <span>Weekly draw is set up.</span>
          </label>
        </div>
      ) : null}
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">
        Complete step
      </button>
    </form>
  );
}
