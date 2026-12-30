"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  MFA_CODE_ERROR,
  createMfaSubmitGate,
  mfaPortalPath,
  roleFromProfile,
  verifyStaffMfaCode,
} from "@/lib/auth/mfa-submit";

export function MfaForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [secret, setSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"enroll" | "challenge">("challenge");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const started = useRef(false);
  const submitGate = useRef(createMfaSubmitGate());
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);

  function supabase() {
    if (!clientRef.current) {
      clientRef.current = createClient();
    }
    return clientRef.current;
  }

  async function destinationAfterMfa() {
    const client = supabase();
    const {
      data: { user },
    } = await client.auth.getUser();
    let role = null;
    if (user) {
      const { data: profile } = await client.from("profiles").select("role").eq("id", user.id).maybeSingle();
      role = roleFromProfile(profile?.role);
    }
    return mfaPortalPath(role, search.get("next"));
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const client = supabase();
    void (async () => {
      const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance.data?.currentLevel === "aal2") {
        router.replace(await destinationAfterMfa());
        router.refresh();
        return;
      }

      const factors = await client.auth.mfa.listFactors();
      const verified = factors.data?.totp.find((factor) => factor.status === "verified");
      if (verified) {
        setFactorId(verified.id);
        setMode("challenge");
        setReady(true);
        return;
      }
      for (const factor of factors.data?.totp ?? []) {
        if (factor.status !== "verified") {
          await client.auth.mfa.unenroll({ factorId: factor.id });
        }
      }
      const enrolled = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "FinNova Relief staff",
      });
      if (enrolled.error || !enrolled.data) {
        setError("Authenticator enrollment could not start. Refresh this page and try again.");
        setReady(true);
        return;
      }
      setFactorId(enrolled.data.id);
      setSecret(enrolled.data.totp.secret);
      setMode("enroll");
      setReady(true);
    })();
    // Mount once: listing factors or enrolling again would start extra MFA work.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId || pending || submitGate.current.pending()) return;
    setPending(true);
    setError(null);
    const result = await submitGate.current.run(() =>
      verifyStaffMfaCode(supabase(), { factorId, code }),
    );
    if (!result.ok) {
      setError(result.error || MFA_CODE_ERROR);
      setPending(false);
      return;
    }
    router.replace(await destinationAfterMfa());
    router.refresh();
  }

  if (!ready) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-2xl border border-line bg-card p-6">
        <h1 className="text-2xl font-semibold text-ink">Staff authenticator</h1>
        <p className="mt-3 text-sm text-muted">Checking your authenticator…</p>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mx-auto mt-10 max-w-md space-y-4 rounded-2xl border border-line bg-card p-6">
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
          disabled={pending || !factorId}
          required
        />
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button
        className="rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        type="submit"
        disabled={pending || !factorId}
      >
        {pending ? "Verifying…" : "Verify"}
      </button>
    </form>
  );
}
