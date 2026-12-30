#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !service) {
  console.error("Supabase URL and service role key are required to seed e2e users.");
  process.exit(1);
}

const admin = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PASSWORD = "FinnovaE2E!2026";

const USERS = [
  ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "admin@e2e.finnova.test", "admin", "E2E Admin"],
  ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "staff@e2e.finnova.test", "staff", "E2E Staff"],
  ["cccccccc-cccc-4ccc-8ccc-cccccccccccc", "iso@e2e.finnova.test", "iso", "E2E Founding ISO"],
  ["dddddddd-dddd-4ddd-8ddd-dddddddddddd", "merchant@e2e.finnova.test", "merchant", "E2E Merchant"],
  ["eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "negotiator@e2e.finnova.test", "negotiator", "E2E Negotiator"],
  ["ffffffff-ffff-4fff-8fff-ffffffffffff", "compliance@e2e.finnova.test", "compliance", "E2E Compliance"],
  ["99999999-9999-4999-8999-999999999999", "iso-other@e2e.finnova.test", "iso", "E2E Other ISO"],
  ["88888888-8888-4888-8888-888888888888", "merchant-other@e2e.finnova.test", "merchant", "E2E Other Merchant"],
  ["77777777-7777-4777-8777-777777777777", "attorney@e2e.finnova.test", "attorney", "E2E Attorney"],
  ["66666666-6666-4666-8666-666666666666", "lead@e2e.finnova.test", "team_lead", "E2E Team Lead"],
];

async function ensureUser([id, email, role, fullName]) {
  const created = await admin.auth.admin.createUser({
    id,
    email,
    password: PASSWORD,
    email_confirm: true,
    app_metadata: { role },
    user_metadata: { full_name: fullName },
  });
  let userId = created.data.user?.id ?? id;
  if (created.error) {
    const listed = await admin.auth.admin.listUsers({ perPage: 200 });
    const existing = listed.data.users.find((user) => user.email === email);
    if (!existing) {
      throw new Error(`${email}: ${created.error.message}`);
    }
    userId = existing.id;
    const updated = await admin.auth.admin.updateUserById(userId, {
      app_metadata: { role },
      user_metadata: { full_name: fullName },
    });
    if (updated.error) throw new Error(`${email}: ${updated.error.message}`);
  }
  const { error } = await admin.from("profiles").upsert({
    id: userId,
    role,
    email,
    full_name: fullName,
  });
  if (error) throw new Error(`profile ${email}: ${error.message}`);
}

for (const user of USERS) {
  await ensureUser(user);
}

async function clearMfaFactors(userId) {
  const listed = await admin.auth.admin.mfa.listFactors({ userId });
  if (listed.error) throw new Error(`mfa list ${userId}: ${listed.error.message}`);
  for (const factor of listed.data?.factors ?? []) {
    const removed = await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    if (removed.error) throw new Error(`mfa delete ${userId}: ${removed.error.message}`);
  }
}

async function listAllUsers() {
  const users = [];
  for (let page = 1; page <= 20; page += 1) {
    const listed = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (listed.error) throw new Error(`list users: ${listed.error.message}`);
    users.push(...listed.data.users);
    if (listed.data.users.length < 200) break;
  }
  return users;
}

for (const user of await listAllUsers()) {
  await clearMfaFactors(user.id);
}

const isoRows = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    profile_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    legal_name: "E2E Founding ISO",
    display_name: "Founding Desk",
    leaderboard_opt_in: true,
    email: "iso@e2e.finnova.test",
    referral_code: "FOUNDING1",
    tier_code: "starting_offer",
    commission_rate: 0.2,
    agreement_on_file: true,
    w9_on_file: true,
    ach_on_file: true,
    status: "active",
    company_state: "FL",
    onboarding_step: "done",
    onboarding_completed_at: "2026-12-29T00:00:00.000Z",
    paid_explainer_acked_at: "2026-12-29T00:00:00.000Z",
    email_normalized: "iso@e2e.finnova.test",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    profile_id: null,
    legal_name: "E2E Pending ISO",
    email: "iso-pending@e2e.finnova.test",
    referral_code: "PENDING1",
    tier_code: "starting_offer",
    commission_rate: 0.2,
    agreement_on_file: true,
    w9_on_file: false,
    ach_on_file: false,
    status: "pending",
    email_normalized: "iso-pending@e2e.finnova.test",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    profile_id: "99999999-9999-4999-8999-999999999999",
    legal_name: "E2E Other ISO",
    display_name: "Other Desk",
    leaderboard_opt_in: false,
    email: "iso-other@e2e.finnova.test",
    referral_code: "OTHER1",
    tier_code: "standard",
    commission_rate: 0.15,
    training_completed: true,
    agreement_on_file: true,
    w9_on_file: true,
    ach_on_file: true,
    status: "active",
    company_state: "FL",
    onboarding_step: "done",
    onboarding_completed_at: "2026-12-29T00:00:00.000Z",
    paid_explainer_acked_at: "2026-12-29T00:00:00.000Z",
    email_normalized: "iso-other@e2e.finnova.test",
  },
  {
    id: "66666666-6666-4666-8666-666666666661",
    profile_id: null,
    legal_name: "E2E No Agreement ISO",
    email: "iso-no-agreement@e2e.finnova.test",
    referral_code: "NOAGREE1",
    tier_code: "standard",
    commission_rate: 0.15,
    agreement_on_file: false,
    w9_on_file: true,
    ach_on_file: true,
    status: "active",
    email_normalized: "iso-no-agreement@e2e.finnova.test",
  },
  {
    id: "66666666-6666-4666-8666-666666666662",
    profile_id: null,
    legal_name: "E2E No W9 ISO",
    email: "iso-no-w9@e2e.finnova.test",
    referral_code: "NOW91",
    tier_code: "standard",
    commission_rate: 0.15,
    agreement_on_file: true,
    w9_on_file: false,
    ach_on_file: true,
    status: "active",
    email_normalized: "iso-no-w9@e2e.finnova.test",
  },
  {
    id: "66666666-6666-4666-8666-666666666663",
    profile_id: null,
    legal_name: "E2E No ACH ISO",
    email: "iso-no-ach@e2e.finnova.test",
    referral_code: "NOACH1",
    tier_code: "standard",
    commission_rate: 0.15,
    agreement_on_file: true,
    w9_on_file: true,
    ach_on_file: false,
    status: "active",
    email_normalized: "iso-no-ach@e2e.finnova.test",
  },
];

