export type EsignEnvelopeStatus = "draft" | "sent" | "completed" | "declined" | "voided" | "expired";
export type EsignSignerStatus = "pending" | "sent" | "viewed" | "signed" | "declined";
export type EsignSignerRole = "signer" | "cc";
export type EsignFieldKind = "signature" | "initials" | "date" | "name" | "text" | "checkbox";

export type EsignSignerInput = {
  name: string;
  email: string;
  role: EsignSignerRole;
  signingOrder: number;
};

export type EsignFieldInput = {
  /** 1-based index into the signers array the field belongs to (cc recipients get no fields). */
  signerIndex: number;
  kind: EsignFieldKind;
  page: number;
  /** Fractions of the page measured from the top-left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  required?: boolean;
};

export type EsignEnvelopeRow = {
  id: string;
  title: string;
  document_type: string;
  merchant_id: string | null;
  iso_id: string | null;
  created_by: string | null;
  status: EsignEnvelopeStatus;
  message: string | null;
  source_path: string;
  source_sha256: string;
  source_page_count: number;
  signed_path: string | null;
  signed_sha256: string | null;
  expires_at: string | null;
  sent_at: string | null;
  completed_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type EsignSignerRow = {
  id: string;
  envelope_id: string;
  name: string;
  email: string;
  role: EsignSignerRole;
  signing_order: number;
  token_hash: string | null;
  token_expires_at: string | null;
  status: EsignSignerStatus;
  sent_at: string | null;
  viewed_at: string | null;
  signed_at: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  consent_electronic: boolean;
  signature_kind: "typed" | "drawn" | null;
  signature_name: string | null;
  signature_image_path: string | null;
  ip_address: string | null;
  user_agent: string | null;
  reminder_count: number;
  last_reminded_at: string | null;
  created_at: string;
};

export type EsignFieldRow = {
  id: string;
  envelope_id: string;
  signer_id: string | null;
  kind: EsignFieldKind;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string | null;
  required: boolean;
  value: string | null;
};

export type EsignEventRow = {
  id: number;
  envelope_id: string;
  signer_id: string | null;
  event: string;
  actor_id: string | null;
  actor_role: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  occurred_at: string;
};
