import type { QualificationFormInput } from "@/lib/validation/qualification";
import type { CostSheet } from "@/lib/cost-sheet/calculate";
import type { QualificationDecision } from "@/lib/qualification/evaluate";
import type { MerchantIdentityKey } from "@/lib/qualification/identity";

export type IsoRecord = {
  id: string;
  legalName: string;
  email: string;
  referralCode: string;
  tierCode: string;
  commissionRate: number;
  agreementOnFile: boolean;
  w9OnFile: boolean;
  achOnFile: boolean;
  status?: string;
};

export type QualificationOverride = {
  id: string;
  merchantId: string;
  qualificationResultId: string;
  adminActor: string;
  adminProfileId: string | null;
  reason: string;
  createdAt: string;
};

export type QualificationSession = {
  id: string;
  merchantId: string;
  isoId: string | null;
  referralCodeUsed: string | null;
  qualified: boolean;
  originallyQualified: boolean;
  form: QualificationFormInput;
  decision: QualificationDecision;
  identity: MerchantIdentityKey;
  override: QualificationOverride | null;
  costSheet: CostSheet | null;
  createdAt: string;
  reusedExisting?: boolean;
};

export type RestrictedStateRecord = {
  stateCode: string;
  reason: string;
  isActive: boolean;
};
