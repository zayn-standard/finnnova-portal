"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LeadSummary } from "@/lib/data/leads";
import { formatPhone, localTimeLabel, type LeadStatus } from "@/lib/leads/model";
import { formatUsd } from "@/lib/format";
import { LogCallForm } from "@/components/lead-card";
import { StatusPill } from "@/components/lead-desk";

type Phase = "idle" | "connecting" | "ringing" | "active" | "ended";

type TelnyxCall = {
  state: string;
  hangup: () => Promise<void> | void;
  telnyxIDs?: { telnyxCallControlId?: string; telnyxSessionId?: string; telnyxLegId?: string };
};

type TelnyxClient = {
  remoteElement: string | HTMLMediaElement;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  on: (event: string, handler: (payload: unknown) => void) => unknown;
  newCall: (options: { destinationNumber: string; callerNumber?: string; audio?: boolean; video?: boolean }) => TelnyxCall;
};

const RINGING_STATES = new Set(["new", "requesting", "trying", "recovering", "ringing", "early", "answering"]);
const ENDED_STATES = new Set(["hangup", "destroy", "purge"]);

function elapsedLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/**
 * Work the queue one lead at a time. With Telnyx set up the call happens in
 * the browser; otherwise the rep taps the number on a phone and logs the
 * result here. Either way the disposition drives what happens next.
 */
