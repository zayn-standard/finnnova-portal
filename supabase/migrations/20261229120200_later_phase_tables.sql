-- Tables reserved for later phases. Schema is ready; application flows come later.
-- disclosure checkbox, recorded verbal-yes, signer verification, e-sign packet,
-- Reliant account / weekly ACH, step tracking.

create table if not exists public.disclosure_versions (
  id uuid primary key default gen_random_uuid(),
  disclosure_key text not null,
  version text not null,
  title text not null,
  body text not null,
  effective_at timestamptz not null default now(),
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  unique (disclosure_key, version)
);

create table if not exists public.disclosure_acceptances (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  disclosure_version_id uuid not null references public.disclosure_versions (id),
  accepted_at timestamptz not null default now(),
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists disclosure_acceptances_merchant_id_idx
  on public.disclosure_acceptances (merchant_id);

create table if not exists public.verbal_yes_records (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  recorded_at timestamptz not null default now(),
  recording_storage_path text,
  staff_profile_id uuid references public.profiles (id),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists verbal_yes_records_merchant_id_idx
  on public.verbal_yes_records (merchant_id);

create table if not exists public.signer_verifications (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  signer_full_name text not null,
  verification_method text,
  id_document_storage_path text,
  verified_at timestamptz,
  verified_by uuid references public.profiles (id),
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists signer_verifications_merchant_id_idx
  on public.signer_verifications (merchant_id);

create table if not exists public.esign_packets (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  packet_type text not null default 'enrollment',
  -- One packet covers FinNova enrollment + Reliant account/ACH + Citadel enrollment.
  includes_finnova_enrollment boolean not null default true,
  includes_reliant_ach boolean not null default true,
  includes_citadel boolean not null default false,
  provider text,
  provider_envelope_id text,
  status text not null default 'draft',
  sent_at timestamptz,
  completed_at timestamptz,
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists esign_packets_merchant_id_idx
  on public.esign_packets (merchant_id);

create table if not exists public.reliant_accounts (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null unique references public.merchants (id) on delete cascade,
  reliant_account_id text,
  ach_authorized boolean not null default false,
  weekly_debit_amount numeric(14, 2),
  status text not null default 'pending',
  last_handoff_at timestamptz,
  last_handoff_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.step_completions (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  step_key text not null,
  completed_at timestamptz not null default now(),
  completed_by uuid references public.profiles (id),
  metadata jsonb not null default '{}'::jsonb,
  unique (merchant_id, step_key)
);

create index if not exists step_completions_merchant_id_idx
  on public.step_completions (merchant_id);

create table if not exists public.iso_commission_reports (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  period_start date not null,
  period_end date not null,
  commission_rate numeric(6, 4) not null,
  amount numeric(14, 2) not null default 0,
  status text not null default 'draft',
  generated_at timestamptz not null default now(),
  unique (iso_id, period_start, period_end)
);

create trigger signer_verifications_set_updated_at
before update on public.signer_verifications
for each row execute function public.set_updated_at();

create trigger esign_packets_set_updated_at
before update on public.esign_packets
for each row execute function public.set_updated_at();
