"use client";

import type { FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

/** The two profile fields a partner owns: display name and phone. */
export function IsoProfileForm({ displayName, phone }: { displayName: string | null; phone: string | null }) {
  const action = usePortalAction();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        postJson("/api/iso/account", {
          displayName: form.get("displayName"),
          phone: form.get("phone"),
        }),
      { success: "Profile saved.", failure: "The profile could not be saved." },
    );
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink">Display name</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="displayName" defaultValue={displayName ?? ""} maxLength={80} placeholder="How the team and the leaderboard show you" />
        <span className="mt-1 block text-xs text-muted">Leave it blank to show your legal name.</span>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink">Phone</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="phone" type="tel" defaultValue={phone ?? ""} required />
      </label>
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save profile
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}
