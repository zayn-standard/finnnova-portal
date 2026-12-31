/** Merchant file stages as a partner sees them, in pipeline order. */
export const FILE_STAGES = [
  { key: "started", label: "Submitted", tone: "slate" },
  { key: "qualified", label: "Qualified", tone: "sky" },
  { key: "declined", label: "Not a fit", tone: "rose" },
  { key: "enrolling", label: "Enrolling", tone: "amber" },
  { key: "active", label: "Active", tone: "emerald" },
  { key: "hold", label: "On hold", tone: "rose" },
  { key: "cancelled", label: "Cancelled", tone: "rose" },
] as const;

export type FileStageKey = (typeof FILE_STAGES)[number]["key"];

/** Stages that are not steps on the pipeline strip: they sit beside it as status chips. */
export const OFF_PIPELINE_STAGES: readonly FileStageKey[] = ["declined", "hold", "cancelled"];

/** The four steps a deal walks through, in order. */
export const PIPELINE_STAGES: readonly FileStageKey[] = ["started", "qualified", "enrolling", "active"];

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

export type StageExplainer = {
  /** What is still missing before the deal moves, in plain words. */
  missing: string;
  /** Who holds the next step. "done" means nothing is owed by anyone. */
  nextOwner: "client" | "FinNova" | "you" | "done";
  /** The next step itself, or empty when the file is closed. */
  nextLabel: string;
};

const STAGE_EXPLAINERS: Record<FileStageKey, StageExplainer> = {
  started: {
    missing: "The client has not started their application yet.",
    nextOwner: "client",
    nextLabel: "Client opens their link and applies",
  },
  qualified: {
    missing: "FinNova is reviewing the file and preparing the plan.",
    nextOwner: "FinNova",
    nextLabel: "FinNova reviews and schedules the enrollment call",
  },
  enrolling: {
    missing: "Agreement and payment setup with the client.",
    nextOwner: "FinNova",
    nextLabel: "FinNova completes enrollment with the client",
  },
  active: {
    missing: "Nothing. Payments are running.",
    nextOwner: "done",
    nextLabel: "Commission posts as each payment clears",
  },
  hold: {
    missing: "A payment issue is being worked.",
    nextOwner: "FinNova",
    nextLabel: "FinNova is working with the client",
  },
  cancelled: {
    missing: "This file is closed.",
    nextOwner: "done",
    nextLabel: "",
  },
  declined: {
    missing: "This file did not qualify.",
    nextOwner: "done",
    nextLabel: "",
  },
};

/** What a partner should read next to a stage: what is missing and who moves next. */
export function stageExplainer(stage: string): StageExplainer {
  return STAGE_EXPLAINERS[stage as FileStageKey] ?? STAGE_EXPLAINERS.started;
}

/** How to name the owner of the next step in a sentence. */
export function nextOwnerLabel(owner: StageExplainer["nextOwner"]): string {
  return { client: "Client", FinNova: "FinNova", you: "You", done: "Nothing to do" }[owner];
}

const DECLINE_REASON_TEXT: Record<string, string> = {
  restricted_state: "FinNova cannot take files from Washington, New Jersey, or Pennsylvania.",
  minimum_debt: "The unsecured business debt was under the $50,000 minimum.",
  below_minimum: "The unsecured business debt was under the $50,000 minimum.",
  ineligible_debt: "The debt listed is secured or personal, which this program does not cover.",
  other_program: "The business is already enrolled in another relief program.",
  prior_decline: "This business was reviewed before and did not qualify.",
};

export const DEFAULT_DECLINE_REASON_TEXT = "This file did not meet the program's requirements.";

/** A polite one-line reason a partner can read for a declined file. */
export function declineReasonText(code: string | null | undefined): string {
  if (!code) return DEFAULT_DECLINE_REASON_TEXT;
  return DECLINE_REASON_TEXT[code.trim().toLowerCase()] ?? DEFAULT_DECLINE_REASON_TEXT;
}
