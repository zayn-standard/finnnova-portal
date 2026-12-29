import { DEFAULT_ISO_TIERS } from "@/config/program";

export type IsoTierDefinition = {
  code: string;
  commissionRate: number;
  foundingSlotLimit: number | null;
  levelUpThreshold: number | null;
  isActive: boolean;
};

export type IsoTierAssignment = {
  tierCode: string;
  commissionRate: number;
};

export function assignIsoTier(
  existingIsoCount: number,
  tiers: readonly IsoTierDefinition[] = [
    {
      code: DEFAULT_ISO_TIERS.founding.code,
      commissionRate: DEFAULT_ISO_TIERS.founding.commissionRate,
      foundingSlotLimit: DEFAULT_ISO_TIERS.founding.foundingSlotLimit,
      levelUpThreshold: null,
      isActive: true,
    },
    {
      code: DEFAULT_ISO_TIERS.standard.code,
      commissionRate: DEFAULT_ISO_TIERS.standard.commissionRate,
      foundingSlotLimit: null,
      levelUpThreshold: null,
      isActive: true,
    },
    {
      code: DEFAULT_ISO_TIERS.levelUp.code,
      commissionRate: DEFAULT_ISO_TIERS.levelUp.commissionRate,
      foundingSlotLimit: null,
      levelUpThreshold: DEFAULT_ISO_TIERS.levelUp.levelUpThreshold,
      isActive: true,
    },
  ],
): IsoTierAssignment {
  const founding = tiers.find((tier) => tier.code === "founding" && tier.isActive);
  const standard = tiers.find((tier) => tier.code === "standard" && tier.isActive);

  if (
    founding &&
    founding.foundingSlotLimit != null &&
    existingIsoCount < founding.foundingSlotLimit
  ) {
    return {
      tierCode: founding.code,
      commissionRate: founding.commissionRate,
    };
  }

  if (!standard) {
    throw new Error("Standard ISO tier is not configured");
  }

  return {
    tierCode: standard.code,
    commissionRate: standard.commissionRate,
  };
}

export function isReferralLinkActive(iso: {
  agreementOnFile: boolean;
  w9OnFile: boolean;
  achOnFile: boolean;
}): boolean {
  return iso.agreementOnFile && iso.w9OnFile && iso.achOnFile;
}

export function generateReferralCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}
