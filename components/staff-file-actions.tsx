"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

async function post(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await response.json()) as { ok: boolean; error?: string };
}

export function StaffFileActions({
  merchantId,
  negotiators,
  debts,
}: {
  merchantId: string;
  negotiators: Array<{ id: string; label: string }>;
  debts: Array<{ id: string; funder: string; status: string }>;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await post("/api/payments/schedule", {
      merchantId,
      amount: Number(form.get("amount")),
      scheduledFor: String(form.get("scheduledFor") ?? ""),
    });
    setMessage(result.ok ? "Weekly payment scheduled." : result.error || "Could not schedule.");
    if (result.ok) router.refresh();
  }

  async function onAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await post("/api/merchants/assign", {
      merchantId,
      negotiatorId: String(form.get("negotiatorId") ?? ""),
    });
    setMessage(result.ok ? "Negotiator assigned." : result.error || "Could not assign.");
    if (result.ok) router.refresh();
  }

  async function onDebt(debtId: string, status: string) {
    const result = await post("/api/debts/status", { debtId, status });
    setMessage(result.ok ? "Debt status saved." : result.error || "Could not save debt status.");
    if (result.ok) router.refresh();
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold text-2xl text-navy">File actions</h2>
      <form onSubmit={onSchedule} className="mt-4 grid gap-2 md:grid-cols-3">
        <input name="amount" type="number" min="1" step="0.01" required placeholder="Weekly amount" className="rounded-xl border border-line px-3 py-2" />
        <input name="scheduledFor" type="date" required className="rounded-xl border border-line px-3 py-2" />
        <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">
          Schedule weekly payment
        </button>
      </form>
      <form onSubmit={onAssign} className="mt-4 flex flex-wrap gap-2">
        <select name="negotiatorId" required className="rounded-xl border border-line px-3 py-2" defaultValue="">
          <option value="" disabled>
            Assign negotiator
          </option>
          {negotiators.map((negotiator) => (
            <option key={negotiator.id} value={negotiator.id}>
              {negotiator.label}
            </option>
          ))}
        </select>
        <button className="rounded-full bg-navy px-3 py-2 text-sm text-white" type="submit">
          Assign
        </button>
      </form>
      <ul className="mt-4 space-y-2 text-sm">
        {debts.map((debt) => (
          <li key={debt.id} className="flex flex-wrap items-center gap-2">
            <span>
              {debt.funder} · {debt.status}
            </span>
            <button
              className="rounded-full border border-line px-3 py-1"
              type="button"
              onClick={() => void onDebt(debt.id, "in_negotiation")}
            >
              Move to negotiation
            </button>
          </li>
        ))}
      </ul>
      {message ? <p className="mt-3 text-sm text-navy">{message}</p> : null}
    </section>
  );
}
