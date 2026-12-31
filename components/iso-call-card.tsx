import type { PartnerCallCard } from "@/lib/partners/follow-up";

/** The weekly partner call. Renders nothing until an admin sets it. */
export function IsoWeeklyCallCard({ card }: { card: PartnerCallCard | null }) {
  if (!card) return null;
  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-labelledby="weekly-call-title">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald uppercase">Weekly partner call</p>
      <h2 id="weekly-call-title" className="mt-2 text-xl font-semibold tracking-tight text-ink">
        {card.day}s at {card.time}
      </h2>
      {card.note ? <p className="mt-2 text-sm text-muted">{card.note}</p> : null}
      {card.link ? (
        <a
          href={card.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-bright"
        >
          Join the call
        </a>
      ) : null}
    </section>
  );
}
