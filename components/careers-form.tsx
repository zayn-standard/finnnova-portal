"use client";

import { useState, type FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

const MAILTO =
  "mailto:zayn@finnnovarelief.com?subject=FinNova%20Relief%20careers%20application";

export function CareersForm() {
  const action = usePortalAction();
  const [fallback, setFallback] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await action.run(
      () =>
        postJson("/api/careers", {
          fullName: form.get("fullName"),
          email: form.get("email"),
          phone: form.get("phone"),
          roleInterest: form.get("roleInterest"),
          portfolioUrl: form.get("portfolioUrl"),
          note: form.get("note"),
        }),
      {
        success: "Application received. FinNova Relief will follow up if there is a fit.",
        failure: "The application could not be stored.",
        refresh: false,
      },
    );
    if (!result) return;
    setFallback(!result.ok);
    if (result.ok) formElement.reset();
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
      <ActionButton type="submit" state={action.state} pendingLabel="Sending" doneLabel="Sent" className="px-5 py-3">
        Send application
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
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
