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
      <textarea className="rounded-2xl border border-line px-3 py-2" name="reason" placeholder="Who/why this rate was set" required />
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">
        Save starting rate
      </button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}

export function ProgramSettingsForm() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/program", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wireStepPosition: String(form.get("wireStepPosition") || "after_esign"),
        trainingGate: form.get("trainingGate") === "on",
        graceDays: Number(form.get("graceDays") || 90),
        levelUpRate: Number(form.get("levelUpRate") || 25) / 100,
        levelUpThreshold: Number(form.get("levelUpThreshold") || 10),
        maxRate: Number(form.get("maxRate") || 30) / 100,
        maxThreshold: Number(form.get("maxThreshold") || 20),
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
      <label>
        Wire step position
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="wireStepPosition" defaultValue="after_esign">
          <option value="after_esign">After e-sign (default until compliance approves)</option>
          <option value="on_closing_call">On the closing call</option>
        </select>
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
  allowed,
}: {
  stateCode: string;
  allowed: boolean;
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
        stateAllowed: form.get("allowed") === "on",
        stateFeeRate: feeRateRaw ? Number(feeRateRaw) / 100 : null,
        stateFeeRateCap: capRaw ? Number(capRaw) / 100 : null,
        stateNotes: String(form.get("notes") || ""),
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "State rule saved." : data.error || "Could not save.");
    if (data.ok) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label className="flex items-center gap-2">
        <input type="checkbox" name="allowed" defaultChecked={allowed} />
        Allowed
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
        Compliance notes
        <textarea className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="notes" />
      </label>
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">
        Save {stateCode} rule
      </button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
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
          <option value="collected_fees">FinNova fees actually collected</option>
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
