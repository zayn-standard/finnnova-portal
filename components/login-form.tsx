"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { homeForRole, type AppRole } from "@/lib/auth/roles";

export function LoginForm({ demoMode }: { demoMode: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function sendLink(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/auth/magic-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await response.json()) as { ok: boolean; message?: string; error?: string };
    setMessage(data.message || data.error || (data.ok ? "Check your email for the login link." : "Unable to send link."));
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
            className="w-full rounded-2xl border border-line px-3 py-2"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <button className="rounded-full bg-emerald px-4 py-2 text-sm text-white" type="submit">
          Send magic link
        </button>
      </form>
      {demoMode ? (
        <div>
          <p className="text-sm text-muted">Local demo roles</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["admin", "staff", "iso", "merchant", "negotiator", "compliance", "attorney", "team_lead"] as AppRole[]).map((role) => (
              <button
                key={role}
                type="button"
                className="rounded-2xl border border-line px-3 py-2 text-sm capitalize"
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
