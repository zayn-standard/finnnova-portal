"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LeaderboardOptIn({
  displayName,
  optedIn,
}: {
  displayName: string;
  optedIn: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/iso/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: String(form.get("displayName") ?? ""),
        optIn: form.get("optIn") === "on",
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Leaderboard preference saved." : data.error || "Could not save.");
    if (data.ok) router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-card p-5">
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
      <button className="mt-3 rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">
        Save listing
      </button>
      {message ? <p className="mt-2 text-sm text-navy">{message}</p> : null}
    </form>
  );
}
