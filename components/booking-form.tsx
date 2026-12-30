"use client";

import { useState } from "react";

export function BookingForm({ defaultNotes = "" }: { defaultNotes?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.get("fullName"),
        email: form.get("email"),
        phone: form.get("phone"),
        businessName: form.get("businessName"),
        preferredTimes: form.get("preferredTimes"),
        notes: form.get("notes"),
        callConsent: form.get("callConsent") === "on",
        textConsent: form.get("textConsent") === "on",
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      setError(data.error || "The request could not be saved.");
      return;
    }
    setMessage("Request saved. A person will follow up about the preferred times.");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-md border border-line bg-card p-6">
      <label className="block text-sm">Name<input className="mt-1 w-full rounded-md border border-line px-3 py-2" name="fullName" required /></label>
      <label className="block text-sm">Email<input className="mt-1 w-full rounded-md border border-line px-3 py-2" name="email" type="email" required /></label>
      <label className="block text-sm">Phone<input className="mt-1 w-full rounded-md border border-line px-3 py-2" name="phone" /></label>
      <label className="block text-sm">Business name<input className="mt-1 w-full rounded-md border border-line px-3 py-2" name="businessName" /></label>
      <label className="block text-sm">Preferred times<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="preferredTimes" required /></label>
      <label className="block text-sm">Notes<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" defaultValue={defaultNotes} /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="callConsent" /><span>I agree to a call about this request. This box starts unchecked.</span></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="textConsent" /><span>I agree to a text about this request. This box starts unchecked.</span></label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {message ? <p className="text-sm">{message}</p> : null}
      <button className="rounded-md bg-emerald px-4 py-2 text-sm font-semibold text-white" type="submit">Request the call</button>
    </form>
  );
}
