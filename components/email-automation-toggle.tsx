"use client";

import { useState } from "react";

export function EmailAutomationToggle({
  eventName,
  paused,
}: {
  eventName: string;
  paused: boolean;
}) {
  const [current, setCurrent] = useState(paused);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setError(null);
    const response = await fetch("/api/admin/email-automations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName, paused: !current }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      setError(data.error || "The automation could not be updated.");
      return;
    }
    setCurrent((value) => !value);
  }

  return (
    <div>
      <button
        type="button"
        className="rounded-full border border-line px-3 py-1.5 text-sm"
        onClick={() => void toggle()}
      >
        {current ? "Paused" : "On"}
      </button>
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
    </div>
  );
}
