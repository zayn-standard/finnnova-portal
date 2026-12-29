-- Strict qualification box: configurable minimum debt, identity lock after
-- decline, and admin-only overrides with a written reason.

insert into public.program_settings (key, value, description)
values
  (
    'minimum_enrolled_debt',
    '50000'::jsonb,
    'Minimum total enrolled unsecured business debt required to qualify'
  )
on conflict (key) do nothing;

alter table public.merchants
  add column if not exists ein_normalized text,
  add column if not exists business_email_normalized text,
  add column if not exists owner_email_normalized text,
  add column if not exists owner_key text;

create index if not exists merchants_ein_normalized_idx
  on public.merchants (ein_normalized);
create index if not exists merchants_business_email_normalized_idx
  on public.merchants (business_email_normalized);
create index if not exists merchants_owner_email_normalized_idx
  on public.merchants (owner_email_normalized);
create index if not exists merchants_owner_key_idx
  on public.merchants (owner_key);

alter table public.qualification_results
  add column if not exists decline_reasons text[] not null default '{}',
  add column if not exists enrolled_debt_total numeric(14, 2),
  add column if not exists minimum_enrolled_debt numeric(14, 2);

create table if not exists public.qualification_overrides (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  qualification_result_id uuid not null references public.qualification_results (id) on delete cascade,
  admin_profile_id uuid references public.profiles (id),
  admin_actor text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint qualification_overrides_reason_length
    check (char_length(trim(reason)) >= 12)
);

create index if not exists qualification_overrides_merchant_id_idx
  on public.qualification_overrides (merchant_id);

create or replace function public.prevent_qualification_override_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'qualification_overrides is append-only';
end;
$$;

drop trigger if exists qualification_overrides_no_update on public.qualification_overrides;
create trigger qualification_overrides_no_update
before update on public.qualification_overrides
for each row execute function public.prevent_qualification_override_mutation();

drop trigger if exists qualification_overrides_no_delete on public.qualification_overrides;
create trigger qualification_overrides_no_delete
before delete on public.qualification_overrides
for each row execute function public.prevent_qualification_override_mutation();

revoke update, delete, truncate on public.qualification_overrides from public, anon, authenticated;

alter table public.qualification_overrides enable row level security;

create policy qualification_overrides_admin_insert
  on public.qualification_overrides for insert
  with check (public.current_app_role() = 'admin');

create policy qualification_overrides_staff_select
  on public.qualification_overrides for select
  using (public.is_staff_or_admin());

drop trigger if exists audit_qualification_overrides on public.qualification_overrides;
create trigger audit_qualification_overrides
after insert or update or delete on public.qualification_overrides
for each row execute function public.audit_row_change();

-- A declined merchant cannot be flipped to qualified except through an override row.
create or replace function public.enforce_qualification_lock()
returns trigger
language plpgsql
as $$
begin
  if old.qualified = false and new.qualified = true then
    if not exists (
      select 1
      from public.qualification_overrides o
      where o.qualification_result_id = new.id
    ) then
      raise exception 'declined qualification is locked; admin override required';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists qualification_results_lock on public.qualification_results;
create trigger qualification_results_lock
before update on public.qualification_results
for each row execute function public.enforce_qualification_lock();
