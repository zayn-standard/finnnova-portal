"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { TeamAlert } from "@/lib/data/team-alerts";

function ago(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

/**
 * The team bell. Shows how many partner alerts this person has not read,
 * opens a short list, and marks what was seen as read for this person only.
 */
export function TeamBell() {
  const [alerts, setAlerts] = useState<TeamAlert[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const unread = alerts.filter((alert) => !alert.read).length;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/staff/alerts", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { alerts?: TeamAlert[] };
        if (!cancelled && data.alerts) setAlerts(data.alerts);
      } catch {
        // The bell stays quiet when the request fails.
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 5 * 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || !unread) return;
    const ids = alerts.filter((alert) => !alert.read).map((alert) => alert.id);
    setAlerts((current) => current.map((alert) => ({ ...alert, read: true })));
    try {
      await fetch("/api/staff/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) });
    } catch {
      // Read state is a convenience; the list still shows.
    }
  }

  if (!loaded) return null;

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={unread ? `Team alerts, ${unread} unread` : "Team alerts"}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => void toggle()}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink transition hover:bg-cream"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread ? (
          <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-emerald px-1.5 text-[11px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div id={listId} role="region" aria-label="Team alerts" className="absolute left-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] lg:left-auto lg:right-0 rounded-2xl border border-line bg-card p-2 shadow-lg">
          {alerts.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">Nothing new from partners.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {alerts.map((alert) => {
                const body = (
                  <>
                    <p className="text-sm font-semibold text-ink">{alert.title}</p>
                    {alert.body ? <p className="mt-0.5 text-sm text-muted">{alert.body}</p> : null}
                    <p className="mt-1 text-xs text-muted">{ago(alert.createdAt)}</p>
                  </>
                );
                return (
                  <li key={alert.id}>
                    {alert.href ? (
                      <Link href={alert.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 transition hover:bg-cream">
                        {body}
                      </Link>
                    ) : (
                      <div className="px-3 py-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
