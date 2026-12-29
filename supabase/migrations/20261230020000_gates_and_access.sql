-- Chunk 1: state gate, fee gate, roles, MFA, settings history, audit, consent.
-- Repo only. Do not apply to the hosted database from this change.

-- ---------------------------------------------------------------------------
-- State program rules: every state starts in review. WA/NJ/PA stay blocked.
-- ---------------------------------------------------------------------------

alter table public.state_program_rules
  add column if not exists status text,
  add column if not exists allowed_fee_method text,
  add column if not exists license_notes text,
  add column if not exists effective_date date,
  add column if not exists fee_collection_enabled boolean not null default false;

update public.state_program_rules
set
  status = case when allowed then 'needs_review' else 'blocked' end,
  allowed_fee_method = coalesce(allowed_fee_method, 'weekly_share'),
  license_notes = coalesce(license_notes, notes),
  effective_date = coalesce(effective_date, current_date),
  fee_collection_enabled = false
where status is null;

insert into public.state_program_rules (
  state_code, allowed, status, allowed_fee_method, license_notes, notes, effective_date, fee_collection_enabled
)
select
  code,
  false,
  case when code in ('WA', 'NJ', 'PA') then 'blocked' else 'needs_review' end,
  'weekly_share',
  case
    when code in ('WA', 'NJ', 'PA') then 'Hard-blocked. No override.'
    else 'Awaiting state approval before any agreement or enrollment past the cost sheet.'
  end,
  case
    when code in ('WA', 'NJ', 'PA') then 'Hard-blocked. No override.'
    else 'Awaiting state approval.'
  end,
  current_date,
  false
from unnest(array[
  'AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM',
  'NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA',
  'WV','WI','WY'
]) as code
on conflict (state_code) do update
set
  status = case
    when public.state_program_rules.state_code in ('WA', 'NJ', 'PA') then 'blocked'
    else coalesce(public.state_program_rules.status, 'needs_review')
  end,
  allowed = case
    when public.state_program_rules.state_code in ('WA', 'NJ', 'PA') then false
    else public.state_program_rules.allowed
  end,
  fee_collection_enabled = coalesce(public.state_program_rules.fee_collection_enabled, false),
  allowed_fee_method = coalesce(public.state_program_rules.allowed_fee_method, 'weekly_share'),
  effective_date = coalesce(public.state_program_rules.effective_date, current_date);

alter table public.state_program_rules
  alter column status set default 'needs_review',
  alter column status set not null,
  alter column allowed_fee_method set default 'weekly_share',
  alter column effective_date set default current_date;

alter table public.state_program_rules
  drop constraint if exists state_program_rules_status_check;
alter table public.state_program_rules
  add constraint state_program_rules_status_check
  check (status in ('approved', 'blocked', 'needs_review'));

alter table public.state_program_rules
  drop constraint if exists state_program_rules_fee_method_check;
alter table public.state_program_rules
  add constraint state_program_rules_fee_method_check
  check (allowed_fee_method in ('weekly_share', 'post_settlement'));

alter table public.state_program_rules
  drop constraint if exists state_program_rules_blocked_lock;
alter table public.state_program_rules
  add constraint state_program_rules_blocked_lock
  check (
    state_code not in ('WA', 'NJ', 'PA')
    or (status = 'blocked' and allowed = false and fee_collection_enabled = false)
  );

create or replace function public.sync_state_rule_allowed()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.state_code in ('WA', 'NJ', 'PA') then
    if tg_op = 'UPDATE' and (
      new.status is distinct from 'blocked'
      or new.allowed
      or new.fee_collection_enabled
    ) then
      raise exception 'WA, NJ, and PA cannot be overridden';
    end if;
    new.status := 'blocked';
    new.allowed := false;
    new.fee_collection_enabled := false;
  else
    new.allowed := (new.status = 'approved');
  end if;
  if new.fee_collection_enabled and new.status is distinct from 'approved' then
    raise exception 'fee collection requires an approved state';
  end if;
  return new;
end;
$$;

drop trigger if exists state_program_rules_sync_allowed on public.state_program_rules;
create trigger state_program_rules_sync_allowed
before insert or update on public.state_program_rules
for each row execute function public.sync_state_rule_allowed();

create table if not exists public.fee_gate_approvals (
  id uuid primary key default gen_random_uuid(),
  state_code char(2) not null references public.state_program_rules (state_code),
  attorney_name text not null,
  approved_on date not null,
  document_path text not null,
  recorded_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint fee_gate_approvals_attorney_present check (length(trim(attorney_name)) > 0),
  constraint fee_gate_approvals_document_present check (length(trim(document_path)) > 0)
);

