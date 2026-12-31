"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { US_STATES } from "@/config/us-states";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

const inputClass =
  "w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base text-ink outline-none focus:border-emerald";

export const EMBED_REFER_SUCCESS =
  "Thanks. A FinNova specialist will reach out. FinNova is not a lender or a law firm, and results vary.";

/**
 * The short referral form a partner can place on their own site. Posts to
 * /api/referral-form with the partner's code so the file carries their credit.
 */
export function EmbedReferForm({ code }: { code: string }) {
  const action = usePortalAction<{ merchantId?: string }>();
  const [done, setDone] = useState(false);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const [businessName, setBusinessName] = useState("");
  const [yourName, setYourName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("");
  const [estimatedDebt, setEstimatedDebt] = useState("");
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.run(
      () =>
        postJson("/api/referral-form", {
          code,
          businessName,
          yourName,
          phone,
          email,
          state,
          estimatedDebt: Number(estimatedDebt),
          consent,
          honeypot,
          startedAt: startedAt.current,
        }),
      {
        failure: "The form could not be sent.",
        refresh: false,
        onSuccess: () => setDone(true),
      },
    );
  }

  if (done) {
    return (
      <p role="status" className="rounded-2xl border border-line bg-card p-5 text-sm leading-6 text-ink">
        {EMBED_REFER_SUCCESS}
      </p>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-3 rounded-2xl border border-line bg-card p-5">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald uppercase">Business debt review</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-ink">Ask FinNova to take a look</h1>
        <p className="mt-1 text-sm text-muted">For unsecured business debt of $50,000 or more. Not available in WA, NJ, or PA.</p>
      </div>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-ink">Business name</span>
        <input className={inputClass} name="businessName" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-ink">Your name</span>
        <input className={inputClass} name="yourName" value={yourName} onChange={(e) => setYourName(e.target.value)} required />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Phone</span>
          <input className={inputClass} name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Email</span>
          <input className={inputClass} name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">State</span>
          <select className={inputClass} name="state" value={state} onChange={(e) => setState(e.target.value)} required>
            <option value="" disabled>
              Choose a state
            </option>
            {US_STATES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Rough unsecured business debt total</span>
          <input
            className={inputClass}
            name="estimatedDebt"
            type="number"
            min={50000}
            step={1000}
            placeholder="50000"
            value={estimatedDebt}
            onChange={(e) => setEstimatedDebt(e.target.value)}
            required
          />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" name="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
        <span className="text-ink">I agree FinNova may contact me about my business debt.</span>
      </label>
      <input className="hidden" name="company_website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      <div>
        <ActionButton type="submit" state={action.state} pendingLabel="Sending" doneLabel="Sent" className="px-6">
          Send to FinNova
        </ActionButton>
        <div className="mt-3">
          <ActionMessage state={action.state} message={action.message} />
        </div>
      </div>
      <p className="text-xs leading-5 text-muted">
        FinNova is not a lender or a law firm. Results vary. Submitting this form is not an application and does not change any debt.
      </p>
    </form>
  );
}
