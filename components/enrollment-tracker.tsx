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
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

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
  const staff = role === "admin" || role === "staff";
  const order = enrollmentStepOrder(wirePosition);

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
                onCompleted={() => setSteps((current) => [...current, step])}
              />
            ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** A synthetic failed Response so client-side validation flows through the same error path as a server reply. */
function failure(message: string) {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status: 400,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Uploads one enrollment file. Returns the storage path, or the failed Response
 * so the caller can hand it straight back to usePortalAction.
 */
async function uploadEnrollmentFile(
  merchantId: string,
  kind: string,
  file: File,
): Promise<{ storagePath: string } | { failed: Response }> {
  const form = new FormData();
  form.set("merchantId", merchantId);
  form.set("kind", kind);
  form.set("file", file);
  const response = await fetch("/api/enrollment/upload", { method: "POST", body: form });
  const data = (await response
    .clone()
    .json()
    .catch(() => null)) as { ok: boolean; storagePath?: string; error?: string } | null;
  if (!response.ok || !data?.ok) {
    return { failed: response };
  }
  if (!data.storagePath) {
    return { failed: failure(data.error || "Upload failed.") };
  }
  return { storagePath: data.storagePath };
}

type StepRequest = {
  extra: Record<string, unknown>;
  upload?: { field: string; kind: string; pathKey: string; missing: string };
};

function buildStepRequest(step: EnrollmentStep, form: FormData): StepRequest {
  if (step === "sales_close") {
    return { extra: { planReviewed: form.get("planReviewed") === "on" } };
  }
  if (step === "disclosures") {
    return {
      extra: {
        disclosureAccepted: form.get("disclosureAccepted") === "on",
        disclosureVersionId: ACTIVE_DISCLOSURE_VERSION,
      },
    };
  }
  if (step === "verbal_yes") {
    return {
      extra: {
        zoomLink: String(form.get("zoomLink") || ""),
        attestedScriptRead: form.get("attestedScriptRead") === "on",
      },
      upload: {
        field: "recording",
        kind: "recording",
        pathKey: "recordingStoragePath",
        missing: "Upload the call recording before completing this step.",
      },
    };
  }
  if (step === "signer_verification") {
    return {
      extra: {
        signerFullName: String(form.get("signerFullName") || ""),
        signerTitle: String(form.get("signerTitle") || ""),
        ownershipPercent: Number(form.get("ownershipPercent") || 0),
        staffAttested: form.get("staffAttested") === "on",
        staffAttestName: String(form.get("staffAttestName") || ""),
        signerNotes: String(form.get("signerNotes") || ""),
      },
      upload: {
        field: "idDocument",
        kind: "id",
        pathKey: "idDocumentStoragePath",
        missing: "Upload the signer ID before completing this step.",
      },
    };
  }
  if (step === "esign") {
    return {
      extra: {
        esignProvider: String(form.get("esignProvider") || ""),
        esignEnvelopeId: String(form.get("esignEnvelopeId") || ""),
        esignMarkedSent: form.get("esignMarkedSent") === "on",
        esignMarkedSigned: form.get("esignMarkedSigned") === "on",
      },
      upload: {
        field: "signedPacket",
        kind: "signed_packet",
        pathKey: "signedPacketPath",
        missing: "Upload the signed packet before completing this step.",
      },
    };
  }
  if (step === "reliant_handoff") {
    return {
      extra: {
        reliantAccountId: String(form.get("reliantAccountId") || ""),
        reliantClientId: String(form.get("reliantClientId") || "") || undefined,
        firstAchDate: String(form.get("firstAchDate") || ""),
        weeklyAmount: Number(form.get("weeklyAmount") || 0),
        reliantOpened: form.get("reliantOpened") === "on",
      },
    };
  }
  if (step === "zoom_onboarding") {
    return {
      extra: {
        zoomScheduledAt: String(form.get("zoomScheduledAt") || ""),
        zoomAgenda: String(form.get("zoomAgenda") || ""),
        zoomNotes: String(form.get("zoomNotes") || ""),
        zoomHost: String(form.get("zoomHost") || ""),
        zoomCompleted: form.get("zoomCompleted") === "on",
      },
    };
  }
  if (step === "citadel_setup") {
    return { extra: { citadelSetupConfirmed: form.get("citadelSetupConfirmed") === "on" } };
  }
  if (step === "outstanding_documents") {
    return {
      extra: { outstandingDocumentsCleared: form.get("outstandingDocumentsCleared") === "on" },
    };
  }
  return {
    extra: {
      achDay: String(form.get("achDay") || ""),
      weeklyAmount: Number(form.get("weeklyAmount") || 0),
      weeklyDrawConfirmed: form.get("weeklyDrawConfirmed") === "on",
    },
  };
}

function StepForm({
  step,
  merchantId,
  staffName,
  onCompleted,
}: {
  step: EnrollmentStep;
  merchantId: string;
  staffName: string;
  onCompleted: () => void;
}) {
  const action = usePortalAction();

  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const request = buildStepRequest(step, form);
    // The upload runs inside the same guarded request, so the button stays
    // pending through both calls and a second press cannot start another pair.
    void action.run(
      async () => {
        const extra = { ...request.extra };
        if (request.upload) {
          const file = form.get(request.upload.field);
          if (!(file instanceof File) || file.size === 0) {
            return failure(request.upload.missing);
          }
          const uploaded = await uploadEnrollmentFile(merchantId, request.upload.kind, file);
          if ("failed" in uploaded) {
            return uploaded.failed;
          }
          extra[request.upload.pathKey] = uploaded.storagePath;
        }
        return postJson("/api/enrollment/complete", { merchantId, step, ...extra });
      },
      { failure: "Step could not be completed.", onSuccess: onCompleted },
    );
  }

  const attestedAt = new Date().toISOString();

  return (
    <form onSubmit={handle} className="mt-4 space-y-3 text-sm">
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
      <ActionButton type="submit" state={action.state} pendingLabel="Completing" doneLabel="Completed">
        Complete step
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}