create or replace function public.enforce_fee_gate_approval()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.fee_collection_enabled
     and not exists (
       select 1
       from public.fee_gate_approvals
       where state_code = new.state_code
         and length(trim(attorney_name)) > 0
         and approved_on is not null
         and length(trim(document_path)) > 0
     ) then
    raise exception 'fee collection requires attorney name, approval date, and an uploaded approval document';
  end if;
  if auth.uid() is not null
     and coalesce(public.current_app_role()::text, '') <> 'admin'
     and (
       tg_op = 'INSERT'
       or new.status is distinct from old.status
       or new.fee_collection_enabled is distinct from old.fee_collection_enabled
       or new.allowed is distinct from old.allowed
     ) then
    raise exception 'state gates are admin-only';
  end if;
  return new;
end;
$$;

drop trigger if exists state_program_rules_fee_gate on public.state_program_rules;
create trigger state_program_rules_fee_gate
before insert or update on public.state_program_rules
for each row execute function public.enforce_fee_gate_approval();

alter table public.merchants
  add column if not exists state_gate_status text not null default 'clear',
  add column if not exists assigned_attorney_id uuid references public.profiles (id);

alter table public.merchants
  drop constraint if exists merchants_state_gate_status_check;
alter table public.merchants
  add constraint merchants_state_gate_status_check
  check (state_gate_status in ('clear', 'awaiting_state_approval', 'blocked'));

alter table public.isos
  add column if not exists team_lead_profile_id uuid references public.profiles (id);

alter table public.legal_events
  add column if not exists deadline_confirmed_at timestamptz,
  add column if not exists deadline_confirmed_by uuid references public.profiles (id),
  add column if not exists letter_approval_status text not null default 'placeholder';

