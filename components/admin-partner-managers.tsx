"use client";

import type { FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export type PartnerManagerRow = {
  id: string;
  displayName: string;
  email: string;
  phone: string | null;
  bookingUrl: string | null;
  rotationOrder: number;
  active: boolean;
  partnerCount: number;
  lastAssignedAt: string | null;
};

function ManagerToggle({ manager }: { manager: PartnerManagerRow }) {
  const action = usePortalAction();
  return (
    <div className="flex items-center gap-3">
      <ActionButton
        type="button"
        size="sm"
        variant={manager.active ? "ghost" : "secondary"}
        state={action.state}
        pendingLabel={manager.active ? "Pausing" : "Resuming"}
        doneLabel={manager.active ? "Paused" : "Resumed"}
        onClick={() =>
          void action.run(
            () => postJson("/api/admin/partner-managers", { action: "toggle", managerId: manager.id, active: !manager.active }),
            { success: manager.active ? "Paused. New partners skip them." : "Back in the rotation.", failure: "Could not update." },
          )
        }
      >
        {manager.active ? "Pause" : "Resume"}
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

/** Who new partners are handed to, in rotation. Paused managers are skipped. */
export function AdminPartnerManagers({ managers }: { managers: PartnerManagerRow[] }) {
  const action = usePortalAction();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await action.run(
      () =>
        postJson("/api/admin/partner-managers", {
          action: "add",
          displayName: String(form.get("displayName") || ""),
          email: String(form.get("email") || ""),
          phone: String(form.get("phone") || ""),
          bookingUrl: String(form.get("bookingUrl") || ""),
          rotationOrder: Number(form.get("rotationOrder") || 100),
        }),
      { success: "Manager added. New partners rotate to them from now on.", failure: "Could not add the manager." },
    );
    if (result?.ok) formElement.reset();
  }

  return (
    <section className="rounded-3xl border border-line bg-card p-6">
      <h2 className="text-xl font-semibold tracking-tight text-ink">Partner managers</h2>
      <p className="mt-1 text-sm text-muted">
        Every new partner is handed to the next manager in rotation. Pause a manager and new partners skip them. Existing partners keep their manager.
      </p>
      {managers.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-5 text-sm text-muted">
          No managers yet. Partners stay unassigned until you add one.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line text-sm">
          {managers.map((manager) => (
            <li key={manager.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink">
                  {manager.displayName}
                  <span className="ml-2 rounded-full bg-cream px-2 py-0.5 text-xs font-semibold text-muted">#{manager.rotationOrder}</span>
                  {manager.active ? null : <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Paused</span>}
                </p>
                <p className="text-xs text-muted">
                  {manager.email}
                  {manager.phone ? ` · ${manager.phone}` : ""} · {manager.partnerCount} {manager.partnerCount === 1 ? "partner" : "partners"}
                  {manager.bookingUrl ? " · booking link set" : " · no booking link"}
                </p>
              </div>
              <ManagerToggle manager={manager} />
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Name</span>
          <input className="w-full rounded-xl border border-line px-3 py-2" name="displayName" required />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Work email</span>
          <input className="w-full rounded-xl border border-line px-3 py-2" name="email" type="email" required />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Phone</span>
          <input className="w-full rounded-xl border border-line px-3 py-2" name="phone" type="tel" />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink">Booking link</span>
          <input className="w-full rounded-xl border border-line px-3 py-2" name="bookingUrl" type="url" placeholder="https://" />
          <span className="mt-1 block text-xs text-muted">Partners see a Book a call button when this is set.</span>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Rotation order</span>
          <input className="w-full rounded-xl border border-line px-3 py-2" name="rotationOrder" type="number" min={1} max={999} defaultValue={managers.length + 1} required />
        </label>
        <div className="sm:col-span-2">
          <ActionButton type="submit" state={action.state} pendingLabel="Adding" doneLabel="Added">
            Add manager
          </ActionButton>
          <div className="mt-2">
            <ActionMessage state={action.state} message={action.message} />
          </div>
        </div>
      </form>
    </section>
  );
}
