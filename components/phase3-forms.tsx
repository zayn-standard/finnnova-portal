"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { offerActionsFor } from "@/lib/settlements/approval";

function usePoster() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function post(url: string, body: Record<string, unknown> | FormData) {
    const response = await fetch(url, {
      method: "POST",
      headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" },
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
    const data = (await response.json()) as { ok: boolean; error?: string; imported?: number };
    setMessage(
      data.ok
        ? data.imported != null
          ? `Imported ${data.imported} rows.`
          : "Saved."
        : data.error || "Could not save.",
    );
    if (data.ok) {
      router.refresh();
    }
  }

  return { message, post };
}

export function OutreachForm({
  merchantId,
  unlocked,
}: {
  merchantId: string;
  unlocked: boolean;
}) {
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!unlocked) {
      return;
    }
    const form = new FormData(event.currentTarget);
    void post("/api/creditors/outreach", {
      merchantId,
      channel: String(form.get("channel") || "call"),
      outcome: String(form.get("outcome") || ""),
      nextFollowUp: String(form.get("nextFollowUp") || ""),
      notes: String(form.get("notes") || ""),
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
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
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white disabled:opacity-50" type="submit" disabled={!unlocked}>Save outreach</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </form>
  );
}

export function OfferForm({ merchantId, debtId }: { merchantId: string; debtId: string }) {
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/settlements/approve", {
      action: "create",
      merchantId,
      debtId,
      offeredAmount: Number(form.get("offeredAmount") || 0),
      scheduleText: String(form.get("scheduleText") || ""),
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-2 flex flex-wrap gap-2">
      <input className="rounded-2xl border border-line px-3 py-2 text-sm" name="offeredAmount" type="number" min="1" placeholder="Offer amount" required />
      <input className="rounded-2xl border border-line px-3 py-2 text-sm" name="scheduleText" placeholder="Schedule" />
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Save offer</button>
      {message ? <p className="w-full text-sm text-navy">{message}</p> : null}
    </form>
  );
}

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
  const { message, post } = usePoster();
  const actions = offerActionsFor(role, status);
  if (!actions.present && !actions.merchantDecide && !actions.complianceApprove && !actions.accept) {
    return message ? <p className="mt-2 text-sm text-navy">{message}</p> : null;
  }
  return (
    <div className="mt-2 flex flex-wrap gap-2 text-sm">
      {actions.present ? (
        <button
          className="rounded-2xl border border-line px-2 py-1"
          type="button"
          onClick={() => void post("/api/settlements/approve", { action: "present", merchantId, offerId })}
        >
          Present to merchant
        </button>
      ) : null}
      {actions.merchantDecide ? (
        <>
          <button
            className="rounded-2xl border border-line px-2 py-1"
            type="button"
            onClick={() =>
              void post("/api/settlements/approve", {
                action: "merchant_decide",
                merchantId,
                offerId,
                approved: true,
                note: "Merchant approved the presented amount and schedule.",
              })
            }
          >
            Approve offer
          </button>
          <button
            className="rounded-2xl border border-line px-2 py-1"
            type="button"
            onClick={() =>
              void post("/api/settlements/approve", {
                action: "merchant_decide",
                merchantId,
                offerId,
                approved: false,
              })
            }
          >
            Decline offer
          </button>
        </>
      ) : null}
      {actions.complianceApprove ? (
        <button
          className="rounded-2xl border border-line px-2 py-1"
          type="button"
          onClick={() =>
            void post("/api/settlements/approve", { action: "compliance_approve", merchantId, offerId })
          }
        >
          Admin/compliance approve
        </button>
      ) : null}
      {actions.accept ? (
        <button
          className="rounded-2xl border border-line px-2 py-1"
          type="button"
          onClick={() => void post("/api/settlements/approve", { action: "accept", merchantId, offerId })}
        >
          Accept if gate passes
        </button>
      ) : null}
      {message ? <p className="w-full text-navy">{message}</p> : null}
    </div>
  );
}

export function LegalEventForm({ merchantId }: { merchantId: string }) {
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/legal-events", {
      merchantId,
      eventType: String(form.get("eventType") || "lawsuit"),
      filedOn: String(form.get("filedOn") || ""),
      answerDeadline: String(form.get("answerDeadline") || ""),
      notes: String(form.get("notes") || ""),
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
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
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Log legal event</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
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
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/complaints", {
      merchantId: merchantId || String(form.get("merchantId") || "") || undefined,
      channel: String(form.get("channel") || ""),
      concern: String(form.get("concern") || ""),
      requestedOutcome: String(form.get("requestedOutcome") || ""),
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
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
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Log complaint</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </form>
  );
}

export function CancellationForm({ merchantId }: { merchantId: string }) {
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/cancellations", {
      merchantId,
      reason: String(form.get("reason") || ""),
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Cancellation request</h3>
      <p className="text-xs text-muted">
        Five-business-day refund window is calculated from signing. Refund approval stays pending for admin.
      </p>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="reason" placeholder="Reason" required />
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Request cancellation</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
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
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/retention", {
      merchantId: merchantId || String(form.get("merchantId") || ""),
      legalHold: form.get("legalHold") === "on",
      holdReason: String(form.get("holdReason") || ""),
      retainUntil: String(form.get("retainUntil") || ""),
    });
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
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Save retention flag</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </form>
  );
}

export function ProgramPaymentForm({ merchantId }: { merchantId: string }) {
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/program-payment", {
      merchantId,
      programWeeklyPayment: Number(form.get("programWeeklyPayment") || 0),
      exceptionReason: String(form.get("exceptionReason") || "") || undefined,
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 rounded-2xl border border-line bg-cream p-4">
      <h3 className="font-semibold text-lg text-navy">Program weekly payment</h3>
      <p className="text-xs text-muted">
        Default floor is the configured per-$100K minimum. A below-floor payment needs a written admin exception.
      </p>
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="programWeeklyPayment" type="number" min="1" required />
      <input className="w-full rounded-2xl border border-line px-3 py-2" name="exceptionReason" placeholder="Admin exception reason, if needed" />
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Save program payment</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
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
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("documentType", documentType);
    if (merchantId) form.set("merchantId", merchantId);
    if (isoId) form.set("isoId", isoId);
    void post("/api/documents/upload", form);
  }
  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-wrap items-center gap-2">
      <input name="file" type="file" className="w-full min-w-0 text-sm" required />
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Upload</button>
      {message ? <p className="w-full text-sm text-navy">{message}</p> : null}
    </form>
  );
}

export function CreditorImportForm() {
  const { message, post } = usePoster();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/creditors/import", form);
  }
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-2 rounded-2xl border border-line bg-card p-4">
      <h2 className="font-semibold text-xl text-navy">Import creditor CSV</h2>
      <p className="text-xs text-muted">
        Header: legal_name, department, phone, email, address, portal_url, source_url.
        Departments: collections, recovery, legal, settlements, iso_broker.
      </p>
      <input name="file" type="file" accept=".csv,text/csv" className="w-full min-w-0 text-sm" required />
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Import</button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </form>
  );
}
