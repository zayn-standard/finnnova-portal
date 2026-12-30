/** Merchant file stages as a partner sees them, in pipeline order. */
export const FILE_STAGES = [
  { key: "started", label: "Submitted", tone: "slate" },
  { key: "qualified", label: "Qualified", tone: "sky" },
  { key: "enrolling", label: "Enrolling", tone: "amber" },
  { key: "active", label: "Active", tone: "emerald" },
  { key: "hold", label: "On hold", tone: "rose" },
  { key: "cancelled", label: "Cancelled", tone: "rose" },
] as const;

export type FileStageKey = (typeof FILE_STAGES)[number]["key"];

export function stageLabel(stage: string): string {
  const match = FILE_STAGES.find((item) => item.key === stage);
  if (match) return match.label;
  return stage.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function stageTone(stage: string): string {
  const tone = FILE_STAGES.find((item) => item.key === stage)?.tone ?? "slate";
  return {
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
    sky: "bg-sky-50 text-sky-800 ring-sky-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    rose: "bg-rose-50 text-rose-800 ring-rose-200",
  }[tone];
}

export function stageRank(stage: string): number {
  const index = FILE_STAGES.findIndex((item) => item.key === stage);
  return index === -1 ? FILE_STAGES.length : index;
}
