"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function PayoutForm() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: String(form.get("reference") || "") }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Payout marked paid." : data.error || "Could not mark paid.");
    if (data.ok) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-6 flex gap-2">
      <input
        className="rounded-2xl border border-line px-3 py-2 text-sm"
        name="reference"
        placeholder="Payment reference"
        required
      />
      <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">
        Mark payout paid
      </button>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </form>
  );
}
