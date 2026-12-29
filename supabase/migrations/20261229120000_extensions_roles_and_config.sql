-- FinNova portal: extensions, roles, and configurable program settings.
-- Apply with the Supabase CLI (`supabase db push` or `supabase migration up`)
-- after linking a project. Do not run this against production from CI without
-- owner approval.

create extension if not exists "pgcrypto";

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('admin', 'staff', 'iso', 'merchant');
  end if;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  full_name text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.restricted_states (
  state_code char(2) primary key,
  reason text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.program_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

create table if not exists public.iso_tier_definitions (
  code text primary key,
  commission_rate numeric(6, 4) not null,
  founding_slot_limit integer,
  level_up_threshold numeric(14, 2),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.citadel_plan_tiers (
  code text primary key,
  label text not null,
  enrollment_fee numeric(12, 2) not null,
  monthly_fee numeric(12, 2) not null,
  pending_lawsuit boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.restricted_states (state_code, reason)
values
  ('WA', 'FinNova does not enroll merchants connected to Washington'),
  ('NJ', 'FinNova does not enroll merchants connected to New Jersey'),
  ('PA', 'FinNova does not enroll merchants connected to Pennsylvania')
on conflict (state_code) do nothing;

insert into public.program_settings (key, value, description)
values
  ('program_fee_rate', '0.22'::jsonb, 'Program fee as a fraction of enrolled debt'),
  ('weekly_fee_collection_rate', '0.33'::jsonb, 'Share of each cleared weekly payment applied to the program fee'),
  ('founding_iso_slot_limit', '20'::jsonb, 'Number of founding ISO slots')
on conflict (key) do nothing;

insert into public.iso_tier_definitions (
  code, commission_rate, founding_slot_limit, level_up_threshold, sort_order, notes
)
values
  ('founding', 0.2000, 20, null, 1, 'First 20 ISOs'),
  ('standard', 0.1500, null, null, 2, 'Default tier after founding slots are filled'),
  ('level_up', 0.2500, null, null, 3, 'Future level-up; threshold TBD and stored here when decided')
on conflict (code) do nothing;

insert into public.citadel_plan_tiers (
  code, label, enrollment_fee, monthly_fee, pending_lawsuit, sort_order
)
values
  ('standard', 'Citadel Business Legal Plan', 1200, 250, false, 1),
  ('pending_lawsuit_1', 'Citadel — pending lawsuit tier 1', 2000, 250, true, 2),
  ('pending_lawsuit_2', 'Citadel — pending lawsuit tier 2', 2500, 300, true, 3),
  ('pending_lawsuit_3', 'Citadel — pending lawsuit tier 3', 3000, 300, true, 4)
on conflict (code) do nothing;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();
