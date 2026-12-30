-- ISO self-serve signup, onboarding, encrypted payout data, videos, and activation.
-- Repo migration only. Do not apply to the hosted database until Zayn approves it.

alter table public.isos
  add column if not exists dba_name text,
  add column if not exists entity_type text,
  add column if not exists company_state char(2),
  add column if not exists website text,
  add column if not exists years_in_business numeric(6, 2),
  add column if not exists signer_title text,
  add column if not exists principal_address text,
  add column if not exists book_profile jsonb not null default '{}'::jsonb,
  add column if not exists onboarding_step text not null default 'company',
  add column if not exists paid_explainer_acked_at timestamptz,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists suspended_at timestamptz,
  add column if not exists email_normalized text;

update public.isos
set email_normalized = lower(trim(email))
where email_normalized is null;

create unique index if not exists isos_email_normalized_uidx
  on public.isos (email_normalized)
  where email_normalized is not null;

alter table public.isos drop column if exists referral_link_active;
alter table public.isos
  add column referral_link_active boolean generated always as (
    agreement_on_file and status = 'active'
  ) stored;

update public.isos
set
  onboarding_step = 'done',
  onboarding_completed_at = coalesce(onboarding_completed_at, now()),
  paid_explainer_acked_at = coalesce(paid_explainer_acked_at, now())
where agreement_on_file and w9_on_file and ach_on_file;

create table if not exists public.iso_agreement_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  title text not null,
  body text not null,
  schedule_a jsonb not null default '{}'::jsonb,
  effective_at timestamptz not null default now(),
  retired_at timestamptz,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.iso_agreement_signatures (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  agreement_version_id uuid not null references public.iso_agreement_versions (id),
  rendered_sha256 text not null,
  typed_name text not null,
  signed_at timestamptz not null default now(),
  ip_address inet,
  user_agent text,
  consent_electronic boolean not null default false,
  document_path text,
  created_at timestamptz not null default now()
);

create index if not exists iso_agreement_signatures_iso_id_idx
  on public.iso_agreement_signatures (iso_id);

create table if not exists public.iso_w9_records (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null unique references public.isos (id) on delete cascade,
  legal_name text not null,
  business_name text,
  entity_type text not null,
  address_line1 text not null,
  city text not null,
  state char(2) not null,
  zip text not null,
  tin_kind text not null check (tin_kind in ('ssn', 'ein')),
  tin_encrypted text not null,
  tin_last4 char(4) not null,
  typed_signature text not null,
  certified boolean not null default false,
  document_path text,
  uploaded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.iso_payout_accounts (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null unique references public.isos (id) on delete cascade,
  bank_name text not null,
  routing_last4 char(4) not null,
  account_encrypted text not null,
  account_last4 char(4) not null,
  account_type text not null check (account_type in ('checking', 'savings')),
  ach_authorized boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_videos (
  slot text primary key,
  title text not null,
  url text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

insert into public.site_videos (slot, title, url)
values
  ('iso_welcome', 'ISO welcome', null),
  ('iso_how_paid', 'How you get paid', null),
  ('iso_submit_deal', 'How to submit a deal', null),
  ('merchant_welcome', 'Merchant welcome', null)
on conflict (slot) do nothing;

alter table public.iso_agreement_versions enable row level security;
alter table public.iso_agreement_signatures enable row level security;
alter table public.iso_w9_records enable row level security;
alter table public.iso_payout_accounts enable row level security;
alter table public.site_videos enable row level security;

create policy iso_agreement_versions_read_active
  on public.iso_agreement_versions for select
  using (active = true or public.current_app_role() = 'admin');

create policy iso_agreement_versions_admin_write
  on public.iso_agreement_versions for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_agreement_signatures_own_or_admin
  on public.iso_agreement_signatures for select
  using (iso_id = public.current_iso_id() or public.current_app_role() = 'admin');

create policy iso_w9_records_own_or_admin
  on public.iso_w9_records for select
  using (iso_id = public.current_iso_id() or public.current_app_role() = 'admin');

create policy iso_payout_accounts_own_or_admin
  on public.iso_payout_accounts for select
  using (iso_id = public.current_iso_id() or public.current_app_role() = 'admin');

create policy site_videos_read_all
  on public.site_videos for select
  using (true);

create policy site_videos_admin_write
  on public.site_videos for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

grant select on public.iso_agreement_versions to anon, authenticated;
grant select on public.iso_agreement_signatures to authenticated;
grant select on public.iso_w9_records to authenticated;
grant select on public.iso_payout_accounts to authenticated;
grant select on public.site_videos to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'iso-documents',
    'iso-documents',
    false,
    10485760,
    array['application/pdf']
  ),
  (
    'public-media',
    'public-media',
    true,
    524288000,
    array['video/mp4', 'video/webm']
  ),
  (
    'iso-deal-statements',
    'iso-deal-statements',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png']
  )
on conflict (id) do nothing;

create policy iso_documents_admin_all
  on storage.objects for all
  using (bucket_id = 'iso-documents' and public.current_app_role() = 'admin')
  with check (bucket_id = 'iso-documents' and public.current_app_role() = 'admin');

create policy iso_documents_iso_select_own
  on storage.objects for select
  using (
    bucket_id = 'iso-documents'
    and (storage.foldername(name))[1] = public.current_iso_id()::text
  );

create policy public_media_read
  on storage.objects for select
  using (bucket_id = 'public-media');

create policy public_media_admin_write
  on storage.objects for all
  using (bucket_id = 'public-media' and public.current_app_role() = 'admin')
  with check (bucket_id = 'public-media' and public.current_app_role() = 'admin');

create policy iso_deal_statements_admin_all
  on storage.objects for all
  using (bucket_id = 'iso-deal-statements' and public.current_app_role() = 'admin')
  with check (bucket_id = 'iso-deal-statements' and public.current_app_role() = 'admin');

create policy iso_deal_statements_iso_own
  on storage.objects for all
  using (
    bucket_id = 'iso-deal-statements'
    and (storage.foldername(name))[1] = public.current_iso_id()::text
  )
  with check (
    bucket_id = 'iso-deal-statements'
    and (storage.foldername(name))[1] = public.current_iso_id()::text
  );
