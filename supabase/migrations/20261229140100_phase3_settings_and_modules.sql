-- Phase 3 settings and modules. Open decisions stay configurable or nullable.

insert into public.program_settings (key, value, description)
values
  (
    'minimum_weekly_payment_per_100k',
    '2564'::jsonb,
    'Default weekly minimum per $100,000 enrolled debt. Owner has not chosen between 2564 and 2200; admin exception required below this floor.'
  ),
  (
    'weekly_minimum_enforcement',
    '"exception"'::jsonb,
    'TODO owner decision: hard_reject, exception, or longer_window. Current default requires a written admin exception.'
  ),
  (
    'fee_collection_rate_locked',
    '0.33'::jsonb,
    'Keep 33% until the owner decides any front-loading change.'
  ),
  (
    'outreach_start_rule',
    '"signed_enrollment"'::jsonb,
    'TODO conflict: signed enrollment (built) vs first cleared draft plus 5-day window. Default remains signed enrollment until decided.'
  ),
  (
    'restricted_state_override_allowed',
    'false'::jsonb,
    'TODO conflict: whether admin may override WA/NJ/PA. Default false; existing override path must not be used for restricted states until decided.'
  ),
  (
    'ineligible_debt_handling',
    '"reject"'::jsonb,
    'TODO conflict: auto-fail vs strip ineligible debt. Default reject until decided.'
  ),
  (
    'status_update_cadence_days',
    'null'::jsonb,
    'TODO: weekly vs every 14 days. Null means not enforced yet.'
  ),
  (
    'zoom_onboarding_position',
    '"after_reliant"'::jsonb,
    'TODO conflict: Zoom before signing vs last step after Reliant. Built order remains after Reliant until decided.'
  ),
  (
    'iso_level_up_deal_count',
    'null'::jsonb,
    'TODO: 25% level-up deal count and whether it counts submitted or enrolled-and-paying deals.'
  ),
  (
    'iso_level_up_basis',
    'null'::jsonb,
    'TODO: submitted vs enrolled and paying.'
  ),
  (
    'refund_approval_threshold',
    'null'::jsonb,
    'TODO: admin approves any refund vs only refunds over 1000.'
  ),
  (
    'complaint_reliant_notice_business_days',
    '3'::jsonb,
    'Reliant written notice clock in business days.'
  ),
  (
    'retention_years',
    '5'::jsonb,
    'Client record retention in years after program end, unless a legal hold is set.'
  ),
  (
    'enrollment_weekly_cap',
    '2'::jsonb,
    'TODO: keep the early 2-enrollments-per-week cap. Stored, not enforced until decided.'
  )
on conflict (key) do nothing;

alter table public.merchants
  add column if not exists assigned_negotiator_id uuid references public.profiles (id),
  add column if not exists assigned_staff_id uuid references public.profiles (id),
  add column if not exists program_weekly_payment numeric(14, 2),
  add column if not exists weekly_minimum_exception_reason text,
  add column if not exists weekly_minimum_exception_by uuid references public.profiles (id),
  add column if not exists legal_hold boolean not null default false,
  add column if not exists retention_until date,
  add column if not exists other_program_enrolled boolean,
  add column if not exists pending_lawsuit boolean,
  add column if not exists affordability_notes text,
  add column if not exists archived_at timestamptz;

alter table public.merchant_debts
  add column if not exists debt_location_state char(2),
  add column if not exists secured boolean not null default false,
  add column if not exists consumer_or_personal boolean not null default false,
  add column if not exists assigned_negotiator_id uuid references public.profiles (id);

alter table public.merchant_debts
  drop constraint if exists merchant_debts_debt_type_check;
alter table public.merchant_debts
  add constraint merchant_debts_debt_type_check
  check (debt_type in ('mca', 'working_capital', 'loan', 'loc', 'vendor', 'other', 'secured', 'consumer'));

alter table public.creditors
  add column if not exists aliases text,
  add column if not exists website text,
  add column if not exists source_url text,
  add column if not exists last_verified_at timestamptz,
  add column if not exists current_holder text,
  add column if not exists status text not null default 'not_contacted';

create table if not exists public.creditor_contacts (
  id uuid primary key default gen_random_uuid(),
  creditor_id uuid not null references public.creditors (id) on delete cascade,
  department text not null check (department in ('collections', 'recovery', 'legal', 'settlements', 'iso_broker')),
  contact_name text,
  phone text,
  email text,
  address text,
  portal_url text,
  source_url text,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.outreach_logs (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id),
  merchant_debt_id uuid references public.merchant_debts (id),
  creditor_id uuid references public.creditors (id),
  channel text not null check (channel in ('call', 'email', 'letter')),
  outcome text,
  next_follow_up date,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.settlement_offers
  add column if not exists presented_to_merchant boolean not null default false,
  add column if not exists merchant_approved_at timestamptz,
  add column if not exists merchant_approval_note text,
  add column if not exists compliance_approved_at timestamptz,
  add column if not exists compliance_approved_by uuid references public.profiles (id),
  add column if not exists funds_available_checked boolean not null default false,
  add column if not exists schedule_text text;

create table if not exists public.legal_events (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id),
  merchant_debt_id uuid references public.merchant_debts (id),
  event_type text not null check (event_type in ('lawsuit', 'judgment', 'arbitration', 'ucc', 'garnishment', 'other')),
  filed_on date,
  answer_deadline date,
  status text not null default 'open',
  citadel_handoff_at timestamptz,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references public.merchants (id),
  iso_id uuid references public.isos (id),
  channel text not null,
  concern text not null,
  requested_outcome text,
  case_reference text,
  status text not null default 'open',
  received_at timestamptz not null default now(),
  acknowledge_due_at timestamptz,
  reliant_notice_due_at timestamptz,
  update_due_at timestamptz,
  resolve_due_at timestamptz,
  reliant_notified_at timestamptz,
  findings text,
  remedy text,
  closed_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cancellation_requests (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id),
  requested_at timestamptz not null default now(),
  signed_at timestamptz,
  within_refund_window boolean,
  refund_amount numeric(14, 2),
  refund_status text not null default 'pending',
  clawback_amount numeric(14, 2),
  closing_statement_due_at timestamptz,
  reason text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.retention_flags (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id),
  legal_hold boolean not null default false,
  hold_reason text,
  retain_until date,
  set_by uuid references public.profiles (id),
  set_at timestamptz not null default now()
);

create table if not exists public.program_setting_versions (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  value jsonb not null,
  changed_by uuid references public.profiles (id),
  changed_at timestamptz not null default now(),
  reason text
);

-- Storage metadata for real uploads. Binary files live in private buckets.
alter table public.documents
  add column if not exists content_type text,
  add column if not exists byte_size integer;
