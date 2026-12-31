-- Partner program, phase 1: what the partner sees.
--
-- Adds partner managers with round-robin assignment, where a partner came
-- from, the first-deal timestamp, the first-sign-in tour, partner <-> staff
-- messages, consent and notes on partner-submitted deals, a duplicate flag
-- for staff, saved client applications that can be finished on another
-- device, and a richer partner view of their own deals.

-- ---------------------------------------------------------------------------
-- Partner managers
-- ---------------------------------------------------------------------------
create table if not exists public.partner_managers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  display_name text not null,
  email text not null,
  phone text,
  rotation_order integer not null default 100,
  active boolean not null default true,
  last_assigned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.partner_managers enable row level security;

drop policy if exists partner_managers_staff_all on public.partner_managers;
create policy partner_managers_staff_all on public.partner_managers
  for all to authenticated
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

alter table public.isos
  add column if not exists manager_id uuid references public.partner_managers (id) on delete set null,
  add column if not exists signup_source text,
  add column if not exists signup_source_detail text,
  add column if not exists first_deal_at timestamptz,
  add column if not exists tour_seen_at timestamptz;

create index if not exists isos_manager_id_idx on public.isos (manager_id);

-- A partner may read the one manager row that is theirs.
drop policy if exists partner_managers_iso_select on public.partner_managers;
create policy partner_managers_iso_select on public.partner_managers
  for select to authenticated
  using (id = (select i.manager_id from public.isos i where i.id = public.current_iso_id()));

