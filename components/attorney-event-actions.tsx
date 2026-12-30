"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AttorneyEventActions({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function send(body: Record<string, unknown>) {
    const response = await fetch("/api/attorney/legal-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, ...body }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Saved." : data.error || "Could not save.");
    if (data.ok) router.refresh();
  }

  return (
    <div className="mt-2 flex flex-wrap gap-2 text-sm">
      <button className="rounded-full border border-line px-3 py-1" type="button" onClick={() => void send({ confirmDeadline: true })}>
        Confirm deadline
      </button>
      <button className="rounded-full border border-line px-3 py-1" type="button" onClick={() => void send({ letterApprovalStatus: "pending" })}>
        Mark letter approval pending
      </button>
      {message ? <span className="text-muted">{message}</span> : null}
    </div>
  );
}