create or replace function public.state_status(code text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select status from public.state_program_rules where state_code = upper(code);
$$;

create or replace function public.merchant_states_approved(target_merchant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.merchants m
    where m.id = target_merchant
      and public.state_status(m.business_state) = 'approved'
      and public.state_status(m.owner_state) = 'approved'
  );
$$;

create or replace function public.enforce_state_gate_on_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  merchant uuid;
begin
  merchant := new.merchant_id;
  if not public.merchant_states_approved(merchant) then
    raise exception 'enrollment cannot advance past the cost sheet until the business and owner states are approved';
  end if;
  return new;
end;
$$;

drop trigger if exists step_completions_state_gate on public.step_completions;
create trigger step_completions_state_gate
before insert on public.step_completions
for each row execute function public.enforce_state_gate_on_enrollment();

drop trigger if exists esign_packets_state_gate on public.esign_packets;
create trigger esign_packets_state_gate
before insert on public.esign_packets
for each row execute function public.enforce_state_gate_on_enrollment();

create or replace function public.refresh_merchant_state_gate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  business text;
  owner text;
begin
  business := public.state_status(new.business_state);
  owner := public.state_status(new.owner_state);
  if business = 'blocked' or owner = 'blocked' then
    new.state_gate_status := 'blocked';
  elsif business = 'approved' and owner = 'approved' then
    new.state_gate_status := 'clear';
  else
    new.state_gate_status := 'awaiting_state_approval';
  end if;
  return new;
end;
$$;

drop trigger if exists merchants_state_gate on public.merchants;
create trigger merchants_state_gate
before insert or update of business_state, owner_state on public.merchants
for each row execute function public.refresh_merchant_state_gate();

update public.merchants
set business_state = business_state;

-- ---------------------------------------------------------------------------
-- Settings history
-- ---------------------------------------------------------------------------

alter table public.program_setting_versions
  add column if not exists effective_date date not null default current_date;

insert into public.program_settings (key, value, description)
values
  ('cancellation_window_business_days', '5'::jsonb, 'Business days in the cancellation window after signing.'),
  ('fee_collection_method', '"weekly_share"'::jsonb, 'Default weekly share. post_settlement is available and is not the default.'),
  ('staff_idle_minutes', '30'::jsonb, 'Staff sessions log out after this many idle minutes.'),
  ('consent_text_version', '"draft-2026-12-29"'::jsonb, 'Version stamp stored with call and text consent.'),
  ('enrollment_sequence', '"sales_close_disclosures_verbal_yes_signer_zoom_esign_reliant_citadel_docs_weekly_draw"'::jsonb, 'Wire-before-signing is removed. First payment is the first scheduled Reliant deposit after signing.')
on conflict (key) do update
set value = excluded.value, description = excluded.description, updated_at = now();

-- ---------------------------------------------------------------------------
-- Consent and do-not-contact
-- ---------------------------------------------------------------------------

create table if not exists public.contact_consents (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references public.merchants (id),
  email text,
  phone text,
  call_consent boolean not null default false,
  text_consent boolean not null default false,
  consent_version text not null,
  consented_at timestamptz not null default now(),
  ip_address inet,
  user_agent text,
  opted_out_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.do_not_contact (
  id uuid primary key default gen_random_uuid(),
  email text,
  phone text,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint do_not_contact_identity check (email is not null or phone is not null)
);

create unique index if not exists do_not_contact_email_idx
  on public.do_not_contact (lower(email))
  where email is not null;
create unique index if not exists do_not_contact_phone_idx
  on public.do_not_contact (phone)
  where phone is not null;

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  business_name text,
  preferred_times text not null,
  notes text,
  call_consent boolean not null default false,
  text_consent boolean not null default false,
  consent_version text,
  ip_address inet,
  created_at timestamptz not null default now()
);

create or replace function public.contact_is_blocked(target_email text, target_phone text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.do_not_contact d
    where (target_email is not null and lower(d.email) = lower(target_email))
       or (target_phone is not null and d.phone = target_phone)
  )
  or exists (
    select 1
    from public.contact_consents c
    where c.opted_out_at is not null
      and (
        (target_email is not null and lower(c.email) = lower(target_email))
        or (target_phone is not null and c.phone = target_phone)
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- MFA helpers. Staff-only access requires aal2. Own profile stays readable.
-- ---------------------------------------------------------------------------

create or replace function public.staff_mfa_ok()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is null
    or coalesce(public.current_app_role()::text, '') not in (
      'admin', 'staff', 'compliance', 'negotiator', 'attorney', 'team_lead'
    )
    or coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function public.is_team_lead()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_app_role() = 'team_lead' and public.staff_mfa_ok();
$$;

create or replace function public.is_attorney()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_app_role() = 'attorney' and public.staff_mfa_ok();
$$;

create or replace function public.attorney_assigned_to(target_merchant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_attorney()
    and exists (
      select 1 from public.merchants
      where id = target_merchant and assigned_attorney_id = auth.uid()
    );
$$;

-- ---------------------------------------------------------------------------
-- Audit: actor, before/after, EIN masked
-- ---------------------------------------------------------------------------

create or replace function public.mask_audit_json(data jsonb)
returns jsonb
language plpgsql
immutable
as $$
begin
  if data is null then
    return null;
  end if;
  if data ? 'ein' then
    data := jsonb_set(data, '{ein}', '"***"'::jsonb);
  end if;
  if data ? 'ein_normalized' then
    data := jsonb_set(data, '{ein_normalized}', '"***"'::jsonb);
  end if;
  return data;
end;
$$;

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid;
  role_name text;
  rec_id text;
  payload jsonb;
begin
  actor := auth.uid();
  if actor is null then
    begin
      actor := nullif(current_setting('finnova.actor_id', true), '')::uuid;
    exception when others then
      actor := null;
    end;
  end if;
  select role::text into role_name from public.profiles where id = actor;
  if role_name is null and actor is not null then
    role_name := 'service';
  end if;

  if tg_op = 'DELETE' then
    payload := to_jsonb(old);
  else
    payload := to_jsonb(new);
  end if;
  rec_id := coalesce(payload->>'id', payload->>'state_code', payload->>'key', payload->>'setting_key');

  if tg_op = 'DELETE' then
    insert into public.audit_logs (
      actor_id, actor_role, action, table_name, record_id, old_data, new_data
    ) values (
      actor, role_name, tg_table_name || '.delete', tg_table_name, rec_id,
      public.mask_audit_json(payload), null
    );
    return old;
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs (
      actor_id, actor_role, action, table_name, record_id, old_data, new_data
    ) values (
      actor, role_name, tg_table_name || '.update', tg_table_name, rec_id,
      public.mask_audit_json(to_jsonb(old)), public.mask_audit_json(payload)
    );
    return new;
  else
    insert into public.audit_logs (
      actor_id, actor_role, action, table_name, record_id, old_data, new_data
    ) values (
      actor, role_name, tg_table_name || '.insert', tg_table_name, rec_id,
      null, public.mask_audit_json(payload)
    );
    return new;
  end if;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'wire_records',
    'legal_events',
    'cancellation_requests',
    'program_settings',
    'program_setting_versions',
    'state_program_rules',
    'fee_gate_approvals',
    'contact_consents',
    'do_not_contact'
  ]
  loop
    execute format('drop trigger if exists audit_%I on public.%I', tbl, tbl);
    execute format(
      'create trigger audit_%I after insert or update or delete on public.%I for each row execute function public.audit_row_change()',
      tbl, tbl
    );
  end loop;
end
$$;

-- Role changes are profile updates; the profiles trigger records before/after.

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.fee_gate_approvals enable row level security;
alter table public.contact_consents enable row level security;
alter table public.do_not_contact enable row level security;
alter table public.booking_requests enable row level security;

create policy fee_gate_approvals_admin_all
  on public.fee_gate_approvals for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy contact_consents_staff_select
  on public.contact_consents for select
  using (public.current_app_role() in ('admin', 'staff', 'compliance'));

create policy do_not_contact_staff_all
  on public.do_not_contact for all
  using (public.current_app_role() in ('admin', 'compliance'))
  with check (public.current_app_role() in ('admin', 'compliance'));

create policy booking_requests_admin_select
  on public.booking_requests for select
  using (public.current_app_role() in ('admin', 'staff'));

create policy merchants_team_lead_select
  on public.merchants for select
  using (public.is_team_lead());

create policy merchant_debts_team_lead_select
  on public.merchant_debts for select
  using (public.is_team_lead());

create policy merchant_tasks_team_lead_all
  on public.merchant_tasks for all
  using (public.is_team_lead())
  with check (public.is_team_lead());

create policy step_completions_team_lead_select
  on public.step_completions for select
  using (public.is_team_lead());

create policy commission_ledger_team_lead_select
  on public.commission_ledger for select
  using (
    public.is_team_lead()
    and exists (
      select 1 from public.isos
      where isos.id = commission_ledger.iso_id
        and isos.team_lead_profile_id = auth.uid()
    )
  );

create policy merchants_attorney_select
  on public.merchants for select
  using (public.attorney_assigned_to(id));

create policy legal_events_attorney_select
  on public.legal_events for select
  using (public.attorney_assigned_to(merchant_id));

create policy legal_events_attorney_update
  on public.legal_events for update
  using (public.attorney_assigned_to(merchant_id))
  with check (public.attorney_assigned_to(merchant_id));

-- Team leads and attorneys must not read program settings or state rules.
drop policy if exists program_settings_read on public.program_settings;
create policy program_settings_read
  on public.program_settings for select
  to authenticated
  using (coalesce(public.current_app_role()::text, '') not in ('attorney', 'team_lead'));

drop policy if exists state_program_rules_read on public.state_program_rules;
create policy state_program_rules_read
  on public.state_program_rules for select
  to authenticated
  using (coalesce(public.current_app_role()::text, '') not in ('attorney', 'team_lead'));

drop policy if exists program_setting_versions_read on public.program_setting_versions;
create policy program_setting_versions_read
  on public.program_setting_versions for select
  to authenticated
  using (public.current_app_role() = 'admin');

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'merchants',
    'merchant_debts',
    'merchant_entities',
    'merchant_bank_statement_addresses',
    'merchant_tasks',
    'merchant_notes',
    'step_completions',
    'weekly_payments',
    'wire_records',
    'legal_events',
    'cancellation_requests',
    'program_settings',
    'program_setting_versions',
    'state_program_rules',
    'fee_gate_approvals',
    'commission_ledger',
    'audit_logs',
    'documents',
    'contact_consents',
    'do_not_contact',
    'booking_requests',
    'isos'
  ]
  loop
    execute format('drop policy if exists staff_mfa_required on public.%I', tbl);
    execute format(
      'create policy staff_mfa_required on public.%I as restrictive for all to authenticated using (public.staff_mfa_ok()) with check (public.staff_mfa_ok())',
      tbl
    );
  end loop;
end
$$;

drop policy if exists profiles_own_or_mfa on public.profiles;
create policy profiles_own_or_mfa
  on public.profiles
  as restrictive
  for all
  to authenticated
  using (id = (select auth.uid()) or public.staff_mfa_ok())
  with check (id = (select auth.uid()) or public.staff_mfa_ok());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fee-approvals',
  'fee-approvals',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

create policy fee_approvals_admin_read
  on storage.objects for select
  using (bucket_id = 'fee-approvals' and public.current_app_role() = 'admin');

create policy fee_approvals_admin_insert
  on storage.objects for insert
  with check (bucket_id = 'fee-approvals' and public.current_app_role() = 'admin');

revoke delete on public.fee_gate_approvals, public.contact_consents, public.do_not_contact from authenticated, anon;
revoke execute on function public.sync_state_rule_allowed() from public, anon, authenticated;
revoke execute on function public.enforce_fee_gate_approval() from public, anon, authenticated;
revoke execute on function public.enforce_state_gate_on_enrollment() from public, anon, authenticated;
revoke execute on function public.refresh_merchant_state_gate() from public, anon, authenticated;
revoke execute on function public.mask_audit_json(jsonb) from public, anon, authenticated;

grant execute on function public.staff_mfa_ok() to authenticated;
grant execute on function public.is_team_lead() to authenticated;
grant execute on function public.is_attorney() to authenticated;
grant execute on function public.attorney_assigned_to(uuid) to authenticated;
grant execute on function public.merchant_states_approved(uuid) to authenticated;
grant execute on function public.state_status(text) to authenticated;
grant execute on function public.contact_is_blocked(text, text) to authenticated;
