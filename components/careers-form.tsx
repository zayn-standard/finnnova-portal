"use client";

import { useState } from "react";

const MAILTO =
  "mailto:zayn@finnnovarelief.com?subject=FinNova%20Relief%20careers%20application";

export function CareersForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [fallback, setFallback] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setFallback(false);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await fetch("/api/careers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.get("fullName"),
        email: form.get("email"),
        phone: form.get("phone"),
        roleInterest: form.get("roleInterest"),
        portfolioUrl: form.get("portfolioUrl"),
        note: form.get("note"),
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      setFallback(true);
      setMessage(data.error || "The application could not be stored.");
      return;
    }
    setMessage("Application received. FinNova Relief will follow up if there is a fit.");
    formElement.reset();
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Name</span>
        <input name="fullName" required className="w-full rounded-md border border-line px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Email</span>
        <input name="email" type="email" required className="w-full rounded-md border border-line px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Phone</span>
        <input name="phone" className="w-full rounded-md border border-line px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Role interested in</span>
        <select name="roleInterest" required className="w-full rounded-md border border-line px-3 py-2" defaultValue="">
          <option value="" disabled>Choose a role</option>
          <option>Negotiator</option>
          <option>Back office / onboarding</option>
          <option>ISO partner manager</option>
          <option>Sales</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">LinkedIn or resume link</span>
        <input name="portfolioUrl" className="w-full rounded-md border border-line px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Short note</span>
        <textarea name="note" rows={4} className="w-full rounded-md border border-line px-3 py-2" />
      </label>
      <button className="rounded-md bg-emerald px-5 py-3 text-sm font-semibold text-white" type="submit">
        Send application
      </button>
      {message ? <p className="text-sm text-ink">{message}</p> : null}
      {fallback ? (
        <p className="text-sm">
          <a className="text-emerald underline" href={MAILTO}>
            Email zayn@finnnovarelief.com
          </a>
        </p>
      ) : null}
    </form>
  );
}
