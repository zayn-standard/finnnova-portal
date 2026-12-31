/**
 * What a complete partner file has. Nothing here blocks a submission: the
 * deal comes in, the list shows what is still missing, and the manager
 * collects the rest on the call.
 */

export type ChecklistKey = "application" | "bank_statements" | "funding_contracts" | "debt_schedule";

export type ChecklistItem = {
  key: ChecklistKey;
  label: string;
  /** What to send, in the partner's words. */
  hint: string;
  received: boolean;
};

export const CHECKLIST_ITEMS: ReadonlyArray<Omit<ChecklistItem, "received">> = [
  {
    key: "application",
    label: "Application",
    hint: "The client's application. It is in once the client finishes the form from your link, or you send the deal with their details.",
  },
  {
    key: "bank_statements",
    label: "Bank statements",
    hint: "The last four months of business bank statements.",
  },
  {
    key: "funding_contracts",
    label: "Funding contracts",
    hint: "Every working capital agreement the client is paying on.",
  },
  {
    key: "debt_schedule",
    label: "Debt schedule",
    hint: "Each funder with the original amount, payoff amount, payment amount and how often, secured or unsecured, and any zero-balance letters.",
  },
];

export type ChecklistInput = {
  /** merchants.status: started means the client has not finished the application yet. */
  merchantStatus: string | null;
  /** documents.document_type for every file on this deal. */
  documentTypes: string[];
};

export function dealChecklist(input: ChecklistInput): ChecklistItem[] {
  const types = new Set(input.documentTypes);
  return CHECKLIST_ITEMS.map((item) => ({
    ...item,
    received:
      item.key === "application"
        ? Boolean(input.merchantStatus) && input.merchantStatus !== "started"
        : types.has(item.key),
  }));
}

export function checklistSummary(items: ChecklistItem[]): { received: number; total: number; complete: boolean; missing: string[] } {
  const received = items.filter((item) => item.received).length;
  return {
    received,
    total: items.length,
    complete: received === items.length,
    missing: items.filter((item) => !item.received).map((item) => item.label),
  };
}
