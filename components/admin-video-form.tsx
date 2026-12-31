"use client";

import { useState, type FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function AdminVideoForm({
  slot,
  title,
  url,
}: {
  slot: string;
  title: string;
  url: string | null;
}) {
  const [value, setValue] = useState(url ?? "");
  const action = usePortalAction();
  async function submit(event: FormEvent) {
    event.preventDefault();
    await action.run(() => postJson("/api/admin/videos", { slot, url: value }), {
      success: "Saved.",
      failure: "The video URL could not be saved.",
    });
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="rounded-2xl border border-line bg-card p-4">
      <p className="font-medium">{title}</p>
      <input className="mt-2 w-full rounded-md border border-line px-3 py-2" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Video URL" />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
          Save
        </ActionButton>
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}
