"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";
import type { PartnerCallCard } from "@/lib/partners/follow-up";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

/**
 * The weekly partner call. Hidden from partners and left out of every email
 * until a day and a time are set here.
 */
export function AdminPartnerCallCard({ card }: { card: PartnerCallCard | null }) {
  const [day, setDay] = useState<string>(card?.day ?? "Thursday");
  const [time, setTime] = useState(card?.time ?? "");
  const [link, setLink] = useState(card?.link ?? "");
  const [note, setNote] = useState(card?.note ?? "");
  const [shown, setShown] = useState(Boolean(card));
  const save = usePortalAction();
  const clear = usePortalAction();

  async function onSave() {
    await save.run(() => postJson("/api/admin/partner-call-card", { action: "set", day, time, link, note }), {
      failure: "The call card could not be saved.",
      onSuccess: () => setShown(true),
    });
  }

  async function onClear() {
    await clear.run(() => postJson("/api/admin/partner-call-card", { action: "clear" }), {
      failure: "The call card could not be hidden.",
      onSuccess: () => setShown(false),
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {shown ? "Partners see this on their Home and at the bottom of follow-up emails." : "Hidden. Partners see nothing until you set a day and a time."}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-ink">Day</span>
          <select value={day} onChange={(event) => setDay(event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2">
            {DAYS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-ink">Time</span>
          <input value={time} onChange={(event) => setTime(event.target.value)} placeholder="2:00 pm ET" className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2" />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-ink">Join link</span>
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" inputMode="url" className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2" />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-ink">One line for partners</span>
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="Bring a file if you have one." className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton type="button" state={save.state} pendingLabel="Saving" doneLabel="Saved" onClick={() => void onSave()}>
          {shown ? "Save changes" : "Show the call"}
        </ActionButton>
        {shown ? (
          <ActionButton type="button" variant="secondary" state={clear.state} pendingLabel="Hiding" doneLabel="Hidden" onClick={() => void onClear()}>
            Hide the call
          </ActionButton>
        ) : null}
      </div>
      <ActionMessage state={save.state} message={save.message} />
      <ActionMessage state={clear.state} message={clear.message} />
    </div>
  );
}
