"use client";

import { useState, type FormEvent } from "react";
import { offerActionsFor } from "@/lib/settlements/approval";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function OutreachForm({
  merchantId,
  unlocked,
}: {
  merchantId: string;
  unlocked: boolean;
}) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!unlocked) {
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(
      () =>
        postJson("/api/creditors/outreach", {
          merchantId,
          channel: String(data.get("channel") || "call"),
          outcome: String(data.get("outcome") || ""),
          nextFollowUp: String(data.get("nextFollowUp") || ""),
          notes: String(data.get("notes") || ""),
        }),
      { success: "Outreach saved.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Log outreach</h3>
      <p className="text-xs text-muted">
        {unlocked
          ? "Outreach is open for this file."
          : "Locked until Zoom onboarding, e-sign, Reliant, optional add-on setup, and outstanding documents are complete."}
      </p>
      <select className="w-full rounded-2xl border border-line px-3 py-2" name="channel" defaultValue="call">
        <option value="call">Call</option>
        <option value="email">Email</option>
        <option value="letter">Letter</option>
      </select>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="outcome" placeholder="Outcome" />
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="nextFollowUp" type="date" />
      <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="notes" required />
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved" disabled={!unlocked}>
        Save outreach
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function OfferForm({ merchantId, debtId }: { merchantId: string; debtId: string }) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(
      () =>
        postJson("/api/settlements/approve", {
          action: "create",
          merchantId,
          debtId,
          offeredAmount: Number(data.get("offeredAmount") || 0),
          scheduleText: String(data.get("scheduleText") || ""),
        }),
      { success: "Offer saved.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-2 flex flex-wrap gap-2">
      <input className="rounded-2xl border border-line px-3 py-2 text-sm" name="offeredAmount" type="number" min="1" placeholder="Offer amount" required />
      <input className="rounded-2xl border border-line px-3 py-2 text-sm" name="scheduleText" placeholder="Schedule" />
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save offer
      </ActionButton>
      <div className="w-full">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

const OFFER_ACTION_LABELS: Record<string, { pending: string; done: string; success: string }> = {
  present: { pending: "Presenting", done: "Presented", success: "Offer presented to the merchant." },
  approve: { pending: "Approving", done: "Approved", success: "Offer approved." },
  decline: { pending: "Declining", done: "Declined", success: "Offer declined." },
  compliance_approve: { pending: "Approving", done: "Approved", success: "Compliance approval recorded." },
  accept: { pending: "Accepting", done: "Accepted", success: "Offer accepted." },
};

export function OfferActions({
  merchantId,
  offerId,
  role,
  status,
}: {
  merchantId: string;
  offerId: string;
  role: string;
  status: string;
}) {
  const action = usePortalAction();
  const [active, setActive] = useState<string | null>(null);
  const actions = offerActionsFor(role, status);

  async function run(key: string, body: Record<string, unknown>) {
    setActive(key);
    await action.run(() => postJson("/api/settlements/approve", { merchantId, offerId, ...body }), {
      success: OFFER_ACTION_LABELS[key].success,
      failure: "Could not save.",
    });
  }

  const stateFor = (key: string) => (active === key ? action.state : "idle");
  const lockedFor = (key: string) => action.pending && active !== key;

  if (!actions.present && !actions.merchantDecide && !actions.complianceApprove && !actions.accept) {
    return action.message ? (
      <div className="mt-2">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    ) : null;
  }
  return (
    <div className="mt-2 flex flex-wrap gap-2 text-sm">
      {actions.present ? (
        <ActionButton
          size="sm"
          variant="secondary"
          state={stateFor("present")}
          pendingLabel={OFFER_ACTION_LABELS.present.pending}
          doneLabel={OFFER_ACTION_LABELS.present.done}
          disabled={lockedFor("present")}
          onClick={() => void run("present", { action: "present" })}
        >
          Present to merchant
        </ActionButton>
      ) : null}
      {actions.merchantDecide ? (
        <>
          <ActionButton
            size="sm"
            variant="secondary"
            state={stateFor("approve")}
            pendingLabel={OFFER_ACTION_LABELS.approve.pending}
            doneLabel={OFFER_ACTION_LABELS.approve.done}
            disabled={lockedFor("approve")}
            onClick={() =>
              void run("approve", {
                action: "merchant_decide",
                approved: true,
                note: "Merchant approved the presented amount and schedule.",
              })
            }
          >
            Approve offer
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            state={stateFor("decline")}
            pendingLabel={OFFER_ACTION_LABELS.decline.pending}
            doneLabel={OFFER_ACTION_LABELS.decline.done}
            disabled={lockedFor("decline")}
            onClick={() => void run("decline", { action: "merchant_decide", approved: false })}
          >
            Decline offer
          </ActionButton>
        </>
      ) : null}
      {actions.complianceApprove ? (
        <ActionButton
          size="sm"
          variant="secondary"
          state={stateFor("compliance_approve")}
          pendingLabel={OFFER_ACTION_LABELS.compliance_approve.pending}
          doneLabel={OFFER_ACTION_LABELS.compliance_approve.done}
          disabled={lockedFor("compliance_approve")}
          onClick={() => void run("compliance_approve", { action: "compliance_approve" })}
        >
          Admin/compliance approve
        </ActionButton>
      ) : null}
      {actions.accept ? (
        <ActionButton
          size="sm"
          variant="secondary"
          state={stateFor("accept")}
          pendingLabel={OFFER_ACTION_LABELS.accept.pending}
          doneLabel={OFFER_ACTION_LABELS.accept.done}
          disabled={lockedFor("accept")}
          onClick={() => void run("accept", { action: "accept" })}
        >
          Accept if gate passes
        </ActionButton>
      ) : null}
      <div className="w-full">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </div>
  );
}

export function LegalEventForm({ merchantId }: { merchantId: string }) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(
      () =>
        postJson("/api/legal-events", {
          merchantId,
          eventType: String(data.get("eventType") || "lawsuit"),
          filedOn: String(data.get("filedOn") || ""),
          answerDeadline: String(data.get("answerDeadline") || ""),
          notes: String(data.get("notes") || ""),
        }),
      { success: "Legal event logged.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Legal event</h3>
      <select className="w-full rounded-2xl border border-line px-3 py-2" name="eventType" defaultValue="lawsuit">
        <option value="lawsuit">Lawsuit</option>
        <option value="judgment">Judgment</option>
        <option value="arbitration">Arbitration</option>
        <option value="ucc">UCC</option>
        <option value="garnishment">Garnishment</option>
        <option value="other">Other</option>
      </select>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="filedOn" type="date" />
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="answerDeadline" type="date" />
      <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="notes" placeholder="Notes. No legal advice." />
      <ActionButton type="submit" state={action.state} pendingLabel="Logging" doneLabel="Logged">
        Log legal event
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function ComplaintForm({
  merchantId,
  merchants,
}: {
  merchantId?: string | null;
  merchants?: Array<{ id: string; legalName: string }>;
}) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(
      () =>
        postJson("/api/complaints", {
          merchantId: merchantId || String(data.get("merchantId") || "") || undefined,
          channel: String(data.get("channel") || ""),
          concern: String(data.get("concern") || ""),
          requestedOutcome: String(data.get("requestedOutcome") || ""),
        }),
      { success: "Complaint logged.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Log a complaint</h3>
      <p className="text-xs text-muted">Acknowledge in 2 business days. Reliant written notice in 3.</p>
      {!merchantId && merchants ? (
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Merchant file</span>
          <select className="w-full rounded-2xl border border-line px-3 py-2" name="merchantId" required defaultValue="">
            <option value="" disabled>
              Choose a merchant
            </option>
            {merchants.map((merchant) => (
              <option key={merchant.id} value={merchant.id}>
                {merchant.legalName}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="channel" placeholder="Channel" required />
      <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="concern" placeholder="Concern" required />
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="requestedOutcome" placeholder="Requested outcome" />
      <ActionButton type="submit" state={action.state} pendingLabel="Logging" doneLabel="Logged">
        Log complaint
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function CancellationForm({ merchantId }: { merchantId: string }) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(
      () =>
        postJson("/api/cancellations", {
          merchantId,
          reason: String(data.get("reason") || ""),
        }),
      { success: "Cancellation requested.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Cancellation request</h3>
      <p className="text-xs text-muted">
        The five-business-day refund window is counted from the day you signed. FinNova reviews every refund request before it is approved.
      </p>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="reason" placeholder="Reason" required />
      <ActionButton type="submit" variant="danger" state={action.state} pendingLabel="Requesting" doneLabel="Requested">
        Request cancellation
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function RetentionForm({
  merchantId,
  merchants,
}: {
  merchantId?: string;
  merchants?: Array<{ id: string; legalName: string }>;
}) {
  const action = usePortalAction();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(
      () =>
        postJson("/api/retention", {
          merchantId: merchantId || String(data.get("merchantId") || ""),
          legalHold: data.get("legalHold") === "on",
          holdReason: String(data.get("holdReason") || ""),
          retainUntil: String(data.get("retainUntil") || ""),
        }),
      { success: "Retention flag saved.", failure: "Could not save." },
    );
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Retention and legal hold</h3>
      {!merchantId && merchants ? (
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Merchant file</span>
          <select className="w-full rounded-2xl border border-line px-3 py-2" name="merchantId" required defaultValue="">
            <option value="" disabled>
              Choose a merchant
            </option>
            {merchants.map((merchant) => (
              <option key={merchant.id} value={merchant.id}>
                {merchant.legalName}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="legalHold" />
        Legal hold
      </label>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="holdReason" placeholder="Hold reason" />
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="retainUntil" type="date" />
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save retention flag
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function ProgramPaymentForm({ merchantId }: { merchantId: string }) {
  const action = usePortalAction();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(
      () =>
        postJson("/api/program-payment", {
          merchantId,
          programWeeklyPayment: Number(data.get("programWeeklyPayment") || 0),
          exceptionReason: String(data.get("exceptionReason") || "") || undefined,
        }),
      { success: "Program payment saved.", failure: "Could not save." },
    );
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Program weekly payment</h3>
      <p className="text-xs text-muted">
        Default floor is the configured per-$100K minimum. A below-floor payment needs a written admin exception.
      </p>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="programWeeklyPayment" type="number" min="1" required />
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="exceptionReason" placeholder="Admin exception reason, if needed" />
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save program payment
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function DocumentUploadForm({
  documentType,
  merchantId,
  isoId,
}: {
  documentType: string;
  merchantId?: string;
  isoId?: string;
}) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("documentType", documentType);
    if (merchantId) data.set("merchantId", merchantId);
    if (isoId) data.set("isoId", isoId);
    const result = await action.run(() => fetch("/api/documents/upload", { method: "POST", body: data }), {
      success: "Document uploaded.",
      failure: "Could not upload.",
    });
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 flex flex-wrap items-center gap-2">
      <input name="file" type="file" className="block w-full min-w-0 text-sm text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink" required />
      <ActionButton type="submit" state={action.state} pendingLabel="Uploading" doneLabel="Uploaded">
        Upload
      </ActionButton>
      <div className="w-full">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

export function CreditorImportForm() {
  const action = usePortalAction<{ imported?: number }>();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(() => fetch("/api/creditors/import", { method: "POST", body: data }), {
      success: "Import complete.",
      failure: "Could not import.",
      onSuccess: (response) => {
        if (response.imported != null) action.setMessage(`Imported ${response.imported} rows.`);
      },
    });
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-2 rounded-2xl border border-line bg-card p-4">
      <h2 className="font-semibold text-xl text-navy">Import creditor CSV</h2>
      <p className="text-xs text-muted">
        Header: legal_name, department, phone, email, address, portal_url, source_url.
        Departments: collections, recovery, legal, settlements, iso_broker.
      </p>
      <input name="file" type="file" accept=".csv,text/csv" className="block w-full min-w-0 text-sm text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink" required />
      <ActionButton type="submit" state={action.state} pendingLabel="Importing" doneLabel="Imported">
        Import
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}
