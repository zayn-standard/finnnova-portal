import {
  ISO_AGREEMENT_MASTER_V1,
  ISO_AGREEMENT_TITLE,
  ISO_AGREEMENT_VERSION,
} from "@/lib/iso/agreement-master";
import { sha256Hex } from "@/lib/iso/crypto";

export type AgreementFill = {
  effectiveDate: string;
  mailingAddress: string;
  isoLegalName: string;
  isoEntityType: string;
  isoAddress: string;
  isoSignerName: string;
  isoTitle: string;
  isoCompany: string;
  isoEmail: string;
  isoPhone: string;
  isoState: string;
  isoTier: string;
  isoRate: string;
  w9Status: string;
};

export function mailingAddressFromEnv(): string {
  return process.env.NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS?.trim() || "FinNova LLC, Florida";
}

export function renderIsoAgreement(fill: AgreementFill, body = ISO_AGREEMENT_MASTER_V1): string {
  return body
    .replaceAll("{{EFFECTIVE_DATE}}", fill.effectiveDate)
    .replaceAll("{{MAILING_ADDRESS}}", fill.mailingAddress)
    .replaceAll("{{ISO_LEGAL_NAME}}", fill.isoLegalName)
    .replaceAll("{{ISO_ENTITY_TYPE}}", fill.isoEntityType)
    .replaceAll("{{ISO_ADDRESS}}", fill.isoAddress)
    .replaceAll("{{ISO_SIGNER_NAME}}", fill.isoSignerName)
    .replaceAll("{{ISO_TITLE}}", fill.isoTitle)
    .replaceAll("{{ISO_COMPANY}}", fill.isoCompany)
    .replaceAll("{{ISO_EMAIL}}", fill.isoEmail)
    .replaceAll("{{ISO_PHONE}}", fill.isoPhone)
    .replaceAll("{{ISO_STATE}}", fill.isoState)
    .replaceAll("{{ISO_TIER}}", fill.isoTier)
    .replaceAll("{{ISO_RATE}}", fill.isoRate)
    .replaceAll("{{W9_STATUS}}", fill.w9Status);
}

export function agreementFingerprint(rendered: string): string {
  return sha256Hex(rendered);
}

export { ISO_AGREEMENT_TITLE, ISO_AGREEMENT_VERSION };
