"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { passwordStrength } from "@/lib/auth/password";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

type SignupSource = "" | "ad" | "partner_referral" | "finnova_staff" | "other";

const SOURCE_OPTIONS: Array<{ value: Exclude<SignupSource, "">; label: string }> = [
  { value: "ad", label: "Ad" },
  { value: "partner_referral", label: "Referral from a partner" },
  { value: "finnova_staff", label: "Someone at FinNova" },
  { value: "other", label: "Other" },
];

const inputClass = "w-full rounded-md border border-line px-3 py-2";

export function IsoApplyForm() {
  const action = usePortalAction<{ next?: string; code?: string }>();
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  // All values live in React state so no error path can clear what the partner typed.
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signupSource, setSignupSource] = useState<SignupSource>("");
  const [signupSourceDetail, setSignupSourceDetail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [existingLogin, setExistingLogin] = useState(false);
  const strength = passwordStrength(password);
  const needsDetail = signupSource === "partner_referral" || signupSource === "other";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setExistingLogin(false);
    const result = await action.run(
      () =>
        postJson("/api/iso/apply", {
          fullName,
          email,
          phone,
          password,
          signupSource,
          signupSourceDetail: needsDetail ? signupSourceDetail : "",
          honeypot,
          startedAt: startedAt.current,
        }),
      {
        failure: "The application could not be submitted.",
        next: (data) => data.next,
      },
    );
    if (result && !result.ok && result.code === "exists") {
      setExistingLogin(true);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Full name</span>
        <input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Email</span>
        <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Phone</span>
        <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Password</span>
        <div className="flex gap-2">
          <input className={inputClass} type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" className="rounded-md border border-line px-3 py-2 text-sm" onClick={() => setShowPassword((v) => !v)}>
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        <span className="mt-1 block text-xs text-muted">Strength: {strength.label}</span>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">How did you hear about us?</span>
        <select
          className={inputClass}
          name="signupSource"
          value={signupSource}
          onChange={(e) => setSignupSource(e.target.value as SignupSource)}
          required
        >
          <option value="" disabled>
            Choose one
          </option>
          {SOURCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {needsDetail ? (
        <label className="block text-sm">
          <span className="mb-1 block text-muted">{signupSource === "partner_referral" ? "Who referred you?" : "Tell us more"}</span>
          <input
            className={inputClass}
            name="signupSourceDetail"
            value={signupSourceDetail}
            onChange={(e) => setSignupSourceDetail(e.target.value)}
            maxLength={200}
          />
        </label>
      ) : null}
      <input className="hidden" name="company_website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      <ActionButton type="submit" state={action.state} pendingLabel="Creating account" doneLabel="Account created">
        Create account
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
      {existingLogin ? (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href="/login?as=iso" className="font-semibold text-emerald underline">
            Sign in
          </Link>
          <Link href="/reset-password" className="font-semibold text-emerald underline">
            Reset password
          </Link>
        </p>
      ) : null}
    </form>
  );
}
