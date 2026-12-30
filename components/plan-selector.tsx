"use client";

import { useState } from "react";
import { CostSheetDisplay } from "@/components/cost-sheet-display";
import type { CitadelTier, CostSheet } from "@/lib/cost-sheet/calculate";

function publicAddOnLabel(label: string): string {
  const stripped = label.replace(/\bCitadel\b/gi, "").replace(/^[—–\-\s]+/, "").trim();
  return stripped || "Optional add-on";
}

export function PlanSelector({
  initialSheet,
  tiers,
}: {
  initialSheet: CostSheet;
  tiers: CitadelTier[];
}) {
  const [sheet, setSheet] = useState(initialSheet);
  const [selected, setSelected] = useState(initialSheet.citadelSelected);
  const [tierCode, setTierCode] = useState(initialSheet.citadelTierCode || "standard");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(nextSelected: boolean, nextTier: string) {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citadelSelected: nextSelected,
          citadelTierCode: nextSelected ? nextTier : null,
        }),
      });
      const data = (await response.json()) as {
        ok: boolean;
        sheet?: CostSheet;
        error?: string;
      };
      if (!response.ok || !data.ok || !data.sheet) {
        setError(data.error || "Unable to update the cost sheet.");
      } else {
        setSheet(data.sheet);
      }
    } catch {
      setError("Unable to update the cost sheet.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <CostSheetDisplay sheet={sheet} publicCopy />
      <section className="rounded-2xl border border-line bg-card p-6">
        <h2 className="font-semibold text-xl text-navy">Optional add-on</h2>
        <p className="mt-2 text-sm text-muted">
          Add-on fees are paid to the add-on provider. Select a plan only if the
          merchant wants the optional add-on quoted on this sheet.
        </p>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={selected}
            onChange={(event) => {
              const next = event.target.checked;
              setSelected(next);
              void save(next, tierCode);
            }}
          />
          Include the optional add-on
        </label>
        {selected ? (
          <label className="mt-4 block text-sm">
            <span className="mb-1 block text-muted">Add-on tier</span>
            <select
              className="w-full rounded-2xl border border-line bg-white px-3 py-2"
              value={tierCode}
              onChange={(event) => {
                const next = event.target.value;
                setTierCode(next);
                void save(true, next);
              }}
            >
              {tiers.map((tier) => (
                <option key={tier.code} value={tier.code}>
                  {publicAddOnLabel(tier.label)} — ${tier.enrollmentFee} enrollment + ${tier.monthlyFee}/mo
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {pending ? <p className="mt-3 text-sm text-muted">Updating sheet…</p> : null}
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      </section>
    </div>
  );
}
