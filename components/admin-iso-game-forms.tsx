"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const FIELD = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2";
const SAVE =
  "inline-flex items-center justify-center justify-self-start rounded-full bg-emerald px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-bright disabled:opacity-60";

async function post(body: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch("/api/admin/iso-game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await response.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: "Could not reach the server. Nothing was confirmed as saved. Refresh and check." };
  }
}

function useSave() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(body: Record<string, unknown>, done: string) {
    setSaving(true);
    setMessage(null);
    const result = await post(body);
    setSaving(false);
    setMessage({ ok: result.ok, text: result.ok ? done : result.error || "Could not save." });
    if (result.ok) router.refresh();
    return result.ok;
  }
  return { saving, message, save };
}

function SaveMessage({ message }: { message: { ok: boolean; text: string } | null }) {
  return (
    <p role="status" className={message ? (message.ok ? "text-emerald" : "text-red-700") : "sr-only"}>
      {message?.text}
    </p>
  );
}

export function AwardBadgeForm({
  isos,
  badges,
}: {
  isos: Array<{ id: string; displayName: string }>;
  badges: Array<{ code: string; name: string }>;
}) {
  const { saving, message, save } = useSave();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const saved = await save({
      action: "award",
      isoId: String(form.get("isoId") || ""),
      badgeCode: String(form.get("badgeCode") || ""),
      reason: String(form.get("reason") || ""),
    }, "Badge awarded and logged.");
    if (saved) element.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-3 text-sm">
      <label>
        Partner
        <select className={FIELD} name="isoId" required defaultValue="">
          <option value="" disabled>Choose a partner</option>
          {isos.map((iso) => (
            <option key={iso.id} value={iso.id}>{iso.displayName}</option>
          ))}
        </select>
      </label>
      <label>
        Badge
        <select className={FIELD} name="badgeCode" required defaultValue="">
          <option value="" disabled>Choose a badge</option>
          {badges.map((badge) => (
            <option key={badge.code} value={badge.code}>{badge.name}</option>
          ))}
        </select>
      </label>
      <label>
        Reason (at least 8 characters, kept in the audit log)
        <textarea className={FIELD} name="reason" minLength={8} rows={2} required />
      </label>
      <button className={SAVE} type="submit" disabled={saving}>{saving ? "Saving…" : "Award badge"}</button>
      <SaveMessage message={message} />
    </form>
  );
}

export function ChallengeForm() {
  const { saving, message, save } = useSave();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const saved = await save({
      action: "challenge",
      title: String(form.get("title") || ""),
      metric: String(form.get("metric") || "active_enrollments"),
      target: Number(form.get("target") || 0),
      rewardText: String(form.get("rewardText") || ""),
      endsAt: new Date(`${String(form.get("endsAt") || "")}T23:59:59`).toISOString(),
    }, "Challenge created.");
    if (saved) element.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        Title
        <input className={FIELD} name="title" minLength={3} placeholder="January enrollment push" required />
      </label>
      <label>
        What counts
        <select className={FIELD} name="metric" defaultValue="active_enrollments">
          <option value="active_enrollments">Active enrollments</option>
          <option value="enrolled_debt">Enrolled debt</option>
          <option value="submissions">Submissions</option>
        </select>
      </label>
      <label>
        Target
        <input className={FIELD} name="target" type="number" min="1" required />
      </label>
      <label>
        Reward (a perk in words, not cash)
        <input className={FIELD} name="rewardText" minLength={2} placeholder="Priority onboarding" required />
      </label>
      <label>
        Last day
        <input className={FIELD} name="endsAt" type="date" required />
      </label>
      <button className={SAVE} type="submit" disabled={saving}>{saving ? "Saving…" : "Create challenge"}</button>
      <SaveMessage message={message} />
    </form>
  );
}

export function LevelEditForm({
  code,
  displayName,
  commissionRate,
  threshold,
  startingLevel,
}: {
  code: string;
  displayName: string;
  commissionRate: number;
  threshold: number | null;
  startingLevel: boolean;
}) {
  const { saving, message, save } = useSave();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const thresholdRaw = String(form.get("threshold") || "");
    await save({
      action: "level",
      code,
      displayName: String(form.get("displayName") || ""),
      commissionRate: Number(form.get("commissionRate") || 0) / 100,
      threshold: startingLevel || thresholdRaw === "" ? threshold : Number(thresholdRaw),
    }, "Level saved.");
  }
  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className={`mt-3 grid items-end gap-3 text-sm ${startingLevel ? "sm:grid-cols-[1fr_7rem_auto]" : "sm:grid-cols-[1fr_7rem_9rem_auto]"}`}
    >
      <label>
        Name
        <input className={FIELD} name="displayName" defaultValue={displayName} required />
      </label>
      <label>
        Rate %
        <input className={FIELD} name="commissionRate" type="number" step="0.1" min="0" max="30" defaultValue={Math.round(commissionRate * 1000) / 10} required />
      </label>
      {startingLevel ? null : (
        <label>
          Active files needed
          <input className={FIELD} name="threshold" type="number" min="1" step="1" defaultValue={threshold ?? ""} required />
        </label>
      )}
      <button className={SAVE} type="submit" disabled={saving} aria-label={`Save ${displayName}`}>
        {saving ? "Saving…" : "Save"}
      </button>
      <div className="sm:col-span-full">
        <SaveMessage message={message} />
      </div>
    </form>
  );
}

export function PerkEditForm({ code, name, description }: { code: string; name: string; description: string }) {
  const { saving, message, save } = useSave();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await save({
      action: "perk",
      code,
      name: String(form.get("name") || ""),
      description: String(form.get("description") || ""),
    }, "Perk saved.");
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        Perk name
        <input className={FIELD} name="name" defaultValue={name} required />
      </label>
      <label>
        Description
        <textarea className={FIELD} name="description" defaultValue={description} required />
      </label>
      <button className={SAVE} type="submit" disabled={saving}>{saving ? "Saving…" : "Save perk"}</button>
      <SaveMessage message={message} />
    </form>
  );
}
