"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function IsoRateForm({ isoId }: { isoId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/iso-rate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isoId,
        rate: Number(form.get("rate") || 0) / 100,
        reason: String(form.get("reason") || ""),
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Starting rate saved." : data.error || "Could not save.");
    if (data.ok) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <input className="rounded-2xl border border-line px-3 py-2" name="rate" type="number" min="0" max="100" step="0.1" placeholder="Negotiated starting rate %" required />
      <textarea className="rounded-2xl border border-line px-3 py-2" name="reason" placeholder="Who set this rate, and why" required />
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">
        Save starting rate
      </button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}

export function ProgramSettingsForm({
  programFeeRate,
  weeklyFeeCollectionRate,
  minimumEnrolledDebt,
  cancellationWindowBusinessDays,
  feeCollectionMethod,
  staffIdleMinutes,
}: {
  programFeeRate: number;
  weeklyFeeCollectionRate: number;
  minimumEnrolledDebt: number;
  cancellationWindowBusinessDays: number;
  feeCollectionMethod: "weekly_share" | "post_settlement";
  staffIdleMinutes: number;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/program", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trainingGate: form.get("trainingGate") === "on",
        graceDays: Number(form.get("graceDays") || 90),
        levelUpRate: Number(form.get("levelUpRate") || 25) / 100,
        levelUpThreshold: Number(form.get("levelUpThreshold") || 10),
        maxRate: Number(form.get("maxRate") || 30) / 100,
        maxThreshold: Number(form.get("maxThreshold") || 20),
        programFeeRate: Number(form.get("programFeeRate") || 22) / 100,
        weeklyFeeCollectionRate: Number(form.get("weeklyFeeCollectionRate") || 33) / 100,
        minimumEnrolledDebt: Number(form.get("minimumEnrolledDebt") || 50000),
        cancellationWindowBusinessDays: Number(form.get("cancellationWindowBusinessDays") || 5),
        feeCollectionMethod: String(form.get("feeCollectionMethod") || "weekly_share"),
        staffIdleMinutes: Number(form.get("staffIdleMinutes") || 30),
        effectiveDate: String(form.get("effectiveDate") || ""),
        reason: String(form.get("reason") || "Admin settings edit"),
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string; message?: string };
    setMessage(data.ok ? data.message || "Program settings saved." : data.error || "Could not save.");
    if (data.ok) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 grid gap-3 text-sm">
      <p className="text-muted">The first merchant payment is the first scheduled Reliant deposit after signing. There is no wire-before-signing step.</p>
      <label>
        Program fee %
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="programFeeRate" type="number" step="0.1" defaultValue={programFeeRate * 100} />
      </label>
      <label>
        Weekly fee collection %
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="weeklyFeeCollectionRate" type="number" step="0.1" defaultValue={weeklyFeeCollectionRate * 100} />
      </label>
      <label>
        Minimum enrolled debt
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="minimumEnrolledDebt" type="number" defaultValue={minimumEnrolledDebt} />
      </label>
      <label>
        Cancellation window, business days
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="cancellationWindowBusinessDays" type="number" defaultValue={cancellationWindowBusinessDays} />
      </label>
      <label>
        Fee collection method
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="feeCollectionMethod" defaultValue={feeCollectionMethod}>
          <option value="weekly_share">Weekly share of each cleared payment</option>
          <option value="post_settlement">Post-settlement</option>
        </select>
      </label>
      <label>
        Staff idle logout, minutes
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="staffIdleMinutes" type="number" defaultValue={staffIdleMinutes} />
      </label>
      <label>
        Effective date
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="effectiveDate" type="date" required />
      </label>
      <label>
        Change reason
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="reason" required />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="trainingGate" defaultChecked />
        Require product training before a level-up applies
      </label>
      <label>
        Grace hold days if active enrollments drop
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="graceDays" type="number" defaultValue={90} />
      </label>
      <div className="grid gap-2 md:grid-cols-2">
        <label>
          Active enrollments for first level-up
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="levelUpThreshold" type="number" defaultValue={10} />
        </label>
        <label>
          First level-up rate %
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="levelUpRate" type="number" defaultValue={25} />
        </label>
        <label>
          Active enrollments for maximum tier
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="maxThreshold" type="number" defaultValue={20} />
        </label>
        <label>
          Maximum tier rate %
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="maxRate" type="number" defaultValue={30} />
        </label>
      </div>
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">
        Save tier and sequence settings
      </button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}

