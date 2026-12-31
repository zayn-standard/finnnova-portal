"use client";

import type { FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function PayoutForm({ partners = [] }: { partners?: { id: string; name: string }[] }) {
  const action = usePortalAction();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const reference = String(data.get("reference") || "");
    const isoId = String(data.get("isoId") || "") || undefined;
    const result = await action.run(() => postJson("/api/payouts", { reference, isoId }), {
      success: "Payout marked paid.",
      failure: "Could not mark paid.",
    });
    if (result?.ok) form.reset();
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-6 flex flex-wrap items-center gap-2">
      {partners.length > 0 ? (
        <select className="rounded-2xl border border-line bg-card px-3 py-2 text-sm" name="isoId" required defaultValue="">
          <option value="" disabled>
            Partner
          </option>
          {partners.map((partner) => (
            <option key={partner.id} value={partner.id}>
              {partner.name}
            </option>
          ))}
        </select>
      ) : null}
      <input
        className="rounded-2xl border border-line px-3 py-2 text-sm"
        name="reference"
        placeholder="Payment reference"
        required
      />
      <ActionButton type="submit" state={action.state} pendingLabel="Marking paid" doneLabel="Marked paid">
        Mark payout paid
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}
