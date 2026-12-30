export const WIRE_STEP_POSITIONS = ["after_esign", "on_closing_call"] as const;
export type WireStepPosition = (typeof WIRE_STEP_POSITIONS)[number];

export const DEFAULT_WIRE_STEP_POSITION: WireStepPosition = "after_esign";

const SHARED_PREFIX = [
  "sales_close",
  "disclosures",
  "verbal_yes",
  "signer_verification",
  "zoom_onboarding",
  "esign",
] as const;

const SHARED_SUFFIX = [
  "reliant_handoff",
  "citadel_setup",
  "outstanding_documents",
  "weekly_draw",
] as const;

export const ENROLLMENT_STEPS = [
  "sales_close",
  "disclosures",
  "verbal_yes",
  "signer_verification",
  "zoom_onboarding",
  "esign",
  "reliant_handoff",
  "citadel_setup",
  "outstanding_documents",
  "weekly_draw",
] as const;

export type EnrollmentStep = (typeof ENROLLMENT_STEPS)[number] | "wire";

export const ENROLLMENT_STEP_LABELS: Record<EnrollmentStep, string> = {
  sales_close: "Sales close and plan review",
  disclosures: "Disclosures",
  verbal_yes: "Recorded verbal yes",
  signer_verification: "Authorized-signer verification",
  zoom_onboarding: "Zoom onboarding call",
  esign: "E-sign packet",
  reliant_handoff: "Reliant account setup",
  citadel_setup: "Optional add-on setup",
  outstanding_documents: "Outstanding documents",
  weekly_draw: "Weekly draw setup",
  wire: "Historical wire record",
};

export function enrollmentStepOrder(
  wirePosition: WireStepPosition = DEFAULT_WIRE_STEP_POSITION,
): EnrollmentStep[] {
  void wirePosition;
  return [...SHARED_PREFIX, ...SHARED_SUFFIX];
}

export function normalizeCompletedSteps(completed: readonly string[]): string[] {
  return completed.map((step) => (step === "plan_review" ? "sales_close" : step));
}

export function previousStep(
  step: EnrollmentStep,
  wirePosition: WireStepPosition = DEFAULT_WIRE_STEP_POSITION,
): EnrollmentStep | null {
  const order = enrollmentStepOrder(wirePosition);
  const index = order.indexOf(step);
  return index <= 0 ? null : order[index - 1];
}

export function canCompleteStep(
  step: EnrollmentStep,
  completed: readonly string[],
  wirePosition: WireStepPosition = DEFAULT_WIRE_STEP_POSITION,
): boolean {
  const previous = previousStep(step, wirePosition);
  if (!previous) {
    return true;
  }
  return normalizeCompletedSteps(completed).includes(previous);
}

export function nextUnlockedStep(
  completed: readonly string[],
  wirePosition: WireStepPosition = DEFAULT_WIRE_STEP_POSITION,
): EnrollmentStep | null {
  const normalized = normalizeCompletedSteps(completed);
  return enrollmentStepOrder(wirePosition).find((step) => !normalized.includes(step)) ?? null;
}

export function outreachUnlockedAfterEnrollment(completed: readonly string[]): boolean {
  const normalized = normalizeCompletedSteps(completed);
  return (
    normalized.includes("zoom_onboarding") &&
    normalized.includes("esign") &&
    normalized.includes("reliant_handoff") &&
    normalized.includes("citadel_setup") &&
    normalized.includes("outstanding_documents")
  );
}

export function enrollmentIsActive(options: {
  completed: readonly string[];
  reliantConfirmed: boolean;
  wirePosition?: WireStepPosition;
}): boolean {
  const normalized = normalizeCompletedSteps(options.completed);
  return (
    enrollmentStepOrder(options.wirePosition).every((step) => normalized.includes(step)) &&
    options.reliantConfirmed
  );
}
