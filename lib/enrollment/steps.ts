export const ENROLLMENT_STEPS = [
  "plan_review",
  "disclosures",
  "verbal_yes",
  "signer_verification",
  "esign",
  "reliant_handoff",
  "zoom_onboarding",
] as const;

export type EnrollmentStep = (typeof ENROLLMENT_STEPS)[number];

export const ENROLLMENT_STEP_LABELS: Record<EnrollmentStep, string> = {
  plan_review: "Plan and cost sheet review",
  disclosures: "Disclosures",
  verbal_yes: "Recorded verbal yes",
  signer_verification: "Authorized-signer verification",
  esign: "E-sign packet",
  reliant_handoff: "Reliant account and weekly ACH",
  zoom_onboarding: "Zoom onboarding call",
};

export function previousStep(step: EnrollmentStep): EnrollmentStep | null {
  const index = ENROLLMENT_STEPS.indexOf(step);
  return index <= 0 ? null : ENROLLMENT_STEPS[index - 1];
}

export function canCompleteStep(
  step: EnrollmentStep,
  completed: readonly string[],
): boolean {
  const previous = previousStep(step);
  if (!previous) {
    return true;
  }
  return completed.includes(previous);
}

export function nextUnlockedStep(
  completed: readonly string[],
): EnrollmentStep | null {
  return ENROLLMENT_STEPS.find((step) => !completed.includes(step)) ?? null;
}

export function enrollmentIsActive(options: {
  completed: readonly string[];
  reliantConfirmed: boolean;
}): boolean {
  return (
    ENROLLMENT_STEPS.every((step) => options.completed.includes(step)) &&
    options.reliantConfirmed
  );
}
