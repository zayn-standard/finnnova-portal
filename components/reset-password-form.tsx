"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { homeForRole, isAppRole, requiresStaffMfa } from "@/lib/auth/roles";

export function ResetPasswordForm() {
  const router = useRouter();
  const configured = Boolean(getPublicSupabaseEnv());
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(!configured);
  const [hasSession, setHasSession] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();
    void supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session));
      setReady(true);
    });
  }, [configured]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setMessage("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setMessage("The two passwords do not match. Type the same password in both boxes.");
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setMessage("The new password could not be saved. Request a new reset email from the login page.");
        return;
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (!isAppRole(profile?.role)) {
        router.replace("/login?error=role");
        return;
      }
      const home = homeForRole(profile.role);
      if (requiresStaffMfa(profile.role)) {
        const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assurance?.currentLevel !== "aal2") {
          router.replace(`/mfa?next=${encodeURIComponent(home)}`);
          router.refresh();
          return;
        }
      }
      router.replace(home);
      router.refresh();
    } catch {
      setMessage("The new password could not be saved. Request a new reset email from the login page.");
    } finally {
      setPending(false);
    }
  }

  if (!ready) {
    return <p className="text-sm text-muted">Checking your reset link…</p>;
  }
  if (!hasSession) {
    return (
      <p className="text-sm text-muted">
        Open the password reset link from your email first. If that link expired, go back to login
        and use Forgot password again.
      </p>
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block text-muted">New password</span>
        <input
          className="w-full rounded-md border border-line px-3 py-2"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Confirm password</span>
        <input
          className="w-full rounded-md border border-line px-3 py-2"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
        />
      </label>
      {message ? <p className="text-sm text-danger">{message}</p> : null}
      <button
        className="rounded-md bg-emerald px-4 py-2 text-sm text-white disabled:opacity-60"
        type="submit"
        disabled={pending}
      >
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
