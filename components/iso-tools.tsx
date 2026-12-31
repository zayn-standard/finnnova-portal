"use client";

import { useMemo, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { emails, socialPosts, textMessages, type ToolsCopyInput } from "@/lib/iso/tools-copy";

type TabKey = "texts" | "emails" | "social";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "texts", label: "Text messages" },
  { key: "emails", label: "Emails" },
  { key: "social", label: "Social posts" },
];

/** "Ready to copy": texts, emails, and social posts with the partner's name and link filled in. */
export function IsoReadyToCopy({ partnerName, referralUrl, phone }: ToolsCopyInput) {
  const [tab, setTab] = useState<TabKey>("texts");
  const pieces = useMemo(() => {
    const input = { partnerName, referralUrl, phone };
    return { texts: textMessages(input), emails: emails(input), social: socialPosts(input) };
  }, [partnerName, referralUrl, phone]);

  return (
    <div className="mt-4">
      <div role="tablist" aria-label="Ready to copy" className="flex flex-wrap gap-2">
        {TABS.map((item) => {
          const active = item.key === tab;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`tools-tab-${item.key}`}
              aria-selected={active}
              aria-controls={`tools-panel-${item.key}`}
              onClick={() => setTab(item.key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                active ? "bg-emerald text-white" : "border border-line bg-card text-ink hover:bg-cream"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`tools-panel-${tab}`} aria-labelledby={`tools-tab-${tab}`} className="mt-4 grid gap-4">
        {tab === "emails"
          ? pieces.emails.map((piece) => (
              <article key={piece.id} className="rounded-2xl border border-line bg-cream/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{piece.label}</p>
                    <p className="mt-1 text-sm font-semibold text-ink">Subject: {piece.subject}</p>
                  </div>
                  <CopyButton text={`Subject: ${piece.subject}\n\n${piece.body}`} label="Copy email" />
                </div>
                <pre className="mt-3 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{piece.body}</pre>
              </article>
            ))
          : pieces[tab].map((piece) => (
              <article key={piece.id} className="rounded-2xl border border-line bg-cream/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{piece.label}</p>
                  <CopyButton text={piece.body} />
                </div>
                <pre className="mt-3 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{piece.body}</pre>
              </article>
            ))}
      </div>
    </div>
  );
}
