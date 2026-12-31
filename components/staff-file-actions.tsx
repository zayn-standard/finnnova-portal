"use client";

import { useState, type FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function StaffFileActions({
  merchantId,
  negotiators,
  debts,
}: {
  merchantId: string;
  negotiators: Array<{ id: string; label: string }>;
  debts: Array<{ id: string; funder: string; status: string }>;
}) {
  const scheduleAction = usePortalAction();
  const assignAction = usePortalAction();
  const debtAction = usePortalAction();
  const [activeDebt, setActiveDebt] = useState<string | null>(null);

  async function onSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await scheduleAction.run(
      () =>
        postJson("/api/payments/schedule", {
          merchantId,
          amount: Number(data.get("amount")),
          scheduledFor: String(data.get("scheduledFor") ?? ""),
        }),
      { success: "Weekly payment scheduled.", failure: "Could not schedule." },
    );
    if (result?.ok) form.reset();
  }

  function onAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void assignAction.run(
      () =>
        postJson("/api/merchants/assign", {
          merchantId,
          negotiatorId: String(data.get("negotiatorId") ?? ""),
        }),
      { success: "Negotiator assigned.", failure: "Could not assign." },
    );
  }

  async function onDebt(debtId: string, status: string) {
    setActiveDebt(debtId);
    await debtAction.run(() => postJson("/api/debts/status", { debtId, status }), {
      success: "Debt status saved.",
      failure: "Could not save debt status.",
    });
  }

  const debtStateFor = (debtId: string) =>
    activeDebt === debtId ? debtAction.state : "idle";

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold text-2xl text-navy">File actions</h2>
      <form onSubmit={(event) => void onSchedule(event)} className="mt-4 grid gap-2 md:grid-cols-3">
        <input name="amount" type="number" min="1" step="0.01" required placeholder="Weekly amount" className="rounded-xl border border-line px-3 py-2" />
        <input name="scheduledFor" type="date" required className="rounded-xl border border-line px-3 py-2" />
        <ActionButton type="submit" state={scheduleAction.state} pendingLabel="Scheduling" doneLabel="Scheduled">
          Schedule weekly payment
        </ActionButton>
        <div className="md:col-span-3">
          <ActionMessage state={scheduleAction.state} message={scheduleAction.message} />
        </div>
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
        <ActionButton type="submit" state={assignAction.state} pendingLabel="Assigning" doneLabel="Assigned">
          Assign
        </ActionButton>
        <div className="w-full">
          <ActionMessage state={assignAction.state} message={assignAction.message} />
        </div>
      </form>
      <ul className="mt-4 space-y-2 text-sm">
        {debts.map((debt) => (
          <li key={debt.id} className="flex flex-wrap items-center gap-2">
            <span>
              {debt.funder} · {debt.status}
            </span>
            <ActionButton
              size="sm"
              variant="secondary"
              state={debtStateFor(debt.id)}
              pendingLabel="Moving"
              doneLabel="Moved"
              disabled={debtAction.pending && activeDebt !== debt.id}
              onClick={() => void onDebt(debt.id, "in_negotiation")}
            >
              Move to negotiation
            </ActionButton>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <ActionMessage state={debtAction.state} message={debtAction.message} />
      </div>
    </section>
  );
}
