"use client";

import { useState, type FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

function post(body: Record<string, unknown>) {
  return postJson("/api/admin/spiffs", body);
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
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        post({
          action: "rule",
          code,
          name: String(form.get("name") || ""),
          threshold: Number(form.get("threshold")),
          amount: Number(form.get("amount")),
          isActive: form.get("isActive") === "on",
        }),
      { success: "Saved and audit-logged.", failure: "Could not save." },
    );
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
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save
      </ActionButton>
      <div className="md:col-span-5">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

const REVIEW_LABELS: Record<"approve" | "pay" | "void", { success: string; pending: string; done: string }> = {
  approve: { success: "Approved and audit-logged.", pending: "Approving", done: "Approved" },
  pay: { success: "Marked paid and audit-logged.", pending: "Marking paid", done: "Paid" },
  void: { success: "Voided and audit-logged.", pending: "Voiding", done: "Voided" },
};

export function SpiffReviewActions({ awardId, status }: { awardId: string; status: string }) {
  const action = usePortalAction();
  const [active, setActive] = useState<"approve" | "pay" | "void" | null>(null);
  const [notes, setNotes] = useState("");
  const [reference, setReference] = useState("");

  async function act(key: "approve" | "pay" | "void") {
    setActive(key);
    await action.run(() => post({ action: key, awardId, notes, payoutReference: reference || null }), {
      success: REVIEW_LABELS[key].success,
      failure: "Could not update.",
    });
  }

  const stateFor = (key: "approve" | "pay" | "void") => (active === key ? action.state : "idle");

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
          <ActionButton
            type="button"
            state={stateFor("approve")}
            pendingLabel={REVIEW_LABELS.approve.pending}
            doneLabel={REVIEW_LABELS.approve.done}
            onClick={() => void act("approve")}
            disabled={action.pending && active !== "approve"}
          >
            Approve
          </ActionButton>
        ) : null}
        {status === "approved" ? (
          <ActionButton
            type="button"
            state={stateFor("pay")}
            pendingLabel={REVIEW_LABELS.pay.pending}
            doneLabel={REVIEW_LABELS.pay.done}
            onClick={() => void act("pay")}
            disabled={action.pending && active !== "pay"}
          >
            Mark paid
          </ActionButton>
        ) : null}
        <ActionButton
          type="button"
          variant="danger"
          state={stateFor("void")}
          pendingLabel={REVIEW_LABELS.void.pending}
          doneLabel={REVIEW_LABELS.void.done}
          onClick={() => void act("void")}
          disabled={action.pending && active !== "void"}
        >
          Void
        </ActionButton>
      </div>
      <div className="md:col-span-3">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </div>
  );
}
