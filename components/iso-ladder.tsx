import { ISO_PUBLIC_TIERS } from "@/lib/marketing/iso-public";

export function IsoLadder() {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {ISO_PUBLIC_TIERS.map((tier, index) => (
        <li key={tier.rate} className="grid gap-2 py-5 md:grid-cols-[7rem_11rem_1fr] md:items-baseline md:gap-6">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            Step {index + 1}
          </p>
          <p className="text-3xl font-semibold tracking-tight text-ink">{tier.rate}</p>
          <div>
            <p className="font-semibold text-ink">{tier.name}</p>
            <p className="mt-1 text-sm leading-6 text-muted">{tier.unlock}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
