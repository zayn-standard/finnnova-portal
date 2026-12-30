"use client";

import { useState, type FormEvent } from "react";
import {
  ACTIVE_DISCLOSURE_TITLE,
  ACTIVE_DISCLOSURE_VERSION,
  ACTIVE_VERBAL_SCRIPT_BODY,
  DISCLOSURE_ADDRESS_ERROR,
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
  staffName,
  disclosureBody,
  wirePosition = DEFAULT_WIRE_STEP_POSITION,
}: {
  merchantId: string;
  completed: string[];
  canAct: boolean;
  role: string;
  staffName?: string;
  disclosureBody: string | null;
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
      <li className="rounded-xl bg-cream px-4 py-3 text-sm text-muted">
        The first payment is the first scheduled deposit into the Reliant account after signing.
      </li>
      {order.map((step, index) => {
        const done = steps.includes(step);
        const unlocked = canCompleteStep(step, steps, wirePosition);
        const staffOnly = (STAFF_ONLY_STEPS as readonly string[]).includes(step);
        const merchantOnly = step === "disclosures";
        const allowed =
          canAct &&
          unlocked &&
          !done &&
          (!staffOnly || staff) &&
          (!merchantOnly || role === "merchant");
        const current = !done && unlocked;
        return (
          <li
            key={step}
            className={`flex gap-4 rounded-2xl border p-4 transition ${
              done ? "border-emerald/30 bg-emerald-50/60" : current ? "border-coin bg-white shadow-[0_18px_40px_-30px_rgba(10,26,43,0.5)]" : "border-line bg-card opacity-70"
            }`}
          >
            <span
              className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                done ? "bg-emerald text-white" : current ? "bg-felt text-coin" : "bg-cream text-muted"
              }`}
              aria-hidden="true"
            >
              {done ? "✓" : index + 1}
            </span>
            <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{ENROLLMENT_STEP_LABELS[step]}</p>
            <p className="text-sm text-muted">
              {done
                ? "Completed"
                : unlocked
                  ? staffOnly && !staff
                    ? "Waiting for staff"
                    : merchantOnly && role !== "merchant"
                      ? "Waiting for the merchant"
                      : "Ready"
                  : "Locked until the previous step is complete"}
            </p>
            {step === "disclosures" ? (
              <div className="mt-3 space-y-3">
                <p className="font-medium text-navy">{ACTIVE_DISCLOSURE_TITLE}</p>
                {disclosureBody ? (
                  <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-cream p-3 text-xs">{disclosureBody}</pre>
                ) : (
                  <p className="text-sm text-danger">{DISCLOSURE_ADDRESS_ERROR}</p>
                )}
              </div>
            ) : null}
            {allowed && (step !== "disclosures" || disclosureBody) ? (
              <StepForm
                step={step}
                merchantId={merchantId}
                staffName={staffName || ""}
                onSubmit={(extra) => void complete(step, extra)}
                onError={setError}
              />
            ) : null}
            </div>
          </li>
        );
      })}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </ol>
  );
}

async function uploadEnrollmentFile(merchantId: string, kind: string, file: File) {
  const form = new FormData();
  form.set("merchantId", merchantId);
  form.set("kind", kind);
  form.set("file", file);
  const response = await fetch("/api/enrollment/upload", { method: "POST", body: form });
  const data = (await response.json()) as { ok: boolean; storagePath?: string; error?: string };
  if (!data.ok || !data.storagePath) {
    throw new Error(data.error || "Upload failed.");
  }
  return data.storagePath;
}

function StepForm({
  step,
  merchantId,
  staffName,
  onSubmit,
  onError,
}: {
  step: EnrollmentStep;
  merchantId: string;
  staffName: string;
  onSubmit: (extra: Record<string, unknown>) => void;
  onError: (message: string) => void;
}) {
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      if (step === "sales_close") {
        onSubmit({ planReviewed: form.get("planReviewed") === "on" });
      } else if (step === "disclosures") {
        onSubmit({
          disclosureAccepted: form.get("disclosureAccepted") === "on",
          disclosureVersionId: ACTIVE_DISCLOSURE_VERSION,
        });
      } else if (step === "verbal_yes") {
        const file = form.get("recording");
        if (!(file instanceof File) || file.size === 0) {
          onError("Upload the call recording before completing this step.");
          return;
        }
        const recordingStoragePath = await uploadEnrollmentFile(merchantId, "recording", file);
        onSubmit({
          zoomLink: String(form.get("zoomLink") || ""),
          recordingStoragePath,
          attestedScriptRead: form.get("attestedScriptRead") === "on",
        });
      } else if (step === "signer_verification") {
        const file = form.get("idDocument");
        if (!(file instanceof File) || file.size === 0) {
          onError("Upload the signer ID before completing this step.");
          return;
        }
        const idDocumentStoragePath = await uploadEnrollmentFile(merchantId, "id", file);
        onSubmit({
          signerFullName: String(form.get("signerFullName") || ""),
          signerTitle: String(form.get("signerTitle") || ""),
          ownershipPercent: Number(form.get("ownershipPercent") || 0),
          idDocumentStoragePath,
          staffAttested: form.get("staffAttested") === "on",
          staffAttestName: String(form.get("staffAttestName") || ""),
          signerNotes: String(form.get("signerNotes") || ""),
        });
      } else if (step === "esign") {
        const file = form.get("signedPacket");
        if (!(file instanceof File) || file.size === 0) {
          onError("Upload the signed packet before completing this step.");
          return;
        }
        const signedPacketPath = await uploadEnrollmentFile(merchantId, "signed_packet", file);
        onSubmit({
          esignProvider: String(form.get("esignProvider") || ""),
          esignEnvelopeId: String(form.get("esignEnvelopeId") || ""),
          signedPacketPath,
          esignMarkedSent: form.get("esignMarkedSent") === "on",
          esignMarkedSigned: form.get("esignMarkedSigned") === "on",
        });
      } else if (step === "reliant_handoff") {
        onSubmit({
          reliantAccountId: String(form.get("reliantAccountId") || ""),
          reliantClientId: String(form.get("reliantClientId") || "") || undefined,
          firstAchDate: String(form.get("firstAchDate") || ""),
          weeklyAmount: Number(form.get("weeklyAmount") || 0),
          reliantOpened: form.get("reliantOpened") === "on",
        });
      } else if (step === "zoom_onboarding") {
        onSubmit({
          zoomScheduledAt: String(form.get("zoomScheduledAt") || ""),
          zoomAgenda: String(form.get("zoomAgenda") || ""),
          zoomNotes: String(form.get("zoomNotes") || ""),
          zoomHost: String(form.get("zoomHost") || ""),
          zoomCompleted: form.get("zoomCompleted") === "on",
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
    } catch (caught) {
      onError(caught instanceof Error ? caught.message : "Upload failed.");
    }
  }

  const attestedAt = new Date().toISOString();

  return (
    <form onSubmit={(event) => void handle(event)} className="mt-4 space-y-3 text-sm">
      {step === "sales_close" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="planReviewed" required />
          <span>Sales close is complete. The plan and cost sheet were reviewed.</span>
        </label>
      ) : null}
      {step === "disclosures" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="disclosureAccepted" required />
          <span>I have read this disclosure, including the 5-business-day cancellation window and full refund of program fees.</span>
        </label>
      ) : null}
      {step === "verbal_yes" ? (
        <div className="grid gap-3">
          <p className="text-xs text-muted">{ACTIVE_VERBAL_SCRIPT_BODY}</p>
          <label className="grid gap-1">
            Zoom link
            <input className="rounded-md border border-line px-3 py-2" name="zoomLink" required />
          </label>
          <label className="grid gap-1">
            Call recording
            <input className="rounded-md border border-line px-3 py-2" name="recording" type="file" accept="audio/*,video/mp4" required />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="attestedScriptRead" required />
            <span>I attest that the versioned verbal-yes script was read.</span>
          </label>
        </div>
      ) : null}
      {step === "signer_verification" ? (
        <div className="grid gap-3">
          <label className="grid gap-1">
            Signer name
            <input className="rounded-md border border-line px-3 py-2" name="signerFullName" required />
          </label>
          <label className="grid gap-1">
            Title
            <input className="rounded-md border border-line px-3 py-2" name="signerTitle" required />
          </label>
          <label className="grid gap-1">
            Ownership percent
            <input className="rounded-md border border-line px-3 py-2" name="ownershipPercent" type="number" min="0" max="100" required />
          </label>
          <label className="grid gap-1">
            Signer ID
            <input className="rounded-md border border-line px-3 py-2" name="idDocument" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
          </label>
          <label className="grid gap-1">
            Staff verification notes
            <textarea className="rounded-md border border-line px-3 py-2" name="signerNotes" />
          </label>
          <label className="grid gap-1">
            Attesting staff name
            <input className="rounded-md border border-line px-3 py-2" name="staffAttestName" defaultValue={staffName} required />
          </label>
          <p className="text-xs text-muted">Attestation time: {attestedAt}</p>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="staffAttested" required />
            <span>I attest that I verified this signer and the uploaded ID.</span>
          </label>
        </div>
      ) : null}
      {step === "esign" ? (
        <div className="grid gap-3">
          <p>Record one packet: FinNova Relief enrollment, Reliant account and ACH agreement, and the optional add-on if it was selected on the cost sheet.</p>
          <label className="grid gap-1">
            Signing provider
            <input className="rounded-md border border-line px-3 py-2" name="esignProvider" required />
          </label>
          <label className="grid gap-1">
            Envelope or reference ID
            <input className="rounded-md border border-line px-3 py-2" name="esignEnvelopeId" required />
          </label>
          <label className="grid gap-1">
            Signed packet PDF
            <input className="rounded-md border border-line px-3 py-2" name="signedPacket" type="file" accept="application/pdf" required />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="esignMarkedSent" required />
            <span>Mark the packet sent.</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="esignMarkedSigned" required />
            <span>Mark the packet signed.</span>
          </label>
        </div>
      ) : null}
      {step === "reliant_handoff" ? (
        <div className="grid gap-3">
          <label className="grid gap-1">
            Reliant account ID
            <input className="rounded-md border border-line px-3 py-2" name="reliantAccountId" required />
          </label>
          <label className="grid gap-1">
            Reliant client ID
            <input className="rounded-md border border-line px-3 py-2" name="reliantClientId" />
          </label>
          <label className="grid gap-1">
            First ACH date
            <input className="rounded-md border border-line px-3 py-2" name="firstAchDate" type="date" required />
          </label>
          <label className="grid gap-1">
            Weekly amount
            <input className="rounded-md border border-line px-3 py-2" name="weeklyAmount" type="number" min="1" step="0.01" required />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="reliantOpened" required />
            <span>Mark the Reliant account opened.</span>
          </label>
        </div>
      ) : null}
      {step === "zoom_onboarding" ? (
        <div className="grid gap-3">
          <select className="rounded-md border border-line px-3 py-2" name="zoomHost" required defaultValue="">
            <option value="" disabled>
              Call host
            </option>
            {ZOOM_ONBOARDING_HOSTS.map((host) => (
              <option key={host} value={host}>
                {host}
              </option>
            ))}
          </select>
          <input className="rounded-md border border-line px-3 py-2" name="zoomScheduledAt" type="datetime-local" required />
          <label className="grid gap-1">
            Agenda
            <textarea className="rounded-md border border-line px-3 py-2" name="zoomAgenda" required />
          </label>
          <label className="grid gap-1">
            Call notes
            <textarea className="rounded-md border border-line px-3 py-2" name="zoomNotes" />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="zoomCompleted" required />
            <span>Mark the onboarding call complete.</span>
          </label>
        </div>
      ) : null}
      {step === "citadel_setup" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="citadelSetupConfirmed" required />
          <span>Optional add-on setup is complete, or the add-on was not selected.</span>
        </label>
      ) : null}
      {step === "outstanding_documents" ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="outstandingDocumentsCleared" required />
          <span>Outstanding documents are cleared. Creditor outreach can start after this step.</span>
        </label>
      ) : null}
      {step === "weekly_draw" ? (
        <div className="grid gap-3">
          <label className="grid gap-1">
            ACH day
            <input className="rounded-md border border-line px-3 py-2" name="achDay" defaultValue="Monday" required />
          </label>
          <label className="grid gap-1">
            Weekly amount
            <input className="rounded-md border border-line px-3 py-2" name="weeklyAmount" type="number" min="1" required />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="weeklyDrawConfirmed" required />
            <span>Weekly draw is set up.</span>
          </label>
        </div>
      ) : null}
      <button className="rounded-md bg-emerald px-3 py-2 text-sm text-white" type="submit">
        Complete step
      </button>
    </form>
  );
}
