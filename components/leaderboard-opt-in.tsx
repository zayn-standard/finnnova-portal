"use client";

import type { FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function LeaderboardOptIn({
  displayName,
  optedIn,
}: {
  displayName: string;
  optedIn: boolean;
}) {
  const action = usePortalAction();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        postJson("/api/iso/leaderboard", {
          displayName: String(form.get("displayName") ?? ""),
          optIn: form.get("optIn") === "on",
        }),
      { success: "Leaderboard preference saved.", failure: "Could not save." },
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold text-2xl text-navy">Leaderboard listing</h2>
      <p className="mt-2 text-sm text-muted">
        Only an opted-in display name and totals appear. Legal names stay private.
      </p>
      <label className="mt-3 block text-sm">
        Display name
        <input
          name="displayName"
          defaultValue={displayName}
          required
          className="mt-1 w-full rounded-xl border border-line px-3 py-2"
        />
      </label>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input name="optIn" type="checkbox" defaultChecked={optedIn} />
        Show this display name on the leaderboard
      </label>
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved" className="mt-3">
        Save listing
      </ActionButton>
      <div className="mt-2">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}
