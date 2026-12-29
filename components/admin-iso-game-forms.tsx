"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

async function post(body: Record<string, unknown>) {
  const response = await fetch("/api/admin/iso-game", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await response.json()) as { ok: boolean; error?: string };
}

export function AwardBadgeForm({
  isos,
  badges,
}: {
  isos: Array<{ id: string; displayName: string }>;
  badges: Array<{ code: string; name: string }>;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await post({
      action: "award",
      isoId: String(form.get("isoId") || ""),
      badgeCode: String(form.get("badgeCode") || ""),
      reason: String(form.get("reason") || ""),
    });
    setMessage(result.ok ? "Badge awarded and audit-logged." : result.error || "Could not award.");
    if (result.ok) router.refresh();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        ISO
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="isoId" required defaultValue="">
          <option value="" disabled>Choose an ISO</option>
          {isos.map((iso) => (
            <option key={iso.id} value={iso.id}>{iso.displayName}</option>
          ))}
        </select>
      </label>
      <label>
        Badge
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="badgeCode" required defaultValue="">
          <option value="" disabled>Choose a badge</option>
          {badges.map((badge) => (
            <option key={badge.code} value={badge.code}>{badge.name}</option>
          ))}
        </select>
      </label>
      <label>
        Reason
        <textarea className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="reason" required />
      </label>
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">Award badge</button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}

export function ChallengeForm() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await post({
      action: "challenge",
      title: String(form.get("title") || ""),
      metric: String(form.get("metric") || "active_enrollments"),
      target: Number(form.get("target") || 0),
      rewardText: String(form.get("rewardText") || ""),
      endsAt: new Date(String(form.get("endsAt") || "")).toISOString(),
    });
    setMessage(result.ok ? "Challenge created." : result.error || "Could not save.");
    if (result.ok) router.refresh();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        Title
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="title" required />
      </label>
      <label>
        Metric
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="metric" defaultValue="active_enrollments">
          <option value="active_enrollments">Active enrollments</option>
          <option value="enrolled_debt">Enrolled debt</option>
          <option value="submissions">Submissions</option>
        </select>
      </label>
      <label>
        Target
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="target" type="number" min="1" required />
      </label>
      <label>
        Text reward
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="rewardText" required />
      </label>
      <label>
        Ends
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="endsAt" type="date" required />
      </label>
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">Create challenge</button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}

export function LevelEditForm({
  code,
  displayName,
  commissionRate,
  threshold,
}: {
  code: string;
  displayName: string;
  commissionRate: number;
  threshold: number | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const thresholdRaw = String(form.get("threshold") || "");
    const result = await post({
      action: "level",
      code,
      displayName: String(form.get("displayName") || ""),
      commissionRate: Number(form.get("commissionRate") || 0) / 100,
      threshold: thresholdRaw === "" ? null : Number(thresholdRaw),
    });
    setMessage(result.ok ? "Level saved." : result.error || "Could not save.");
    if (result.ok) router.refresh();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm md:grid-cols-4">
      <label>
        Name
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="displayName" defaultValue={displayName} required />
      </label>
      <label>
        Rate %
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="commissionRate" type="number" step="0.1" defaultValue={Math.round(commissionRate * 1000) / 10} required />
      </label>
      <label>
        Active threshold
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="threshold" type="number" defaultValue={threshold ?? ""} />
      </label>
      <button className="self-end rounded-full bg-emerald px-3 py-2 text-white" type="submit">Save {displayName}</button>
      {message ? <p className="text-muted md:col-span-4">{message}</p> : null}
    </form>
  );
}

export function PerkEditForm({ code, name, description }: { code: string; name: string; description: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await post({
      action: "perk",
      code,
      name: String(form.get("name") || ""),
      description: String(form.get("description") || ""),
    });
    setMessage(result.ok ? "Perk saved." : result.error || "Could not save.");
    if (result.ok) router.refresh();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        Perk name
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="name" defaultValue={name} required />
      </label>
      <label>
        Description
        <textarea className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="description" defaultValue={description} required />
      </label>
      <button className="rounded-full bg-emerald px-3 py-2 text-white" type="submit">Save perk</button>
      {message ? <p className="text-muted">{message}</p> : null}
    </form>
  );
}
