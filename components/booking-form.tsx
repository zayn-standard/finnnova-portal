"use client";

import { useState } from "react";
import { fieldClass } from "@/components/ui";

export function BookingForm({ defaultNotes = "", source = "" }: { defaultNotes?: string; source?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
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
          source: form.get("source") || "",
        }),
      });
      const data = (await response.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error || "The request could not be saved.");
        return;
      }
      setMessage("Request saved. A person will follow up about the preferred times.");
    } catch {
      setError("The request could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  if (message) {
    return (
      <div className="rounded-3xl border border-line bg-card p-6 md:p-8">
        <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Received</p>
        <p className="mt-2 text-lg font-semibold text-ink">{message}</p>
        <p className="mt-2 text-sm leading-6 text-muted">
          A review call is not an offer to settle any debt. Results vary. This is not a loan.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-line bg-card p-6 md:p-8">
      <input type="hidden" name="source" value={source} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-ink">Name<input className={fieldClass} name="fullName" autoComplete="name" required /></label>
        <label className="block text-sm font-medium text-ink">Business name<input className={fieldClass} name="businessName" autoComplete="organization" /></label>
        <label className="block text-sm font-medium text-ink">Email<input className={fieldClass} name="email" type="email" autoComplete="email" required /></label>
        <label className="block text-sm font-medium text-ink">Phone<input className={fieldClass} name="phone" type="tel" autoComplete="tel" /></label>
      </div>
      <label className="block text-sm font-medium text-ink">Preferred times<textarea className={`${fieldClass} min-h-24`} name="preferredTimes" placeholder="For example: weekday mornings, or Tuesday after 2 p.m. Eastern" required /></label>
      <label className="block text-sm font-medium text-ink">Notes<textarea className={`${fieldClass} min-h-20`} name="notes" defaultValue={defaultNotes} placeholder="Anything we should know before the call" /></label>
      <label className="flex items-start gap-3 text-sm text-muted"><input type="checkbox" name="callConsent" className="mt-1 accent-emerald" /><span>I agree to a call about this request. This box starts unchecked.</span></label>
      <label className="flex items-start gap-3 text-sm text-muted"><input type="checkbox" name="textConsent" className="mt-1 accent-emerald" /><span>I agree to a text about this request. This box starts unchecked.</span></label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button
        className="inline-flex w-full items-center justify-center rounded-full bg-emerald px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-bright disabled:opacity-60 sm:w-auto"
        type="submit"
        disabled={busy}
      >
        {busy ? "Sending…" : "Request the call"}
      </button>
      <p className="text-xs leading-5 text-muted">
        Submitting this form does not enroll a business and does not promise a result. Not available in WA, NJ, or PA.
      </p>
    </form>
  );
}
