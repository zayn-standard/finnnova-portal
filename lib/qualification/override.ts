export const MIN_OVERRIDE_REASON_LENGTH = 12;

export function canAdminOverride(role: string | null | undefined): boolean {
  return role === "admin";
}

export function validateOverrideReason(reason: string): {
  ok: boolean;
  error?: string;
} {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_OVERRIDE_REASON_LENGTH) {
    return {
      ok: false,
      error: `A written override reason of at least ${MIN_OVERRIDE_REASON_LENGTH} characters is required.`,
    };
  }
  return { ok: true };
}

export function effectiveQualified(options: {
  originallyQualified: boolean;
  hasAdminOverride: boolean;
}): boolean {
  return options.originallyQualified || options.hasAdminOverride;
}