-- Round robin: the active manager who has waited longest gets the next partner.
create or replace function public.assign_partner_manager(target_iso uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen uuid;
begin
  select id into chosen
  from public.partner_managers
  where active
  order by last_assigned_at nulls first, rotation_order, created_at
  limit 1
  for update skip locked;
  if chosen is null then
    return null;
  end if;
  update public.partner_managers
     set last_assigned_at = now(), updated_at = now()
   where id = chosen;
  perform set_config('finnova.system_write', 'on', true);
  update public.isos
     set manager_id = chosen
   where id = target_iso and manager_id is null;
  perform set_config('finnova.system_write', '', true);
  return chosen;
end;
$$;

revoke execute on function public.assign_partner_manager(uuid) from public, anon, authenticated;
grant execute on function public.assign_partner_manager(uuid) to service_role;

-- Partners cannot move themselves to another manager or edit the first-deal date.
create or replace function public.protect_iso_privileges()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- System triggers (first-deal stamp, manager rotation) mark their own
  -- writes for this transaction so the guard lets them through.
  if auth.uid() is not null
     and coalesce(current_setting('finnova.system_write', true), '') <> 'on'
     and coalesce(public.current_app_role()::text, '') <> 'admin'
     and (
       new.tier_code is distinct from old.tier_code
       or new.commission_rate is distinct from old.commission_rate
       or new.agreement_on_file is distinct from old.agreement_on_file
       or new.w9_on_file is distinct from old.w9_on_file
       or new.ach_on_file is distinct from old.ach_on_file
       or new.status is distinct from old.status
       or new.profile_id is distinct from old.profile_id
       or new.referral_code is distinct from old.referral_code
       or new.manager_id is distinct from old.manager_id
       or new.first_deal_at is distinct from old.first_deal_at
     ) then
    raise exception 'ISO tier, rate, verification, and attribution fields are admin-only';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Deals submitted by a partner
-- ---------------------------------------------------------------------------
alter table public.merchants
  add column if not exists contact_consent_at timestamptz,
  add column if not exists iso_estimated_debt numeric(14, 2),
  add column if not exists iso_notes text,
  add column if not exists duplicate_flagged_at timestamptz;

create index if not exists merchants_iso_id_created_at_idx on public.merchants (iso_id, created_at desc);

-- The first deal a partner sends, however it arrives, stamps the partner record.
create or replace function public.stamp_iso_first_deal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.iso_id is not null then
    perform set_config('finnova.system_write', 'on', true);
    update public.isos
       set first_deal_at = coalesce(first_deal_at, now())
     where id = new.iso_id;
    perform set_config('finnova.system_write', '', true);
  end if;
  return new;
end;
$$;

drop trigger if exists merchants_stamp_iso_first_deal on public.merchants;
create trigger merchants_stamp_iso_first_deal
after insert or update of iso_id on public.merchants
for each row execute function public.stamp_iso_first_deal();

-- What a partner may see about each of their own deals. Same safe columns as
-- before, plus the stage as the partner should read it, timing, and a
-- decline reason code. Still SECURITY DEFINER for the reason noted in
-- 20261229145452_prelaunch_hardening.sql.
create or replace view public.iso_merchant_summaries
with (security_barrier = true) as
select
  m.id,
  m.legal_business_name as business_name,
  case
    when m.status = 'declined' then 'declined'
    when m.status = 'started' then 'started'
    when m.status in ('qualified', 'qualified_override', 'needs_review')
         and m.enrollment_status = 'qualified' then 'qualified'
    else m.enrollment_status
  end as stage,
  coalesce((
    select sum(d.current_balance) from public.merchant_debts d where d.merchant_id = m.id
  ), 0) as enrolled_debt,
  (
    select p.program_fee_amount
    from public.plan_cost_sheets p
    where p.merchant_id = m.id
    order by p.created_at desc
    limit 1
  ) as program_fee,
  m.status,
  m.enrollment_status,
  m.created_at,
  m.updated_at,
  m.iso_estimated_debt,
  m.duplicate_flagged_at,
  (
    select q.decline_reason
    from public.qualification_results q
    where q.merchant_id = m.id and q.qualified = false
    order by q.evaluated_at desc
    limit 1
  ) as decline_reason
from public.merchants m
where m.iso_id = public.current_iso_id();

revoke all on public.iso_merchant_summaries from public, anon, authenticated;
grant select on public.iso_merchant_summaries to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Messages between a partner and the FinNova team
-- ---------------------------------------------------------------------------
create or replace function public.iso_owns_merchant(target_merchant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.merchants m
    where m.id = target_merchant and m.iso_id = public.current_iso_id()
  );
$$;

revoke execute on function public.iso_owns_merchant(uuid) from public, anon;
grant execute on function public.iso_owns_merchant(uuid) to authenticated, service_role;

create table if not exists public.iso_messages (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  merchant_id uuid references public.merchants (id) on delete set null,
  sender_role text not null check (sender_role in ('iso', 'staff')),
  sender_profile_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_by_iso_at timestamptz,
  read_by_staff_at timestamptz
);

create index if not exists iso_messages_iso_id_created_at_idx on public.iso_messages (iso_id, created_at desc);
create index if not exists iso_messages_merchant_id_idx on public.iso_messages (merchant_id);

alter table public.iso_messages enable row level security;

drop policy if exists iso_messages_staff_all on public.iso_messages;
create policy iso_messages_staff_all on public.iso_messages
  for all to authenticated
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

drop policy if exists iso_messages_iso_select on public.iso_messages;
create policy iso_messages_iso_select on public.iso_messages
  for select to authenticated
  using (iso_id = public.current_iso_id());

drop policy if exists iso_messages_iso_insert on public.iso_messages;
create policy iso_messages_iso_insert on public.iso_messages
  for insert to authenticated
  with check (
    iso_id = public.current_iso_id()
    and sender_role = 'iso'
    and sender_profile_id = auth.uid()
    and (merchant_id is null or public.iso_owns_merchant(merchant_id))
  );

-- ---------------------------------------------------------------------------
-- Saved client applications (finish on another device, partner keeps credit)
-- ---------------------------------------------------------------------------
create table if not exists public.qualification_drafts (
  id uuid primary key default gen_random_uuid(),
  resume_code text not null unique,
  email_normalized text,
  referral_code text,
  iso_id uuid references public.isos (id) on delete set null,
  payload_encrypted text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  completed_merchant_id uuid references public.merchants (id) on delete set null
);

create index if not exists qualification_drafts_email_idx on public.qualification_drafts (email_normalized);

-- Service role only: no policies, so no client can read a draft.
alter table public.qualification_drafts enable row level security;

-- Partners have a tour, nothing else new to the audit trigger: isos is already audited.

-- ---------------------------------------------------------------------------
-- Partners may attach bank statements, a debt schedule, or a note to a deal
-- that is theirs. Reads stay closed: the partner only sees their own uploads
-- through the server, never client ID documents.
-- ---------------------------------------------------------------------------
drop policy if exists documents_iso_insert on public.documents;
create policy documents_iso_insert
  on public.documents for insert
  with check (
    iso_id = public.current_iso_id()
    and (
      merchant_id is null
      or (
        public.iso_owns_merchant(merchant_id)
        and document_type in ('bank_statements', 'debt_schedule', 'other')
      )
    )
  );
