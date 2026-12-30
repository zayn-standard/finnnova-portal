"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function MfaForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [secret, setSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"enroll" | "challenge">("challenge");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const supabase = createClient();
    void (async () => {
      const factors = await supabase.auth.mfa.listFactors();
      const verified = factors.data?.totp.find((factor) => factor.status === "verified");
      if (verified) {
        setFactorId(verified.id);
        setMode("challenge");
        return;
      }
      for (const factor of factors.data?.totp ?? []) {
        if (factor.status !== "verified") {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        }
      }
      const enrolled = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "FinNova Relief staff" });
      if (enrolled.error || !enrolled.data) {
        setError(enrolled.error?.message || "Authenticator enrollment could not start.");
        return;
      }
      setFactorId(enrolled.data.id);
      setSecret(enrolled.data.totp.secret);
      setMode("enroll");
    })();
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId) return;
    setError(null);
    const supabase = createClient();
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      setError(challenge.error?.message || "The authenticator challenge failed.");
      return;
    }
    const verified = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code: code.trim(),
    });
    if (verified.error) {
      setError(verified.error.message);
      return;
    }
    router.replace(search.get("next") || "/portal");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-10 max-w-md space-y-4 rounded-2xl border border-line bg-card p-6">
      <h1 className="text-2xl font-semibold text-ink">Staff authenticator</h1>
      <p className="text-sm text-muted">
        Admin, staff, compliance, negotiator, attorney, and team lead accounts must confirm an authenticator code before opening staff files.
      </p>
      {mode === "enroll" && secret ? (
        <p className="text-sm">
          Add this secret to an authenticator app: <code data-testid="totp-secret">{secret}</code>
        </p>
      ) : null}
      <label className="block text-sm">
        Authenticator code
        <input
          className="mt-1 w-full rounded-2xl border border-line px-3 py-2"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          required
        />
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button className="rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white" type="submit">
        Verify
      </button>
    </form>
  );
}