export function LeadDialer({ queue, callingEnabled, repName }: { queue: LeadSummary[]; callingEnabled: boolean; repName: string }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [phone, setPhone] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [lastDuration, setLastDuration] = useState<number | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [autoNext, setAutoNext] = useState(true);
  const [stats, setStats] = useState({ dialed: 0, reached: 0, booked: 0, interested: 0 });
  const [done, setDone] = useState<string[]>([]);
  const clientRef = useRef<TelnyxClient | null>(null);
  const callRef = useRef<TelnyxCall | null>(null);
  const startedAt = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const remaining = queue.filter((lead) => !done.includes(lead.id));
  const lead = remaining[Math.min(index, Math.max(0, remaining.length - 1))] ?? null;
  const callable = lead ? lead.phoneViews.filter((entry) => entry.callable) : [];
  const currentPhone = phone && callable.some((entry) => entry.number === phone) ? phone : (callable[0]?.number ?? null);

  useEffect(() => {
    if (phase !== "active") return;
    const timer = window.setInterval(() => {
      if (startedAt.current) setElapsed(Math.round((Date.now() - startedAt.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    return () => {
      void callRef.current?.hangup();
      void clientRef.current?.disconnect();
    };
  }, []);

  const endCall = useCallback(() => {
    const seconds = startedAt.current ? Math.round((Date.now() - startedAt.current) / 1000) : 0;
    setLastDuration(seconds);
    startedAt.current = null;
    callRef.current = null;
    setPhase("ended");
  }, []);

  async function ensureClient(): Promise<TelnyxClient | null> {
    if (clientRef.current) return clientRef.current;
    const response = await fetch("/api/calls/token", { method: "POST" });
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; token?: string; error?: string };
    if (!response.ok || !payload.token) {
      setNotice(payload.error ?? "Browser calling is not available right now. Use the number on your phone.");
      return null;
    }
    const sdk = (await import("@telnyx/webrtc")) as unknown as { TelnyxRTC: new (options: { login_token: string }) => TelnyxClient };
    const client = new sdk.TelnyxRTC({ login_token: payload.token });
    if (audioRef.current) client.remoteElement = audioRef.current;
    client.on("telnyx.notification", (payload) => {
      const event = payload as { type?: string; call?: TelnyxCall };
      if (event.type !== "callUpdate" || !event.call) return;
      const state = event.call.state;
      if (state === "active") {
        if (!startedAt.current) startedAt.current = Date.now();
        setPhase("active");
      } else if (RINGING_STATES.has(state)) {
        setPhase("ringing");
      } else if (ENDED_STATES.has(state)) {
        endCall();
      }
    });
    client.on("telnyx.error", (payload) => {
      const error = payload as { message?: string };
      setNotice(error.message ? `Calling error: ${error.message}` : "Calling error.");
      endCall();
    });
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("timeout")), 10_000);
      client.on("telnyx.ready", () => {
        window.clearTimeout(timer);
        resolve();
      });
      client.on("telnyx.socket.close", () => {
        window.clearTimeout(timer);
        reject(new Error("closed"));
      });
      void client.connect();
    }).catch(() => {
      setNotice("Could not connect to the phone service. Use the number on your phone.");
      clientRef.current = null;
    });
    clientRef.current = client;
    return client;
  }

  async function dial() {
    if (!lead || !currentPhone) return;
    setNotice(null);
    setStats((current) => ({ ...current, dialed: current.dialed + 1 }));
    if (!callingEnabled) {
      startedAt.current = Date.now();
      setPhase("active");
      window.location.href = `tel:${currentPhone}`;
      return;
    }
    setPhase("connecting");
    const client = await ensureClient();
    if (!client) {
      setPhase("idle");
      return;
    }
    try {
      const call = client.newCall({ destinationNumber: currentPhone, audio: true, video: false });
      callRef.current = call;
      setCallId(call.telnyxIDs?.telnyxCallControlId ?? call.telnyxIDs?.telnyxSessionId ?? null);
      setPhase("ringing");
    } catch {
      setNotice("The call could not be placed.");
      setPhase("idle");
    }
  }

  function hangUp() {
    if (callRef.current) void callRef.current.hangup();
    else endCall();
  }

  function advance(summary: string, status: LeadStatus | undefined) {
    if (lead) {
      setDone((current) => [...current, lead.id]);
      setStats((current) => ({
        ...current,
        reached: current.reached + (status && ["working", "callback", "interested", "booked", "not_interested", "do_not_call"].includes(status) && lastDuration ? 1 : 0),
        booked: current.booked + (status === "booked" ? 1 : 0),
        interested: current.interested + (status === "interested" ? 1 : 0),
      }));
    }
    setNotice(summary);
    setPhase("idle");
    setElapsed(0);
    setLastDuration(null);
    setCallId(null);
    setPhone(null);
    if (!autoNext) setIndex((current) => current);
  }

  function skip() {
    if (!lead) return;
    setDone((current) => [...current, lead.id]);
    setPhase("idle");
    setNotice("Skipped for now. It stays in the queue for next time.");
  }

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_0.8fr]">
      <audio ref={audioRef} autoPlay className="hidden" />
      <section className="rounded-3xl border border-line bg-card p-6">
        {lead ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                  {remaining.length} in the queue · {lead.state ? `${localTimeLabel(lead.state)} where they are` : "Local time unknown"}
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                  <Link href={`/staff/leads/${lead.id}`} className="hover:text-emerald">
                    {lead.legalName}
                  </Link>
                </h2>
                <p className="text-sm text-muted">
                  {lead.ownerName ?? "Owner unknown"}
                  {lead.city || lead.state ? ` · ${[lead.city, lead.state].filter(Boolean).join(", ")}` : ""}
                  {lead.industry ? ` · ${lead.industry}` : ""}
                </p>
              </div>
              <StatusPill status={lead.status} />
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Weekly debt service</dt>
                <dd className="mt-1 font-semibold text-ink">{lead.weeklyDebtService !== null ? formatUsd(lead.weeklyDebtService) : "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Balance on file</dt>
                <dd className="mt-1 font-semibold text-ink">{lead.estBalanceTotal !== null ? formatUsd(lead.estBalanceTotal) : "Unknown"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Positions</dt>
                <dd className="mt-1 font-semibold text-ink">{lead.activePositions ?? "Unknown"}</dd>
              </div>
            </dl>
            {lead.distressSignals ? <p className="mt-3 text-sm text-ink">{lead.distressSignals}</p> : null}
            {lead.notes ? <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{lead.notes}</p> : null}

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {callable.length > 1 ? (
                <select value={currentPhone ?? ""} onChange={(event) => setPhone(event.target.value)} className="rounded-md border border-line bg-card px-3 py-2 text-sm text-ink" aria-label="Number to call" disabled={phase !== "idle"}>
                  {callable.map((entry) => (
                    <option key={entry.number} value={entry.number}>
                      {formatPhone(entry.number)} · {entry.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-lg font-semibold text-ink">{currentPhone ? formatPhone(currentPhone) : "No callable number"}</span>
              )}
              {phase === "idle" ? (
                <button type="button" onClick={() => void dial()} disabled={!currentPhone} className="rounded-md bg-emerald px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-bright disabled:opacity-50">
                  {callingEnabled ? "Call" : "Call on my phone"}
                </button>
              ) : null}
              {phase === "connecting" ? <span className="text-sm text-muted">Connecting</span> : null}
              {phase === "ringing" ? <span className="text-sm text-muted">Ringing</span> : null}
              {phase === "active" ? <span className="text-sm font-semibold text-emerald">{callingEnabled ? "On the call" : "On your phone"} · {elapsedLabel(elapsed)}</span> : null}
              {phase === "ringing" || phase === "active" || phase === "connecting" ? (
                <button type="button" onClick={hangUp} className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100">
                  {callingEnabled ? "Hang up" : "Call ended"}
                </button>
              ) : null}
              {phase === "idle" ? (
                <button type="button" onClick={skip} className="rounded-md border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-cream">
                  Skip
                </button>
              ) : null}
            </div>
            {notice ? <p className="mt-3 text-sm text-muted">{notice}</p> : null}

            {phase === "ended" || phase === "active" ? (
              <div className="mt-6 border-t border-line pt-5">
                <h3 className="text-sm font-semibold tracking-[0.14em] text-muted uppercase">How did it go</h3>
                <div className="mt-3">
                  <LogCallForm key={lead.id} lead={lead} compact defaultPhone={currentPhone} durationSeconds={lastDuration ?? elapsed} callId={callId} onLogged={advance} />
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="py-10 text-center">
            <p className="text-lg font-semibold text-ink">{queue.length === 0 ? "Nothing to dial right now." : "Queue done."}</p>
            <p className="mt-2 text-sm text-muted">
              {queue.length === 0 ? "Leads come back when their callback time arrives or their local clock reaches 8am." : "Every lead in this round has been worked or skipped."}
            </p>
            <Link href="/staff/leads" className="mt-4 inline-flex rounded-md border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-cream">
              Back to the list
            </Link>
          </div>
        )}
      </section>

      <aside className="flex min-w-0 flex-col gap-5">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-lg font-semibold tracking-tight text-ink">This session</h2>
          <p className="text-sm text-muted">{repName}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Dialed</dt>
              <dd className="mt-1 text-2xl font-semibold text-ink">{stats.dialed}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Conversations</dt>
              <dd className="mt-1 text-2xl font-semibold text-ink">{stats.reached}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Interested</dt>
              <dd className="mt-1 text-2xl font-semibold text-ink">{stats.interested}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Booked</dt>
              <dd className="mt-1 text-2xl font-semibold text-ink">{stats.booked}</dd>
            </div>
          </dl>
          <label className="mt-4 flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={autoNext} onChange={(event) => setAutoNext(event.target.checked)} className="h-4 w-4 rounded border-line" />
            Move to the next lead after I save the call
          </label>
          {!callingEnabled ? (
            <p className="mt-4 rounded-md border border-line bg-cream px-3 py-2 text-xs text-muted">
              Browser calling is off. Tapping Call opens the number on your phone; come back here to log what happened.
            </p>
          ) : null}
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Coming up</h2>
          {remaining.slice(1, 9).length === 0 ? (
            <p className="mt-2 text-sm text-muted">This is the last one.</p>
          ) : (
            <ol className="mt-3 divide-y divide-line/70 text-sm">
              {remaining.slice(1, 9).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate text-ink">{item.legalName}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {item.state ?? ""} {item.state ? localTimeLabel(item.state) : ""}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </aside>
    </div>
  );
}
