-- Core ISO, merchant, qualification, and plan tables.

create table if not exists public.isos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  legal_name text not null,
  email text not null,
  phone text,
  referral_code text not null unique,
  tier_code text not null references public.iso_tier_definitions (code),
  commission_rate numeric(6, 4) not null,
  agreement_on_file boolean not null default false,
  w9_on_file boolean not null default false,
  ach_on_file boolean not null default false,
  referral_link_active boolean generated always as (
    agreement_on_file and w9_on_file and ach_on_file
  ) stored,
  status text not null default 'pending',
  agreement_document_path text,
  w9_document_path text,
  ach_document_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists isos_referral_code_idx on public.isos (referral_code);
create index if not exists isos_profile_id_idx on public.isos (profile_id);

create table if not exists public.merchants (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  iso_id uuid references public.isos (id) on delete set null,
  referral_code_used text,
  legal_business_name text not null,
  dba_name text,
  ein text,
  business_phone text,
  business_email text,
  industry text,
  years_in_business numeric(6, 2),
  monthly_revenue numeric(14, 2),
  business_address_line1 text,
  business_address_line2 text,
  business_city text,
  business_state char(2),
  business_zip text,
  owner_first_name text,
  owner_last_name text,
  owner_email text,
  owner_phone text,
  owner_address_line1 text,
  owner_address_line2 text,
  owner_city text,
  owner_state char(2),
  owner_zip text,
  status text not null default 'started',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merchants_iso_id_idx on public.merchants (iso_id);
create index if not exists merchants_profile_id_idx on public.merchants (profile_id);
create index if not exists merchants_status_idx on public.merchants (status);

create table if not exists public.merchant_entities (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  legal_name text not null,
  dba_name text,
  ein text,
  entity_type text,
  state_of_formation char(2) not null,
  address_line1 text,
  address_line2 text,
  city text,
  state char(2) not null,
  zip text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merchant_entities_merchant_id_idx
  on public.merchant_entities (merchant_id);

create table if not exists public.merchant_bank_statement_addresses (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  entity_id uuid references public.merchant_entities (id) on delete set null,
  bank_name text not null,
  account_last4 char(4),
  address_line1 text not null,
  address_line2 text,
  city text not null,
  state char(2) not null,
  zip text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merchant_bank_statement_addresses_merchant_id_idx
  on public.merchant_bank_statement_addresses (merchant_id);

create table if not exists public.merchant_debts (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  entity_id uuid references public.merchant_entities (id) on delete set null,
  debt_type text not null check (debt_type in ('mca', 'loan', 'other')),
  funder_name text not null,
  current_balance numeric(14, 2) not null,
  weekly_payment numeric(14, 2) not null,
  related_entity_name text,
  original_amount numeric(14, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merchant_debts_merchant_id_idx
  on public.merchant_debts (merchant_id);

create table if not exists public.qualification_results (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  qualified boolean not null,
  decline_reason text,
  restricted_states_hit text[] not null default '{}',
  evaluated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists qualification_results_merchant_id_idx
  on public.qualification_results (merchant_id);

create table if not exists public.plan_cost_sheets (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  qualification_result_id uuid references public.qualification_results (id) on delete set null,
  enrolled_debt numeric(14, 2) not null,
  program_fee_rate numeric(6, 4) not null,
  program_fee_amount numeric(14, 2) not null,
  weekly_collection_rate numeric(6, 4) not null,
  weekly_payment_total numeric(14, 2) not null,
  weekly_fee_collection numeric(14, 2) not null,
  citadel_selected boolean not null default false,
  citadel_tier text references public.citadel_plan_tiers (code),
  citadel_enrollment_fee numeric(12, 2),
  citadel_monthly_fee numeric(12, 2),
  created_at timestamptz not null default now()
);

create index if not exists plan_cost_sheets_merchant_id_idx
  on public.plan_cost_sheets (merchant_id);

create trigger isos_set_updated_at
before update on public.isos
for each row execute function public.set_updated_at();

create trigger merchants_set_updated_at
before update on public.merchants
for each row execute function public.set_updated_at();

create trigger merchant_entities_set_updated_at
before update on public.merchant_entities
for each row execute function public.set_updated_at();

create trigger merchant_bank_statement_addresses_set_updated_at
before update on public.merchant_bank_statement_addresses
for each row execute function public.set_updated_at();

create trigger merchant_debts_set_updated_at
before update on public.merchant_debts
for each row execute function public.set_updated_at();

-- Assign founding vs standard tier from configurable slot limit.
create or replace function public.assign_iso_tier()
returns trigger
language plpgsql
as $$
declare
  founding_limit integer;
  founding_count integer;
  founding_rate numeric(6, 4);
  standard_rate numeric(6, 4);
begin
  if new.tier_code is not null and new.commission_rate is not null then
    return new;
  end if;

  select founding_slot_limit, commission_rate
    into founding_limit, founding_rate
  from public.iso_tier_definitions
  where code = 'founding' and is_active = true;

  select commission_rate
    into standard_rate
  from public.iso_tier_definitions
  where code = 'standard' and is_active = true;

  select count(*) into founding_count
  from public.isos
  where tier_code = 'founding';

  if founding_limit is not null and founding_count < founding_limit then
    new.tier_code := 'founding';
    new.commission_rate := founding_rate;
  else
    new.tier_code := 'standard';
    new.commission_rate := standard_rate;
  end if;

  return new;
end;
$$;

create trigger isos_assign_tier
before insert on public.isos
for each row execute function public.assign_iso_tier();
