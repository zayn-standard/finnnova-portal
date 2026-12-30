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
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function sendLink(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, as: door, next: nextPath }),
      });
      const data = (await response.json()) as { ok: boolean; message?: string; error?: string };
      setMessage(
        data.message ||
          data.error ||
          (data.ok ? "Check your email for the login link." : "The login link could not be sent."),
      );
    } catch {
      setMessage("The login link could not be sent. Try again in a minute.");
    } finally {
      setPending(false);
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
      <form onSubmit={(event) => void sendLink(event)} className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Email</span>
          <input
            className="w-full rounded-md border border-line px-3 py-2"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <button
          className="rounded-md bg-emerald px-4 py-2 text-sm text-white disabled:opacity-60"
          type="submit"
          disabled={pending}
        >
          {pending ? "Sending" : "Send a login link"}
        </button>
      </form>
      {demoMode ? (
        <div>
          <p className="text-sm text-muted">Local sign-in for this unconfigured environment</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["admin", "staff", "iso", "merchant", "negotiator", "compliance", "attorney", "team_lead"] as AppRole[]).map((role) => (
              <button
                key={role}
                type="button"
                className="rounded-md border border-line px-3 py-2 text-sm capitalize"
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
