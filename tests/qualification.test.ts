import { describe, expect, it } from "vitest";
import { DEFAULT_MINIMUM_ENROLLED_DEBT, DEFAULT_RESTRICTED_STATE_CODES } from "@/config/program";
import { evaluateQualification } from "@/lib/qualification/evaluate";
import {
  buildMerchantIdentity,
  identitiesMatch,
} from "@/lib/qualification/identity";
import {
  canAdminOverride,
  effectiveQualified,
  validateOverrideReason,
} from "@/lib/qualification/override";

const rules = {
  restrictedStateCodes: DEFAULT_RESTRICTED_STATE_CODES,
  minimumEnrolledDebt: DEFAULT_MINIMUM_ENROLLED_DEBT,
};

const floridaAddress = { state: "FL" };

function baseInput(overrides?: {
  businessState?: string;
  ownerState?: string;
  entityFormation?: string;
  entityState?: string;
  bankState?: string;
  debtTotal?: number;
}) {
  return {
    businessAddress: { state: overrides?.businessState ?? "FL" },
    ownerAddress: { state: overrides?.ownerState ?? "FL" },
    entities: [
      {
        legalName: "Primary LLC",
        stateOfFormation: overrides?.entityFormation ?? "FL",
        address: { state: overrides?.entityState ?? "FL" },
      },
    ],
    bankStatementAddresses: [{ state: overrides?.bankState ?? "FL" }],
    debts: [{ currentBalance: overrides?.debtTotal ?? 50000 }],
  };
}

describe("restricted state auto-reject", () => {
  it("qualifies a Florida file at the debt minimum", () => {
    const decision = evaluateQualification(baseInput(), rules);
    expect(decision.qualified).toBe(true);
    expect(decision.declineReasons).toEqual([]);
  });

  it("declines when any entity formation state is WA", () => {
    const decision = evaluateQualification(
      baseInput({ entityFormation: "WA" }),
      rules,
    );
    expect(decision.qualified).toBe(false);
    expect(decision.declineReasons).toContain("restricted_state");
    expect(decision.restrictedStatesHit).toEqual(["WA"]);
  });

  it("declines when the owner address is NJ", () => {
    const decision = evaluateQualification(baseInput({ ownerState: "nj" }), rules);
    expect(decision.qualified).toBe(false);
    expect(decision.restrictedStatesHit).toEqual(["NJ"]);
  });

  it("declines when a bank statement address is PA", () => {
    const decision = evaluateQualification(baseInput({ bankState: "PA" }), rules);
    expect(decision.qualified).toBe(false);
    expect(decision.restrictedStatesHit).toEqual(["PA"]);
  });

  it("declines when a related entity address is restricted even if the primary business is in Florida", () => {
    const decision = evaluateQualification(
      {
        ...baseInput(),
        entities: [
          {
            legalName: "Primary LLC",
            stateOfFormation: "FL",
            address: floridaAddress,
          },
          {
            legalName: "Sister LLC",
            stateOfFormation: "DE",
            address: { state: "WA" },
          },
        ],
      },
      rules,
    );
    expect(decision.qualified).toBe(false);
    expect(decision.restrictedStatesHit).toEqual(["WA"]);
  });
});

describe("minimum enrolled debt", () => {
  it("declines $49,999", () => {
    const decision = evaluateQualification(baseInput({ debtTotal: 49999 }), rules);
    expect(decision.qualified).toBe(false);
    expect(decision.declineReasons).toContain("minimum_debt");
    expect(decision.enrolledDebtTotal).toBe(49999);
  });

  it("qualifies $50,000", () => {
    const decision = evaluateQualification(baseInput({ debtTotal: 50000 }), rules);
    expect(decision.qualified).toBe(true);
    expect(decision.enrolledDebtTotal).toBe(50000);
  });

  it("sums multiple debts against the configurable threshold", () => {
    const decision = evaluateQualification(
      {
        ...baseInput(),
        debts: [{ currentBalance: 30000 }, { currentBalance: 20000 }],
      },
      rules,
    );
    expect(decision.qualified).toBe(true);
    expect(decision.enrolledDebtTotal).toBe(50000);
  });

  it("uses the threshold passed in rather than a hard-coded cutoff", () => {
    const decision = evaluateQualification(baseInput({ debtTotal: 50000 }), {
      ...rules,
      minimumEnrolledDebt: 60000,
    });
    expect(decision.qualified).toBe(false);
    expect(decision.declineReasons).toContain("minimum_debt");
  });
});

describe("strict decline lock and admin override", () => {
  it("matches a resubmission by EIN, owner, or email", () => {
    const original = buildMerchantIdentity({
      ein: "12-3456789",
      businessEmail: "Books@Example.com",
      ownerEmail: "Owner@Example.com",
      ownerFirstName: "Ada",
      ownerLastName: "Merchant",
      ownerPhone: "(305) 555-0100",
    });
    const sameEin = buildMerchantIdentity({
      ein: "123456789",
      businessEmail: "other@example.com",
      ownerEmail: "other-owner@example.com",
      ownerFirstName: "Other",
      ownerLastName: "Person",
      ownerPhone: "3055550199",
    });
    expect(identitiesMatch(original, sameEin)).toBe(true);
  });

  it("allows only admin to override and requires a written reason", () => {
    expect(canAdminOverride("staff")).toBe(false);
    expect(canAdminOverride("admin")).toBe(true);
    expect(validateOverrideReason("too short").ok).toBe(false);
    expect(
      validateOverrideReason("Owner documented a data-entry error on the bank address.").ok,
    ).toBe(true);
  });

  it("keeps a decline in force until an admin override exists", () => {
    expect(
      effectiveQualified({ originallyQualified: false, hasAdminOverride: false }),
    ).toBe(false);
    expect(
      effectiveQualified({ originallyQualified: false, hasAdminOverride: true }),
    ).toBe(true);
  });
});
