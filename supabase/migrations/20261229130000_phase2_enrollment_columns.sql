-- Phase 2 enrollment columns. Do not edit earlier migrations; they are already applied.

alter table public.merchants
  add column if not exists enrollment_status text not null default 'qualified',
  add column if not exists assigned_staff_id uuid references public.profiles (id),
  add column if not exists hold_reason text,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancellation_reason text,
  add column if not exists enrolled_at timestamptz,
  add column if not exists activated_at timestamptz;

alter table public.verbal_yes_records
  add column if not exists zoom_link text,
  add column if not exists script_version_id uuid,
  add column if not exists attested_script_read boolean not null default false,
  add column if not exists provider_recording_id text;

alter table public.signer_verifications
  add column if not exists signer_title text,
  add column if not exists ownership_percent numeric(5, 2),
  add column if not exists notes text;

alter table public.reliant_accounts
  add column if not exists ach_day text,
  add column if not exists confirmed_at timestamptz;

alter table public.merchant_debts
  add column if not exists original_balance numeric(14, 2),
  add column if not exists status text not null default 'enrolled',
  add column if not exists creditor_id uuid;

create table if not exists public.verbal_script_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  title text not null,
  body text not null,
  effective_at timestamptz not null default now(),
  retired_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.verbal_yes_records
  drop constraint if exists verbal_yes_records_script_version_id_fkey;
alter table public.verbal_yes_records
  add constraint verbal_yes_records_script_version_id_fkey
  foreign key (script_version_id) references public.verbal_script_versions (id);

create table if not exists public.zoom_onboarding_calls (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  scheduled_at timestamptz,
  zoom_link text,
  agenda text,
  checklist jsonb not null default '[]'::jsonb,
  notes text,
  completed_at timestamptz,
  completed_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists zoom_onboarding_calls_merchant_id_idx
  on public.zoom_onboarding_calls (merchant_id);

insert into public.disclosure_versions (disclosure_key, version, title, body)
values (
  'enrollment',
  'draft-2026-12-29',
  'DRAFT - PENDING ATTORNEY APPROVAL',
  E'DRAFT - PENDING ATTORNEY APPROVAL\n\nThis disclosure text is a placeholder and is not approved for use with merchants.\n\nFinNova LLC d/b/a Finnova Relief is a Florida business debt settlement company. Enrollment is not a guarantee that any creditor will settle.\n\nCancellation window: you may cancel this enrollment within 5 business days of signing. Cancellation instructions will be confirmed in the attorney-approved version of this disclosure.\n\nProgram fee and weekly collection terms are shown on the plan and cost sheet. This draft does not state projected savings or settlement percentages.'
)
on conflict (disclosure_key, version) do nothing;

insert into public.verbal_script_versions (version, title, body)
values (
  'draft-2026-12-29',
  'DRAFT - PENDING ATTORNEY APPROVAL',
  'DRAFT - PENDING ATTORNEY APPROVAL. Staff must read the attorney-approved verbal-yes script once it is published. This placeholder records that a versioned script was attested.'
)
on conflict (version) do nothing;
