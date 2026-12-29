-- Phase 2 upkeep, commissions, files, email, and ISO resources.

create table if not exists public.creditors (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  dba_name text,
  directory_key text unique,
  phone text,
  email text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Import path for the later 45-funder directory. No funders are seeded here.
create table if not exists public.creditor_directory_imports (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  imported_at timestamptz not null default now(),
  imported_by uuid references public.profiles (id),
  row_count integer not null default 0,
  status text not null default 'pending',
  notes text
);

alter table public.merchant_debts
  drop constraint if exists merchant_debts_creditor_id_fkey;
alter table public.merchant_debts
  add constraint merchant_debts_creditor_id_fkey
  foreign key (creditor_id) references public.creditors (id);

create table if not exists public.weekly_payments (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  scheduled_for date not null,
  amount numeric(14, 2) not null,
  status text not null check (status in ('scheduled', 'cleared', 'returned', 'nsf')),
  cleared_at timestamptz,
  returned_at timestamptz,
  fee_collected numeric(14, 2) not null default 0,
  settlement_credit numeric(14, 2) not null default 0,
  remaining_fee_after numeric(14, 2),
  return_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists weekly_payments_merchant_id_idx
  on public.weekly_payments (merchant_id);

create table if not exists public.settlement_offers (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  merchant_debt_id uuid not null references public.merchant_debts (id) on delete cascade,
  offered_amount numeric(14, 2) not null,
  status text not null default 'received',
  accepted_terms text,
  received_at timestamptz not null default now(),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.creditor_payment_schedules (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  merchant_debt_id uuid not null references public.merchant_debts (id) on delete cascade,
  due_date date not null,
  amount numeric(14, 2) not null,
  status text not null default 'scheduled',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.merchant_tasks (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  title text not null,
  details text,
  owner_profile_id uuid references public.profiles (id),
  due_at timestamptz,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.merchant_notes (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  author_profile_id uuid references public.profiles (id),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.merchant_status_history (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  from_status text,
  to_status text not null,
  reason text,
  changed_by uuid references public.profiles (id),
  changed_at timestamptz not null default now()
);

create table if not exists public.merchant_alerts (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  alert_type text not null,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.creditor_outreach (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  creditor_id uuid references public.creditors (id),
  merchant_debt_id uuid references public.merchant_debts (id),
  channel text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.commission_ledger (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  weekly_payment_id uuid references public.weekly_payments (id),
  fee_collected numeric(14, 2) not null,
  commission_rate numeric(6, 4) not null,
  commission_amount numeric(14, 2) not null,
  entry_type text not null check (entry_type in ('accrual', 'reversal', 'adjustment')),
  status text not null default 'earned',
  payout_batch_id uuid,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists commission_ledger_iso_id_idx
  on public.commission_ledger (iso_id);

create table if not exists public.commission_payout_batches (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  period_start date not null,
  period_end date not null,
  amount numeric(14, 2) not null,
  status text not null default 'pending',
  paid_at date,
  payment_reference text,
  created_at timestamptz not null default now()
);

alter table public.commission_ledger
  drop constraint if exists commission_ledger_payout_batch_id_fkey;
alter table public.commission_ledger
  add constraint commission_ledger_payout_batch_id_fkey
  foreign key (payout_batch_id) references public.commission_payout_batches (id);

create table if not exists public.iso_commission_statements (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  period_month date not null,
  fees_collected numeric(14, 2) not null default 0,
  commission_rate numeric(6, 4) not null,
  commission_amount numeric(14, 2) not null default 0,
  adjustments numeric(14, 2) not null default 0,
  paid_amount numeric(14, 2) not null default 0,
  generated_at timestamptz not null default now(),
  unique (iso_id, period_month)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references public.merchants (id) on delete cascade,
  iso_id uuid references public.isos (id) on delete cascade,
  document_type text not null,
  bucket_id text not null,
  storage_path text not null,
  file_name text not null,
  uploaded_by uuid references public.profiles (id),
  uploaded_at timestamptz not null default now(),
  constraint documents_owner_present check (merchant_id is not null or iso_id is not null)
);

create table if not exists public.document_access_logs (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  actor_id uuid,
  actor_role text,
  action text not null check (action in ('view', 'download')),
  occurred_at timestamptz not null default now(),
  ip_address inet,
  user_agent text
);

create table if not exists public.iso_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  resource_type text not null check (resource_type in ('script', 'guide', 'marketing')),
  bucket_id text not null default 'iso-resources',
  storage_path text not null,
  uploaded_by uuid references public.profiles (id),
  uploaded_at timestamptz not null default now(),
  is_active boolean not null default true
);

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  recipient text not null,
  template_key text not null,
  status text not null,
  provider_message_id text,
  error_code text,
  created_at timestamptz not null default now()
);

create or replace function public.prevent_append_only_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception '% is append-only', tg_table_name;
end;
$$;

create trigger document_access_logs_no_update
before update or delete on public.document_access_logs
for each row execute function public.prevent_append_only_mutation();

create trigger email_logs_no_update
before update or delete on public.email_logs
for each row execute function public.prevent_append_only_mutation();

create trigger merchant_status_history_no_update
before update or delete on public.merchant_status_history
for each row execute function public.prevent_append_only_mutation();

create trigger commission_ledger_no_update
before update or delete on public.commission_ledger
for each row execute function public.prevent_append_only_mutation();