export function StateRuleForm({
  stateCode,
  status,
  allowedFeeMethod,
  feeCollectionEnabled,
  licenseNotes,
  effectiveDate,
  locked,
}: {
  stateCode: string;
  status: "approved" | "blocked" | "needs_review";
  allowedFeeMethod: "weekly_share" | "post_settlement";
  feeCollectionEnabled: boolean;
  licenseNotes: string | null;
  effectiveDate: string | null;
  locked: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const feeRateRaw = String(form.get("feeRate") || "");
    const capRaw = String(form.get("feeRateCap") || "");
    const response = await fetch("/api/admin/program", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stateCode,
        stateStatus: String(form.get("status") || status),
        allowedFeeMethod: String(form.get("allowedFeeMethod") || allowedFeeMethod),
        feeCollectionEnabled: form.get("feeCollectionEnabled") === "on",
        stateFeeRate: feeRateRaw ? Number(feeRateRaw) / 100 : null,
        stateFeeRateCap: capRaw ? Number(capRaw) / 100 : null,
        stateNotes: String(form.get("notes") || ""),
        effectiveDate: String(form.get("effectiveDate") || ""),
        reason: String(form.get("reason") || "State rule edit"),
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "State rule saved." : data.error || "Could not save.");
    if (data.ok) {
      router.refresh();
    }
  }

  async function approveFee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("stateCode", stateCode);
    const response = await fetch("/api/admin/fee-approval", { method: "POST", body: form });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Attorney approval recorded." : data.error || "Could not save approval.");
    if (data.ok) {
      router.refresh();
    }
  }

  if (locked) {
    return <p className="mt-3 text-sm text-danger">WA, NJ, and PA stay blocked. No override.</p>;
  }

  return (
    <div className="mt-3 space-y-4">
      <form onSubmit={(event) => void onSubmit(event)} className="grid gap-2 text-sm">
        <label>
          Status
          <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="status" defaultValue={status}>
            <option value="needs_review">Needs review</option>
            <option value="approved">Approved</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>
        <label>
          Allowed fee method
          <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="allowedFeeMethod" defaultValue={allowedFeeMethod}>
            <option value="weekly_share">Weekly share</option>
            <option value="post_settlement">Post-settlement</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="feeCollectionEnabled" defaultChecked={feeCollectionEnabled} />
          Fee collection enabled
        </label>
        <label>
          Fee rate %
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="feeRate" type="number" step="0.1" />
        </label>
        <label>
          Fee rate cap %
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="feeRateCap" type="number" step="0.1" />
        </label>
        <label>
          License notes
          <textarea className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="notes" defaultValue={licenseNotes ?? ""} />
        </label>
        <label>
          Effective date
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="effectiveDate" type="date" defaultValue={effectiveDate ?? ""} required />
        </label>
        <label>
          Change reason
          <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="reason" required />
        </label>
        <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">
          Save {stateCode} rule
        </button>
      </form>
      <form onSubmit={(event) => void approveFee(event)} className="grid gap-2 text-sm">
        <p className="font-medium">Attorney approval for fee collection</p>
        <input className="rounded-2xl border border-line px-3 py-2" name="attorneyName" placeholder="Attorney name" required />
        <input className="rounded-2xl border border-line px-3 py-2" name="approvedOn" type="date" required />
        <input className="rounded-2xl border border-line px-3 py-2" name="document" type="file" accept="application/pdf,image/jpeg,image/png" required />
        <button className="rounded-full border border-line px-3 py-2" type="submit">
          Record approval document
        </button>
      </form>
      {message ? <p className="text-muted">{message}</p> : null}
    </div>
  );
}

export function IsoTrainingQuiz() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/iso/training", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        q1: String(form.get("q1") || ""),
        q2: String(form.get("q2") || ""),
        q3: String(form.get("q3") || ""),
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Training marked complete." : data.error || "Could not save.");
    if (data.ok) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 grid gap-3 text-sm">
      <label>
        ISO commissions accrue on
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="q1" required defaultValue="">
          <option value="" disabled>
            Choose
          </option>
          <option value="submitted">Submitted files</option>
          <option value="collected_fees">FinNova Relief fees actually collected</option>
        </select>
      </label>
      <label>
        Level-ups count
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="q2" required defaultValue="">
          <option value="" disabled>
            Choose
          </option>
          <option value="submitted">Submitted enrollments</option>
          <option value="active_paying">Active enrollments that are paying</option>
        </select>
      </label>
      <label>
        Can an ISO change their own commission rate?
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="q3" required defaultValue="">
          <option value="" disabled>
            Choose
          </option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">
        Submit training quiz
      </button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}
