"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { homeForRole, type AppRole } from "@/lib/auth/roles";
import type { LoginDoor } from "@/lib/auth/login-doors";

export function LoginForm({
  demoMode,
  door,
  nextPath,
}: {
  demoMode: boolean;
  door: LoginDoor | null;
  nextPath: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<"password" | "link" | "reset" | null>(null);

  async function signInWithPassword(event: FormEvent) {
    event.preventDefault();
    setPending("password");
    setMessage(null);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(door ? { as: door } : {}),
          ...(nextPath ? { next: nextPath } : {}),
        }),
      });
      const data = (await response.json()) as {
        ok: boolean;
        redirect?: string;
        error?: string;
      };
      if (!response.ok || !data.ok || !data.redirect) {
        setMessage(
          data.error ||
            "That email or password did not match. Try again, or use Forgot password to set a new one.",
        );
        return;
      }
      router.push(data.redirect);
      router.refresh();
    } catch {
      setMessage("Sign-in could not finish. Check your connection, then try again.");
    } finally {
      setPending(null);
    }
  }

  async function sendLink() {
    setPending("link");
    setMessage(null);
    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          ...(door ? { as: door } : {}),
          ...(nextPath ? { next: nextPath } : {}),
        }),
      });
      const data = (await response.json()) as { ok: boolean; message?: string; error?: string };
      setMessage(
        data.message ||
          data.error ||
          (data.ok
            ? "Check your email for the login link. Open it on this same device."
            : "The login link could not be sent. Try again in a minute."),
      );
    } catch {
      setMessage("The login link could not be sent. Try again in a minute.");
    } finally {
      setPending(null);
    }
  }

  async function sendReset() {
    setPending("reset");
    setMessage(null);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { ok: boolean; message?: string; error?: string };
      setMessage(
        data.message ||
          data.error ||
          (data.ok
            ? "If that email has a portal account, a reset link is on the way. Open it, then choose a new password."
            : "The password reset email could not be sent. Wait a minute, then try again."),
      );
    } catch {
      setMessage("The password reset email could not be sent. Wait a minute, then try again.");
    } finally {
      setPending(null);
    }
  }

  async function demoLogin(role: AppRole) {
    const response = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (response.ok) {
      router.push(homeForRole(role));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {demoMode ? (
        <p className="text-sm text-muted">
          Local demo mode is on. Use a role button below. Password and email links need Supabase
          configured.
        </p>
      ) : (
        <>
          <form onSubmit={(event) => void signInWithPassword(event)} className="space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Email</span>
              <input
                className="w-full rounded-xl border border-line px-3 py-2.5"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Password</span>
              <input
                className="w-full rounded-xl border border-line px-3 py-2.5"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button
              className="inline-flex w-full items-center justify-center rounded-full bg-emerald px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-bright disabled:opacity-60"
              type="submit"
              disabled={pending !== null}
            >
              {pending === "password" ? "Signing in" : "Sign in"}
            </button>
          </form>
          <div className="flex flex-wrap gap-3">
            <button
              className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream disabled:opacity-60"
              type="button"
              disabled={pending !== null || !email}
              onClick={() => void sendLink()}
            >
              {pending === "link" ? "Sending" : "Email me a login link"}
            </button>
            <button
              className="text-sm text-emerald underline disabled:opacity-60"
              type="button"
              disabled={pending !== null || !email}
              onClick={() => void sendReset()}
            >
              {pending === "reset" ? "Sending reset" : "Forgot password"}
            </button>
          </div>
        </>
      )}
      {demoMode ? (
        <div>
          <p className="text-sm text-muted">Local demo roles</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["admin", "staff", "iso", "merchant", "negotiator", "compliance", "attorney", "team_lead"] as AppRole[]).map((role) => (
              <button
                key={role}
                type="button"
                className="rounded-full border border-line px-3 py-2 text-sm font-semibold capitalize transition hover:bg-cream"
                onClick={() => void demoLogin(role)}
              >
                {role === "staff" ? "staff (Kiana)" : role}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </div>
  );
}
