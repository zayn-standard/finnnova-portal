/** Document types a partner may attach to a deal. Stored in documents.document_type. */
export const ISO_DEAL_DOCUMENT_TYPES = [
  { value: "bank_statements", label: "Bank statements" },
  { value: "funding_contracts", label: "Funding contracts" },
  { value: "debt_schedule", label: "Debt schedule" },
  { value: "other", label: "Other" },
] as const;

export type IsoDealDocumentType = (typeof ISO_DEAL_DOCUMENT_TYPES)[number]["value"];

export function isIsoDealDocumentType(value: string): value is IsoDealDocumentType {
  return ISO_DEAL_DOCUMENT_TYPES.some((item) => item.value === value);
}

export function dealDocumentTypeLabel(value: string): string {
  return ISO_DEAL_DOCUMENT_TYPES.find((item) => item.value === value)?.label ?? "Document";
}
