"use client";

import Link from "next/link";
import { useState } from "react";
import type { IsoMessage, PartnerConversation, StaffPartnerThread } from "@/lib/data/iso-messages";
import { IsoMessageComposer, IsoMessageThread, messageStamp } from "@/components/iso-messages";

/** The staff inbox: partners on the left, the open partner's conversation on the right. */
export function StaffPartnerMessages({
  partners,
  selectedIsoId,
  conversation,
}: {
  partners: StaffPartnerThread[];
  selectedIsoId: string | null;
  conversation: PartnerConversation | null;
}) {
  const selected = partners.find((partner) => partner.isoId === selectedIsoId) ?? null;
  const dealOptions = conversation
    ? Object.entries(conversation.merchantNames).sort((a, b) => a[1].localeCompare(b[1]))
    : [];
  const [replyTo, setReplyTo] = useState<string>("general");
  const labelFor = (message: IsoMessage) =>
    message.merchantId ? (conversation?.merchantNames[message.merchantId] ?? "A deal") : "General";

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <nav aria-label="Partners" className="min-w-0 rounded-3xl border border-line bg-card p-3">
        {partners.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted">No partners yet.</p>
        ) : (
          <ul className="space-y-1">
            {partners.map((partner) => {
              const active = partner.isoId === selected?.isoId;
              return (
                <li key={partner.isoId}>
                  <Link
                    href={`/staff/partner-messages?iso=${encodeURIComponent(partner.isoId)}`}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-start justify-between gap-3 rounded-2xl px-3 py-2.5 transition ${
                      active ? "bg-emerald text-white" : "hover:bg-cream"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{partner.legalName}</span>
                      <span className={`block truncate text-xs ${active ? "text-white/70" : "text-muted"}`}>
                        {partner.lastBody ?? "No messages yet"}
                      </span>
                      {partner.lastMessageAt ? (
                        <span className={`block text-[11px] ${active ? "text-white/60" : "text-muted"}`}>{messageStamp(partner.lastMessageAt)}</span>
                      ) : null}
                    </span>
                    {partner.unread > 0 ? (
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? "bg-white text-emerald" : "bg-coin text-felt"}`}
                        aria-label={`${partner.unread} unread`}
                      >
                        {partner.unread}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
        {!selected || !conversation ? (
          <p className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">Pick a partner to read their messages.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight text-ink">{selected.legalName}</h2>
              <p className="text-sm text-muted">Each message shows which deal it is about.</p>
            </div>
            <div className="mt-5">
              <IsoMessageThread
                messages={conversation.messages}
                viewer="staff"
                labelFor={labelFor}
                emptyText="No messages with this partner yet. Write the first one below."
              />
            </div>
            <div className="mt-5 space-y-3 border-t border-line pt-5">
              <label className="block text-sm">
                <span className="font-medium text-ink">Reply on</span>
                <select
                  value={replyTo}
                  onChange={(event) => setReplyTo(event.target.value)}
                  className="mt-1 block w-full max-w-sm rounded-full border border-line bg-white px-4 py-2 text-sm"
                >
                  <option value="general">General</option>
                  {dealOptions.map(([merchantId, name]) => (
                    <option key={merchantId} value={merchantId}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <IsoMessageComposer
                endpoint="/api/staff/partner-messages"
                extra={{ isoId: selected.isoId, merchantId: replyTo === "general" ? null : replyTo }}
                placeholder="Write a reply"
                buttonLabel="Send"
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
