import { z } from "zod";
import { ENROLLMENT_STEPS, type EnrollmentStep } from "@/lib/enrollment/steps";
import { DRAFT_DISCLOSURE_VERSION, ZOOM_ONBOARDING_HOSTS } from "@/lib/enrollment/disclosures";

export const enrollmentCompleteSchema = z.object({
  merchantId: z.string().uuid(),
  step: z.enum(ENROLLMENT_STEPS),
  planReviewed: z.boolean().optional(),
  disclosureAccepted: z.boolean().optional(),
  disclosureVersionId: z.string().min(1).optional(),
  zoomLink: z.string().trim().min(1).optional(),
  recordingFileName: z.string().trim().min(1).optional(),
  providerRecordingId: z.string().trim().min(1).optional(),
  attestedScriptRead: z.boolean().optional(),
  signerFullName: z.string().trim().min(1).optional(),
  signerTitle: z.string().trim().min(1).optional(),
  ownershipPercent: z.number().min(0).max(100).optional(),
  idFileName: z.string().trim().min(1).optional(),
  signerNotes: z.string().trim().optional(),
  esignConfirmed: z.boolean().optional(),
  achDay: z.string().trim().min(1).optional(),
  weeklyAmount: z.number().positive().optional(),
  zoomScheduledAt: z.string().trim().min(1).optional(),
  zoomAgenda: z.string().trim().min(1).optional(),
  zoomNotes: z.string().trim().optional(),
  zoomCompleted: z.boolean().optional(),
  zoomHost: z.string().trim().min(1).optional(),
  wireStatus: z.enum(["expected", "received"]).optional(),
  wireAmount: z.number().positive().optional(),
  wireDate: z.string().trim().min(1).optional(),
  wireReference: z.string().trim().min(1).optional(),
  wirePurpose: z.string().trim().min(1).optional(),
  citadelSetupConfirmed: z.boolean().optional(),
  outstandingDocumentsCleared: z.boolean().optional(),
  weeklyDrawConfirmed: z.boolean().optional(),
});

export type EnrollmentCompleteInput = z.infer<typeof enrollmentCompleteSchema>;

export function validateEnrollmentStepPayload(
  input: EnrollmentCompleteInput,
): { ok: true } | { ok: false; error: string } {
  const step: EnrollmentStep = input.step;
  if (step === "sales_close" && input.planReviewed !== true) {
    return { ok: false, error: "Confirm the sales close and plan review." };
  }
  if (step === "disclosures") {
    if (input.disclosureAccepted !== true) {
      return { ok: false, error: "The disclosure checkbox is required." };
    }
    if (!input.disclosureVersionId) {
      return { ok: false, error: "A disclosure version is required." };
    }
    if (input.disclosureVersionId !== DRAFT_DISCLOSURE_VERSION) {
      return { ok: false, error: "Unknown disclosure version." };
    }
  }
  if (step === "verbal_yes") {
    if (!input.zoomLink) {
      return { ok: false, error: "A Zoom link is required." };
    }
    if (!input.recordingFileName && !input.providerRecordingId) {
      return { ok: false, error: "Upload a recording or store a provider recording ID." };
    }
    if (input.attestedScriptRead !== true) {
      return { ok: false, error: "Staff must attest that the versioned script was read." };
    }
  }
  if (step === "signer_verification") {
    if (!input.signerFullName || !input.signerTitle || input.ownershipPercent == null) {
      return { ok: false, error: "Signer name, title, and ownership percent are required." };
    }
    if (!input.idFileName) {
      return { ok: false, error: "An ID upload is required." };
    }
  }
  if (step === "esign" && input.esignConfirmed !== true) {
    return { ok: false, error: "Confirm the single enrollment packet." };
  }
  if (step === "reliant_handoff" && input.weeklyAmount == null && !input.achDay) {
    // Reliant account setup can complete without the weekly draw; the draw is a later step.
  }
  if (step === "zoom_onboarding") {
    if (!input.zoomScheduledAt || !input.zoomAgenda || input.zoomCompleted !== true) {
      return { ok: false, error: "Schedule, agenda, and completion are required." };
    }
    if (!input.zoomHost || !(ZOOM_ONBOARDING_HOSTS as readonly string[]).includes(input.zoomHost)) {
      return { ok: false, error: "The Zoom onboarding call must be run by Kiana or Zayn." };
    }
  }
  if (false && step === "wire") {
    if (!input.wireStatus || input.wireAmount == null || !input.wireDate) {
      return { ok: false, error: "Wire status, amount, and date are required." };
    }
    if (!input.wireReference || !input.wirePurpose) {
      return { ok: false, error: "Wire reference and purpose are required." };
    }
  }
  if (step === "citadel_setup" && input.citadelSetupConfirmed !== true) {
    return { ok: false, error: "Confirm Citadel setup." };
  }
  if (step === "outstanding_documents" && input.outstandingDocumentsCleared !== true) {
    return { ok: false, error: "Confirm outstanding documents are cleared." };
  }
  if (step === "weekly_draw") {
    if (!input.achDay || input.weeklyAmount == null || input.weeklyDrawConfirmed !== true) {
      return { ok: false, error: "ACH day, weekly amount, and draw confirmation are required." };
    }
  }
  return { ok: true };
}
