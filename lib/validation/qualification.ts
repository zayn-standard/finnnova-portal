import { z } from "zod";
import { US_STATE_CODES } from "@/config/us-states";

const stateCode = z
  .string()
  .trim()
  .toUpperCase()
  .refine((value) => (US_STATE_CODES as readonly string[]).includes(value), {
    message: "Enter a valid US state",
  });

const zipCode = z
  .string()
  .trim()
  .regex(/^\d{5}(-\d{4})?$/, "Enter a valid ZIP code");

const phone = z
  .string()
  .trim()
  .min(10, "Enter a phone number")
  .max(20, "Enter a valid phone number")
  .refine((value) => value.replace(/\D/g, "").length >= 10, {
    message: "Enter a valid phone number",
  });

const money = z.coerce
  .number()
  .finite()
  .nonnegative("Amount cannot be negative");

export const addressSchema = z.object({
  line1: z.string().trim().min(1, "Street address is required").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(1, "City is required").max(100),
  state: stateCode,
  zip: zipCode,
});

export const entitySchema = z.object({
  legalName: z.string().trim().min(1, "Entity legal name is required").max(200),
  dbaName: z.string().trim().max(200).optional().or(z.literal("")),
  ein: z
    .string()
    .trim()
    .regex(/^\d{2}-?\d{7}$/, "Enter EIN as XX-XXXXXXX")
    .optional()
    .or(z.literal("")),
  entityType: z.string().trim().min(1, "Entity type is required").max(50),
  stateOfFormation: stateCode,
  address: addressSchema,
  isPrimary: z.boolean().optional(),
});

export const bankStatementAddressSchema = z.object({
  bankName: z.string().trim().min(1, "Bank name is required").max(200),
  accountLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Enter the last 4 digits of the account")
    .optional()
    .or(z.literal("")),
  address: addressSchema,
});

export const debtSchema = z.object({
  debtType: z.enum(["mca", "working_capital", "loan", "loc", "vendor", "other", "secured", "consumer"]),
  funderName: z.string().trim().min(1, "Funder is required").max(200),
  currentBalance: money.refine((value) => value > 0, "Balance must be greater than 0"),
  weeklyPayment: money,
  relatedEntityName: z.string().trim().max(200).optional().or(z.literal("")),
});

export const qualificationFormSchema = z.object({
  legalBusinessName: z.string().trim().min(1, "Legal business name is required").max(200),
  dbaName: z.string().trim().max(200).optional().or(z.literal("")),
  ein: z
    .string()
    .trim()
    .regex(/^\d{2}-?\d{7}$/, "Enter EIN as XX-XXXXXXX"),
  businessPhone: phone,
  businessEmail: z.string().trim().email("Enter a valid business email").max(200),
  industry: z.string().trim().min(1, "Industry is required").max(100),
  yearsInBusiness: z.coerce.number().finite().min(0).max(200),
  monthlyRevenue: money,
  businessAddress: addressSchema,
  entities: z.array(entitySchema).min(1, "Add at least one business entity"),
  ownerFirstName: z.string().trim().min(1, "Owner first name is required").max(100),
  ownerLastName: z.string().trim().min(1, "Owner last name is required").max(100),
  ownerEmail: z.string().trim().email("Enter a valid owner email").max(200),
  ownerPhone: phone,
  ownerAddress: addressSchema,
  bankStatementAddresses: z
    .array(bankStatementAddressSchema)
    .min(1, "Add every bank statement address"),
  debts: z.array(debtSchema).min(1, "List at least one unsecured business debt"),
  referralCode: z.string().trim().max(32).optional().or(z.literal("")),
  resumeCode: z.string().trim().max(16).optional().or(z.literal("")),
  pendingLawsuit: z.boolean().optional(),
  otherProgramEnrolled: z.boolean().optional(),
  affordableWeeklyPayment: money.optional(),
  affordabilityNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  callConsent: z.boolean().optional().default(false),
  textConsent: z.boolean().optional().default(false),
});

export type QualificationFormInput = z.infer<typeof qualificationFormSchema>;

export const planSelectionSchema = z.object({
  sessionId: z.string().uuid(),
  citadelSelected: z.boolean(),
  citadelTierCode: z.string().trim().max(50).optional().nullable(),
});
