"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

async function post(body: Record<string, unknown>) {
  const response = await fetch("/api/admin/spiffs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await response.json()) as { ok: boolean; error?: string };
}

const field = "mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm";

export function SpiffRuleForm({
  code,
  name,
  threshold,
  amount,
  isActive,
}: {
  code: string;
  name: string;
  threshold: number;
  amount: number;
  isActive: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await post({
      action: "rule",
      code,
      name: String(form.get("name") || ""),
      threshold: Number(form.get("threshold")),
      amount: Number(form.get("amount")),
      isActive: form.get("isActive") === "on",
    });
    setMessage(result.ok ? "Saved and audit-logged." : result.error || "Could not save.");
    if (result.ok) router.refresh();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="grid gap-3 text-sm md:grid-cols-[1.4fr_0.6fr_0.8fr_auto_auto] md:items-end">
      <label>
        Name
        <input className={field} name="name" defaultValue={name} required />
      </label>
      <label>
        Files in a month
        <input className={field} name="threshold" type="number" min={1} step={1} defaultValue={threshold} required />
      </label>
      <label>
        Amount (USD)
        <input className={field} name="amount" type="number" min={0} step={50} defaultValue={amount} required />
      </label>
      <label className="flex items-center gap-2 pb-2">
        <input name="isActive" type="checkbox" defaultChecked={isActive} />
        Active
      </label>
      <button className="rounded-full bg-emerald px-4 py-2 font-semibold text-white" type="submit">
        Save
      </button>
      {message ? <p className="text-xs text-muted md:col-span-5">{message}</p> : null}
    </form>
  );
}

export function SpiffReviewActions({ awardId, status }: { awardId: string; status: string }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  async function act(action: "approve" | "pay" | "void") {
    const result = await post({ action, awardId, notes, payoutReference: reference || null });
    setMessage(result.ok ? "Updated and audit-logged." : result.error || "Could not update.");
    if (result.ok) router.refresh();
  }
  if (status === "paid" || status === "voided") return null;
  return (
    <div className="mt-3 grid gap-2 text-sm md:grid-cols-[1fr_1fr_auto]">
      <input
        className={field}
        placeholder="Note (required to void)"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />
      {status === "approved" ? (
        <input
          className={field}
          placeholder="Payout reference (ACH trace, check number)"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
      ) : (
        <span />
      )}
      <div className="flex flex-wrap gap-2">
        {status === "earned" ? (
          <button className="rounded-full bg-emerald px-4 py-2 font-semibold text-white" type="button" onClick={() => void act("approve")}>
            Approve
          </button>
        ) : null}
        {status === "approved" ? (
          <button className="rounded-full bg-emerald px-4 py-2 font-semibold text-white" type="button" onClick={() => void act("pay")}>
            Mark paid
          </button>
        ) : null}
        <button className="rounded-full border border-line px-4 py-2 font-semibold text-ink" type="button" onClick={() => void act("void")}>
          Void
        </button>
      </div>
      {message ? <p className="text-xs text-muted md:col-span-3">{message}</p> : null}
    </div>
  );
}
