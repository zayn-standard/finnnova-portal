"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { passwordStrength } from "@/lib/auth/password";

export function IsoApplyForm() {
  const router = useRouter();
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const strength = passwordStrength(password);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/iso/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, password, honeypot, startedAt: startedAt.current }),
      });
      const data = (await response.json()) as { ok: boolean; next?: string; error?: string };
      if (!data.ok || !data.next) {
        setError(data.error || "The application could not be submitted.");
        return;
      }
      router.push(data.next);
      router.refresh();
    } catch {
      setError("The application could not be submitted.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Full name</span>
        <input className="w-full rounded-md border border-line px-3 py-2" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Email</span>
        <input className="w-full rounded-md border border-line px-3 py-2" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Phone</span>
        <input className="w-full rounded-md border border-line px-3 py-2" value={phone} onChange={(e) => setPhone(e.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Password</span>
        <div className="flex gap-2">
          <input className="w-full rounded-md border border-line px-3 py-2" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" className="rounded-md border border-line px-3 py-2 text-sm" onClick={() => setShowPassword((v) => !v)}>
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        <span className="mt-1 block text-xs text-muted">Strength: {strength.label}</span>
      </label>
      <input className="hidden" name="company_website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white disabled:opacity-60" disabled={pending} type="submit">
        {pending ? "Creating account…" : "Create account"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}
