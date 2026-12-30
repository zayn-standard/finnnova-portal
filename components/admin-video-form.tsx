"use client";

import { useState, type FormEvent } from "react";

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
  const [message, setMessage] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slot, url: value }),
    });
    setMessage(response.ok ? "Saved." : "The video URL could not be saved.");
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="rounded-2xl border border-line bg-card p-4">
      <p className="font-medium">{title}</p>
      <input className="mt-2 w-full rounded-md border border-line px-3 py-2" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Video URL" />
      <button className="mt-3 rounded-md bg-emerald px-4 py-2 text-sm text-white" type="submit">Save</button>
      {message ? <p className="mt-2 text-sm text-muted">{message}</p> : null}
    </form>
  );
}
