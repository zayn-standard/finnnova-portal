"use client";

import { useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui";

const QUESTIONS = [
  {
    id: "debits",
    label: "Daily or weekly business-advance debits are taking cash before payroll, rent, or vendors.",
  },
  {
    id: "stacked",
    label: "More than one advance is outstanding at the same time.",
  },
  {
    id: "renewal",
    label: "A newer advance was used to keep up with an earlier one.",
  },
  {
    id: "ucc",
    label: "A funder filed a UCC lien, sent a lawsuit, or mentioned a confession of judgment.",
  },
  {
    id: "cash",
    label: "The business is current on sales, but the account still feels empty after the debits.",
  },
] as const;

export function AdvanceSelfCheck() {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const score = useMemo(
    () => QUESTIONS.filter((question) => answers[question.id]).length,
    [answers],
  );

  return (
    <div className="rounded-[1.4rem] border border-line bg-card p-6 shadow-[var(--shadow)]">
      <p className="text-xs font-semibold tracking-[0.18em] text-emerald uppercase">
        Self-check
      </p>
      <h2 className="mt-2 text-2xl font-semibold text-ink">Is short-term working capital squeezing the business?</h2>
      <p className="mt-2 text-sm text-muted">
        This is an educational screen, not a qualification decision and not legal advice.
      </p>
      <ul className="mt-5 space-y-3">
        {QUESTIONS.map((question) => (
          <li key={question.id}>
            <label className="flex items-start gap-3 rounded-2xl border border-line px-4 py-3 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={Boolean(answers[question.id])}
                onChange={(event) =>
                  setAnswers((current) => ({
                    ...current,
                    [question.id]: event.target.checked,
                  }))
                }
              />
              <span>{question.label}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-5 rounded-2xl bg-cream p-4">
        <p className="font-medium text-ink">
          {score === 0
            ? "Check any statement that matches the business."
            : score < 3
              ? "Some of these pressures are present. A qualification review can show whether the file fits the program."
              : "Several business-advance pressure points are present. The next useful step is a review call, not another advance."}
        </p>
        <div className="mt-4">
          <ButtonLink href="/book">Book a 15-minute review call</ButtonLink>
        </div>
      </div>
    </div>
  );
}

export { AdvanceSelfCheck as McaSelfCheck };
