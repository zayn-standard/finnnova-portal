import { normalizeStateCode } from "@/config/us-states";

export type AddressLike = {
  state: string;
};

export type EntityLike = {
  legalName?: string;
  stateOfFormation: string;
  address: AddressLike;
};

export type DebtLike = {
  currentBalance: number;
};

export type QualificationInput = {
  businessAddress: AddressLike;
  ownerAddress: AddressLike;
  entities: EntityLike[];
  bankStatementAddresses: AddressLike[];
  debts: DebtLike[];
};

export type RestrictedHit = {
  source:
    | "business_address"
    | "entity_formation"
    | "entity_address"
    | "owner_address"
    | "bank_statement_address";
  state: string;
  index?: number;
};

export type QualificationRules = {
  restrictedStateCodes: readonly string[];
  minimumEnrolledDebt: number;
};

export type DeclineReason =
  | "restricted_state"
  | "minimum_debt"
  | "prior_decline"
  | "ineligible_debt"
  | "other_program";

export type QualificationDecision = {
  qualified: boolean;
  declineReason: DeclineReason | null;
  declineReasons: DeclineReason[];
  restrictedStatesHit: string[];
  hits: RestrictedHit[];
  enrolledDebtTotal: number;
  minimumEnrolledDebt: number;
};

export const DECLINE_REASON_RESTRICTED_STATE = "restricted_state" as const;
export const DECLINE_REASON_MINIMUM_DEBT = "minimum_debt" as const;
export const DECLINE_REASON_PRIOR_DECLINE = "prior_decline" as const;

export function sumEnrolledDebt(debts: readonly DebtLike[]): number {
  const total = debts.reduce(
    (sum, debt) => sum + Number(debt.currentBalance || 0),
    0,
  );
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export function collectRestrictedStateHits(
  input: QualificationInput,
  restrictedStateCodes: readonly string[],
): RestrictedHit[] {
  const restricted = new Set(
    restrictedStateCodes.map((code) => normalizeStateCode(code)),
  );
  const hits: RestrictedHit[] = [];

  const consider = (
    state: string,
    source: RestrictedHit["source"],
    index?: number,
  ) => {
    const normalized = normalizeStateCode(state);
    if (restricted.has(normalized)) {
      hits.push({ source, state: normalized, index });
    }
  };

  consider(input.businessAddress.state, "business_address");
  consider(input.ownerAddress.state, "owner_address");

  input.entities.forEach((entity, index) => {
    consider(entity.stateOfFormation, "entity_formation", index);
    consider(entity.address.state, "entity_address", index);
  });

  input.bankStatementAddresses.forEach((address, index) => {
    consider(address.state, "bank_statement_address", index);
  });

  return hits;
}

export function evaluateQualification(
  input: QualificationInput,
  rules: QualificationRules,
): QualificationDecision {
  const hits = collectRestrictedStateHits(input, rules.restrictedStateCodes);
  const restrictedStatesHit = [...new Set(hits.map((hit) => hit.state))].sort();
  const enrolledDebtTotal = sumEnrolledDebt(input.debts);
  const declineReasons: DeclineReason[] = [];

  if (hits.length > 0) {
    declineReasons.push(DECLINE_REASON_RESTRICTED_STATE);
  }
  if (enrolledDebtTotal < rules.minimumEnrolledDebt) {
    declineReasons.push(DECLINE_REASON_MINIMUM_DEBT);
  }

  return {
    qualified: declineReasons.length === 0,
    declineReason: declineReasons[0] ?? null,
    declineReasons,
    restrictedStatesHit,
    hits,
    enrolledDebtTotal,
    minimumEnrolledDebt: rules.minimumEnrolledDebt,
  };
}

export function priorDeclineDecision(
  minimumEnrolledDebt: number,
): QualificationDecision {
  return {
    qualified: false,
    declineReason: DECLINE_REASON_PRIOR_DECLINE,
    declineReasons: [DECLINE_REASON_PRIOR_DECLINE],
    restrictedStatesHit: [],
    hits: [],
    enrolledDebtTotal: 0,
    minimumEnrolledDebt,
  };
}
