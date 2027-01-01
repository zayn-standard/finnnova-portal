"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { IsoMessage, IsoThread } from "@/lib/data/iso-messages";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

const STAMP = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

export function messageStamp(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : `${STAMP.format(date)} UTC`;
}

/**
 * A conversation, oldest at the top. `viewer` decides which side sits on
 * the right. `labelFor` can add a per-deal label above a message (staff view).
 */
export function IsoMessageThread({
  messages,
  viewer,
  labelFor,
  emptyText = "No messages yet. Write the first one below.",
}: {
  messages: IsoMessage[];
  viewer: "iso" | "staff";
  labelFor?: (message: IsoMessage) => string | null;
  emptyText?: string;
}) {
  if (messages.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{emptyText}</p>;
  }
  return (
    <ol className="space-y-3" aria-live="polite">
      {messages.map((message) => {
        const mine = message.senderRole === viewer;
        const who = message.senderRole === "staff" ? "FinNova" : viewer === "iso" ? "You" : "Partner";
        const label = labelFor?.(message) ?? null;
        return (
          <li key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${mine ? "bg-emerald text-white" : "bg-cream text-ink"}`}>
              <p className={`text-[11px] font-semibold tracking-[0.14em] uppercase ${mine ? "text-white/70" : "text-muted"}`}>
                {mine ? "You" : who}
                {label ? ` · ${label}` : ""}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words leading-6">{message.body}</p>
              <p className={`mt-1 text-[11px] ${mine ? "text-white/60" : "text-muted"}`}>{messageStamp(message.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The compose box. Posts `{ ...extra, body }` to `endpoint` through
 * usePortalAction, then refreshes the page so the new message shows.
 */
export function IsoMessageComposer({
  endpoint,
  extra,
  placeholder = "Write a message",
  buttonLabel = "Send",
}: {
  endpoint: string;
  extra: Record<string, string | null>;
  placeholder?: string;
  buttonLabel?: string;
}) {
  const action = usePortalAction();
  const [body, setBody] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = body.trim();
    if (!text) {
      action.setMessage("Write a message first.");
      return;
    }
    const result = await action.run(() => postJson(endpoint, { ...extra, body: text }), {
      success: "Sent.",
      failure: "The message could not be sent.",
    });
    if (result?.ok) setBody("");
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-2">
      <label className="sr-only" htmlFor={`compose-${endpoint}`}>
        Message
      </label>
      <textarea
        id={`compose-${endpoint}`}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        maxLength={4000}
        rows={3}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none focus:border-emerald"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActionMessage state={action.state} message={action.message} />
        <ActionButton type="submit" state={action.state} pendingLabel="Sending" doneLabel="Sent" className="ml-auto">
          {buttonLabel}
        </ActionButton>
      </div>
    </form>
  );
}

/** The partner's messages page: threads on the left, the open one on the right. */
export function IsoMessagesPanel({
  threads,
  selectedKey,
  messages,
}: {
  threads: IsoThread[];
  selectedKey: string;
  messages: IsoMessage[];
}) {
  const selected = threads.find((thread) => thread.key === selectedKey) ?? threads[0];
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <nav aria-label="Conversations" className="min-w-0 rounded-3xl border border-line bg-card p-3">
        <ul className="space-y-1">
          {threads.map((thread) => {
            const active = thread.key === selected?.key;
            return (
              <li key={thread.key}>
                <Link
                  href={`/iso/messages?thread=${encodeURIComponent(thread.key)}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-start justify-between gap-3 rounded-2xl px-3 py-2.5 transition ${
                    active ? "bg-emerald text-white" : "hover:bg-cream"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{thread.label}</span>
                    <span className={`block truncate text-xs ${active ? "text-white/70" : "text-muted"}`}>
                      {thread.lastBody ?? "Start the conversation"}
                    </span>
                  </span>
                  {thread.unread > 0 ? (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? "bg-white text-emerald" : "bg-coin text-felt"}`}
                      aria-label={`${thread.unread} unread`}
                    >
                      {thread.unread}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-ink">{selected?.label ?? "General"}</h2>
          {selected?.merchantId ? (
            <Link href={`/iso/deals/${selected.merchantId}`} className="text-sm font-semibold text-emerald hover:underline">
              Open the deal
            </Link>
          ) : (
            <p className="text-sm text-muted">Anything about the program or your account.</p>
          )}
        </div>
        <div className="mt-5">
          <IsoMessageThread messages={messages} viewer="iso" />
        </div>
        <div className="mt-5 border-t border-line pt-5">
          <IsoMessageComposer endpoint="/api/iso/messages" extra={{ merchantId: selected?.merchantId ?? null }} />
        </div>
      </section>
    </div>
  );
}