for (const row of isoRows) {
  const { error } = await admin.from("isos").upsert(row);
  if (error) throw new Error(`iso ${row.referral_code}: ${error.message}`);
}

const merchants = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    profile_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    iso_id: "11111111-1111-4111-8111-111111111111",
    assigned_negotiator_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    legal_business_name: "E2E Merchant LLC",
    ein: "12-3456789",
    ein_normalized: "123456789",
    business_email: "merchant@e2e.finnova.test",
    business_email_normalized: "merchant@e2e.finnova.test",
    owner_first_name: "Evan",
    owner_last_name: "Merchant",
    owner_email: "merchant@e2e.finnova.test",
    owner_email_normalized: "merchant@e2e.finnova.test",
    owner_phone: "3055550100",
    owner_key: "evan|merchant|3055550100",
    business_state: "FL",
    owner_state: "FL",
    status: "qualified",
    enrollment_status: "qualified",
    hold_reason: null,
    cancellation_reason: null,
    cancelled_at: null,
    enrolled_at: null,
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    profile_id: "88888888-8888-4888-8888-888888888888",
    iso_id: "44444444-4444-4444-8444-444444444444",
    legal_business_name: "Other ISO Merchant LLC",
    ein: "98-7654321",
    ein_normalized: "987654321",
    business_email: "merchant-other@e2e.finnova.test",
    business_email_normalized: "merchant-other@e2e.finnova.test",
    owner_first_name: "Other",
    owner_last_name: "Owner",
    owner_email: "merchant-other@e2e.finnova.test",
    owner_email_normalized: "merchant-other@e2e.finnova.test",
    owner_phone: "3055550199",
    owner_key: "other|owner|3055550199",
    business_state: "FL",
    owner_state: "FL",
    status: "qualified",
    enrollment_status: "qualified",
  },
];

for (const row of merchants) {
  const { error } = await admin.from("merchants").upsert(row);
  if (error) throw new Error(`merchant ${row.legal_business_name}: ${error.message}`);
}

const { error: debtError } = await admin.from("merchant_debts").upsert({
  id: "77777777-7777-4777-8777-777777777777",
  merchant_id: "33333333-3333-4333-8333-333333333333",
  debt_type: "mca",
  funder_name: "E2E Funder",
  current_balance: 80000,
  weekly_payment: 2500,
  status: "in_negotiation",
});
if (debtError) throw new Error(`debt: ${debtError.message}`);

const seedMerchantIds = [
  "33333333-3333-4333-8333-333333333333",
  "55555555-5555-4555-8555-555555555555",
];
for (const merchantId of seedMerchantIds) {
  const { error } = await admin.from("step_completions").delete().eq("merchant_id", merchantId);
  if (error) throw new Error(`reset steps ${merchantId}: ${error.message}`);
}

const { data: tierMerchants, error: tierLookupError } = await admin
  .from("merchants")
  .select("id")
  .like("legal_business_name", "Tier Merchant %");
if (tierLookupError) throw new Error(`tier lookup: ${tierLookupError.message}`);
for (const row of tierMerchants ?? []) {
  const { error } = await admin
    .from("merchants")
    .update({ enrollment_status: "qualified", status: "qualified" })
    .eq("id", row.id);
  if (error) throw new Error(`tier reset ${row.id}: ${error.message}`);
}

const { error: isoResetError } = await admin
  .from("isos")
  .update({
    tier_code: "standard",
    commission_rate: 0.15,
    training_completed: true,
    leaderboard_opt_in: false,
  })
  .eq("id", "44444444-4444-4444-8444-444444444444");
if (isoResetError) throw new Error(`iso reset: ${isoResetError.message}`);

const { error: stateError } = await admin
  .from("state_program_rules")
  .update({ status: "approved", allowed: true, effective_date: "2026-12-29" })
  .eq("state_code", "FL");
if (stateError) throw new Error(`approve FL: ${stateError.message}`);

const { error: approvalError } = await admin.from("fee_gate_approvals").upsert({
  id: "abababab-abab-4aba-8aba-abababababab",
  state_code: "FL",
  attorney_name: "E2E Attorney Approval",
  approved_on: "2026-12-29",
  document_path: "fee-approvals/e2e-fl-approval.pdf",
  recorded_by: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
});
if (approvalError) throw new Error(`fee approval: ${approvalError.message}`);

const { error: feeError } = await admin
  .from("state_program_rules")
  .update({ fee_collection_enabled: true })
  .eq("state_code", "FL");
if (feeError) throw new Error(`fee gate: ${feeError.message}`);

const { error: gateRefreshError } = await admin
  .from("merchants")
  .update({ business_state: "FL", owner_state: "FL" })
  .in("id", seedMerchantIds);
if (gateRefreshError) throw new Error(`refresh state gate: ${gateRefreshError.message}`);

console.log("E2E seed complete");
