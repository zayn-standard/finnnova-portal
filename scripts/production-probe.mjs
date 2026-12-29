#!/usr/bin/env node
/**
 * Read-only production probe. Uses only the publishable key.
 * SELECT and invalid INSERT attempts must be denied. No valid writes.
 */
const BASE = process.env.PROBE_APP_URL || "https://finnnova-portal.vercel.app";
const SUPABASE_URL =
  process.env.PROBE_SUPABASE_URL || "https://sldayikxmvkpjcejqeir.supabase.co";
const KEY = process.env.PROBE_SUPABASE_KEY;
if (!KEY) {
  console.error("PROBE_SUPABASE_KEY is required");
  process.exit(1);
}

const TABLES = [
  "profiles",
  "restricted_states",
  "program_settings",
  "iso_tier_definitions",
  "citadel_plan_tiers",
  "isos",
  "merchants",
  "merchant_entities",
  "merchant_bank_statement_addresses",
  "merchant_debts",
  "qualification_results",
  "plan_cost_sheets",
  "disclosure_versions",
  "disclosure_acceptances",
  "verbal_yes_records",
  "signer_verifications",
  "esign_packets",
  "reliant_accounts",
  "step_completions",
  "iso_commission_reports",
  "audit_logs",
  "qualification_overrides",
  "verbal_script_versions",
  "zoom_onboarding_calls",
  "creditors",
  "creditor_directory_imports",
  "weekly_payments",
  "settlement_offers",
  "creditor_payment_schedules",
  "merchant_tasks",
  "merchant_notes",
  "merchant_status_history",
  "merchant_alerts",
  "creditor_outreach",
  "commission_ledger",
  "commission_payout_batches",
  "iso_commission_statements",
  "documents",
  "document_access_logs",
  "iso_resources",
  "email_logs",
  "creditor_contacts",
  "outreach_logs",
  "legal_events",
  "complaints",
  "cancellation_requests",
  "retention_flags",
  "program_setting_versions",
  "iso_tier_change_log",
  "iso_training_attempts",
  "wire_records",
  "state_program_rules",
  "iso_badge_definitions",
  "iso_badge_awards",
  "iso_perks",
  "iso_wheel_milestones",
  "iso_wheel_spins",
  "iso_challenges",
  "iso_notifications",
  "iso_weekly_submissions",
  "iso_merchant_summaries",
];

const RPCS = [
  "iso_public_leaderboard",
  "current_app_role",
  "is_staff_or_admin",
  "current_iso_id",
  "current_merchant_id",
  "is_compliance_or_admin",
  "is_negotiator",
  "negotiator_assigned_to",
];

const ROUTES = [
  "/",
  "/learn",
  "/how-it-works",
  "/faq",
  "/qualify",
  "/qualify/plan",
  "/qualify/declined",
  "/iso",
  "/login",
  "/portal",
  "/staff",
  "/staff/creditors",
  "/merchant",
  "/iso/dashboard",
  "/iso/commissions",
  "/iso/resources",
  "/iso/statements",
  "/iso/files",
  "/iso/leaderboard",
  "/admin/program",
  "/admin/overrides",
  "/admin/commissions",
  "/admin/isos",
  "/admin/iso-game",
  "/negotiator",
  "/negotiator/creditors",
  "/compliance",
  "/r/FOUNDING1",
  "/r/NOTAREALCODE",
  "/auth/callback",
];

const headers = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};

function denied(status, body) {
  if (status === 401 || status === 403 || status === 404) return true;
  if (status === 400 || status === 406 || status === 409 || status === 422) {
    return true;
  }
  const text = typeof body === "string" ? body : JSON.stringify(body);
  if (status >= 400) return true;
  if (Array.isArray(body) && body.length === 0) return true;
  if (text.includes("permission denied") || text.includes("row-level security")) {
    return true;
  }
  return false;
}

async function rest(path, init = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
  });
  const text = await response.text();
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    // keep text
  }
  return { status: response.status, body };
}

const report = {
  tables: [],
  rpcs: [],
  storage: [],
  routes: [],
  headers: {},
  leaks: [],
};

for (const table of TABLES) {
  const select = await rest(`/rest/v1/${table}?select=*&limit=1`);
  const insert = await rest(`/rest/v1/${table}`, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ __finnova_probe_invalid__: true }),
  });
  const selectDenied = denied(select.status, select.body);
  const insertDenied = denied(insert.status, insert.body);
  const row = {
    table,
    selectStatus: select.status,
    insertStatus: insert.status,
    selectDenied,
    insertDenied,
  };
  report.tables.push(row);
  if (!selectDenied || !insertDenied) {
    report.leaks.push(row);
  }
}

for (const rpc of RPCS) {
  const body =
    rpc === "iso_public_leaderboard"
      ? { period: "all_time" }
      : rpc === "negotiator_assigned_to"
        ? { target_merchant: "00000000-0000-4000-8000-000000000000" }
        : {};
  const result = await rest(`/rest/v1/rpc/${rpc}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  const rpcDenied = denied(result.status, result.body);
  const row = { rpc, status: result.status, denied: rpcDenied, body: result.body };
  report.rpcs.push(row);
  if (!rpcDenied && rpc !== "iso_public_leaderboard") {
    report.leaks.push(row);
  }
}

for (const bucket of [
  "merchant-documents",
  "iso-documents",
  "id-documents",
  "call-recordings",
  "signed-packets",
]) {
  const list = await rest(`/storage/v1/object/list/${bucket}`, {
    method: "POST",
    body: JSON.stringify({ prefix: "", limit: 10 }),
  });
  const buckets = await rest("/storage/v1/bucket");
  report.storage.push({
    bucket,
    listStatus: list.status,
    listDenied: denied(list.status, list.body) || (Array.isArray(list.body) && list.body.length === 0),
    bucketListStatus: buckets.status,
  });
}

for (const route of ROUTES) {
  const response = await fetch(`${BASE}${route}`, { redirect: "manual" });
  const html = await response.text();
  report.routes.push({
    route,
    status: response.status,
    location: response.headers.get("location"),
    redirectedToLogin:
      html.includes("/login") && html.includes("__next-page-redirect"),
    renderedAdminOverrides: html.includes("Qualification overrides"),
  });
}

const home = await fetch(BASE, { redirect: "manual" });
for (const name of [
  "content-security-policy",
  "strict-transport-security",
  "x-frame-options",
  "referrer-policy",
  "x-content-type-options",
  "x-powered-by",
]) {
  report.headers[name] = home.headers.get(name);
}

console.log(JSON.stringify(report, null, 2));
if (report.leaks.length) {
  process.exitCode = 2;
}
