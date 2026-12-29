-- Phase 3 security: privilege guards, role-matrix RLS, fixed search_path, execute grants.

alter function public.set_updated_at() set search_path = public;
alter function public.assign_iso_tier() set search_path = public;
alter function public.prevent_audit_log_mutation() set search_path = public;
alter function public.prevent_qualification_override_mutation() set search_path = public;
alter function public.enforce_qualification_lock() set search_path = public;
alter function public.prevent_append_only_mutation() set search_path = public;
alter function public.audit_row_change() set search_path = public;
alter function public.handle_new_user() set search_path = public;
alter function public.current_app_role() set search_path = public;
alter function public.is_staff_or_admin() set search_path = public;
alter function public.current_iso_id() set search_path = public;
alter function public.current_merchant_id() set search_path = public;

revoke execute on function public.audit_row_change() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.assign_iso_tier() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.prevent_audit_log_mutation() from public, anon, authenticated;
revoke execute on function public.prevent_qualification_override_mutation() from public, anon, authenticated;
revoke execute on function public.enforce_qualification_lock() from public, anon, authenticated;
revoke execute on function public.prevent_append_only_mutation() from public, anon, authenticated;

create or replace function public.is_compliance_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'compliance')
  );
$$;

create or replace function public.is_negotiator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'negotiator'
  );
$$;

create or replace function public.negotiator_assigned_to(target_merchant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_negotiator() and exists (
    select 1 from public.merchants m
    where m.id = target_merchant
      and m.assigned_negotiator_id = auth.uid()
  );
$$;

grant execute on function public.is_compliance_or_admin() to authenticated;
grant execute on function public.is_negotiator() to authenticated;
grant execute on function public.negotiator_assigned_to(uuid) to authenticated;

create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and new.role is distinct from old.role
     and coalesce(public.current_app_role()::text, '') <> 'admin' then
    raise exception 'role changes are admin-only';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
before update on public.profiles
for each row execute function public.protect_profile_privileges();

create or replace function public.protect_iso_privileges()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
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
     ) then
    raise exception 'ISO tier, rate, verification, and attribution fields are admin-only';
  end if;
  return new;
end;
$$;

drop trigger if exists isos_protect_privileges on public.isos;
create trigger isos_protect_privileges
before update on public.isos
for each row execute function public.protect_iso_privileges();

create or replace function public.protect_merchant_attribution()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and coalesce(public.current_app_role()::text, '') <> 'admin'
     and (
       new.iso_id is distinct from old.iso_id
       or new.referral_code_used is distinct from old.referral_code_used
       or new.profile_id is distinct from old.profile_id
     ) then
    raise exception 'merchant attribution is admin-only';
  end if;
  if auth.uid() is not null
     and public.current_app_role()::text = 'merchant'
     and (
       new.enrollment_status is distinct from old.enrollment_status
       or new.assigned_negotiator_id is distinct from old.assigned_negotiator_id
       or new.legal_hold is distinct from old.legal_hold
     ) then
    raise exception 'merchants cannot change enrollment status, assignment, or legal hold';
  end if;
  return new;
end;
$$;

drop trigger if exists merchants_protect_attribution on public.merchants;
create trigger merchants_protect_attribution
before update on public.merchants
for each row execute function public.protect_merchant_attribution();

create or replace function public.prevent_client_hard_delete()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception '% cannot be hard-deleted; archive or close the record', tg_table_name;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'merchants', 'merchant_entities', 'merchant_debts', 'isos',
    'weekly_payments', 'documents', 'settlement_offers', 'complaints'
  ]
  loop
    execute format('drop trigger if exists prevent_hard_delete_%I on public.%I', tbl, tbl);
    execute format(
      'create trigger prevent_hard_delete_%I before delete on public.%I for each row execute function public.prevent_client_hard_delete()',
      tbl, tbl
    );
  end loop;
end
$$;

drop trigger if exists disclosure_acceptances_append_only on public.disclosure_acceptances;
create trigger disclosure_acceptances_append_only
before update or delete on public.disclosure_acceptances
for each row execute function public.prevent_append_only_mutation();

-- ISO summary: safe columns only. View owner bypasses RLS and filters to the current ISO.
create or replace view public.iso_merchant_summaries
with (security_barrier = true) as
select
  m.id,
  m.legal_business_name as business_name,
  m.enrollment_status as stage,
  coalesce((
    select sum(d.current_balance) from public.merchant_debts d where d.merchant_id = m.id
  ), 0) as enrolled_debt,
  (
    select p.program_fee_amount
    from public.plan_cost_sheets p
    where p.merchant_id = m.id
    order by p.created_at desc
    limit 1
  ) as program_fee
from public.merchants m
where m.iso_id = public.current_iso_id();

grant select on public.iso_merchant_summaries to authenticated;

-- Replace over-broad policies.
drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_contact
  on public.profiles for update
  using (id = auth.uid() or public.current_app_role() = 'admin')
  with check (id = auth.uid() or public.current_app_role() = 'admin');

drop policy if exists isos_self_update on public.isos;
create policy isos_self_update_contact
  on public.isos for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

drop policy if exists merchants_self_update on public.merchants;
create policy merchants_self_update_intake
  on public.merchants for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

drop policy if exists merchants_iso_select on public.merchants;
drop policy if exists merchant_entities_iso_select on public.merchant_entities;
drop policy if exists merchant_bank_iso_select on public.merchant_bank_statement_addresses;
drop policy if exists merchant_debts_iso_select on public.merchant_debts;
drop policy if exists qualification_results_iso_select on public.qualification_results;
drop policy if exists plan_cost_sheets_iso_select on public.plan_cost_sheets;
drop policy if exists disclosure_acceptances_iso_select on public.disclosure_acceptances;
drop policy if exists verbal_yes_iso_select on public.verbal_yes_records;
drop policy if exists step_completions_iso_select on public.step_completions;

drop policy if exists merchant_tasks_merchant_select on public.merchant_tasks;
drop policy if exists merchant_alerts_merchant_select on public.merchant_alerts;

drop policy if exists disclosure_acceptances_staff_all on public.disclosure_acceptances;
create policy disclosure_acceptances_staff_select
  on public.disclosure_acceptances for select
  using (public.is_staff_or_admin() or public.is_compliance_or_admin());
create policy disclosure_acceptances_merchant_insert_only
  on public.disclosure_acceptances for insert
  with check (merchant_id = public.current_merchant_id());
-- Phase 2 already added disclosure_acceptances_merchant_insert; keep one merchant insert path.
drop policy if exists disclosure_acceptances_merchant_insert on public.disclosure_acceptances;

drop policy if exists disclosure_versions_staff_write on public.disclosure_versions;
create policy disclosure_versions_admin_write
  on public.disclosure_versions for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists esign_packets_staff_all on public.esign_packets;
create policy esign_packets_staff_select
  on public.esign_packets for select
  using (public.is_staff_or_admin() or public.is_compliance_or_admin());
create policy esign_packets_staff_insert
  on public.esign_packets for insert
  with check (public.is_staff_or_admin());
create policy esign_packets_merchant_complete
  on public.esign_packets for update
  using (merchant_id = public.current_merchant_id())
  with check (merchant_id = public.current_merchant_id());

drop policy if exists payout_batches_staff_all on public.commission_payout_batches;
create policy payout_batches_staff_select
  on public.commission_payout_batches for select
  using (public.is_staff_or_admin() or public.current_app_role() = 'compliance');
create policy payout_batches_admin_write
  on public.commission_payout_batches for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists commission_ledger_staff_insert on public.commission_ledger;
create policy commission_ledger_admin_insert
  on public.commission_ledger for insert
  with check (public.current_app_role() = 'admin' or public.is_staff_or_admin());

drop policy if exists isos_staff_all on public.isos;
create policy isos_staff_select
  on public.isos for select
  using (public.is_staff_or_admin() or public.current_app_role() = 'compliance');
create policy isos_admin_write
  on public.isos for insert
  with check (public.current_app_role() = 'admin');
create policy isos_admin_update
  on public.isos for update
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists documents_merchant_select on public.documents;
create policy documents_merchant_select_own_safe
  on public.documents for select
  using (
    merchant_id = public.current_merchant_id()
    and document_type not in ('call_recording', 'internal_note')
  );

drop policy if exists documents_iso_select on public.documents;

drop policy if exists settlement_offers_merchant_select on public.settlement_offers;
create policy settlement_offers_merchant_presented
  on public.settlement_offers for select
  using (
    merchant_id = public.current_merchant_id()
    and presented_to_merchant = true
  );
create policy settlement_offers_merchant_decide
  on public.settlement_offers for update
  using (
    merchant_id = public.current_merchant_id()
    and presented_to_merchant = true
  )
  with check (merchant_id = public.current_merchant_id());

-- Negotiator and compliance reads.
create policy merchants_negotiator_select
  on public.merchants for select
  using (public.negotiator_assigned_to(id));
create policy merchants_compliance_select
  on public.merchants for select
  using (public.current_app_role() = 'compliance');

create policy merchant_debts_negotiator_select
  on public.merchant_debts for select
  using (public.negotiator_assigned_to(merchant_id));
create policy merchant_debts_negotiator_update
  on public.merchant_debts for update
  using (public.negotiator_assigned_to(merchant_id))
  with check (public.negotiator_assigned_to(merchant_id));
create policy merchant_debts_compliance_select
  on public.merchant_debts for select
  using (public.current_app_role() = 'compliance');

create policy weekly_payments_negotiator_select
  on public.weekly_payments for select
  using (public.negotiator_assigned_to(merchant_id));
create policy weekly_payments_compliance_select
  on public.weekly_payments for select
  using (public.current_app_role() = 'compliance');

create policy settlement_offers_negotiator_all
  on public.settlement_offers for select
  using (public.negotiator_assigned_to(merchant_id));
create policy settlement_offers_negotiator_insert
  on public.settlement_offers for insert
  with check (public.negotiator_assigned_to(merchant_id));
create policy settlement_offers_compliance_select
  on public.settlement_offers for select
  using (public.current_app_role() = 'compliance');

create policy documents_negotiator_select
  on public.documents for select
  using (
    public.negotiator_assigned_to(merchant_id)
    and document_type in ('bank_statement', 'contract', 'funding_agreement')
  );
create policy documents_compliance_select
  on public.documents for select
  using (public.current_app_role() = 'compliance');

create policy verbal_yes_compliance_select
  on public.verbal_yes_records for select
  using (public.current_app_role() = 'compliance');
create policy disclosure_acceptances_compliance_select
  on public.disclosure_acceptances for select
  using (public.current_app_role() = 'compliance');

-- Storage: remove ISO recording access.
drop policy if exists call_recordings_iso_select_own_merchants on storage.objects;

-- New module RLS
alter table public.creditor_contacts enable row level security;
alter table public.outreach_logs enable row level security;
alter table public.legal_events enable row level security;
alter table public.complaints enable row level security;
alter table public.cancellation_requests enable row level security;
alter table public.retention_flags enable row level security;
alter table public.program_setting_versions enable row level security;

create policy creditor_contacts_staff_read
  on public.creditor_contacts for select
  using (public.is_staff_or_admin() or public.is_negotiator() or public.current_app_role() = 'compliance');
create policy creditor_contacts_negotiator_write
  on public.creditor_contacts for all
  using (public.is_negotiator() or public.current_app_role() = 'admin')
  with check (public.is_negotiator() or public.current_app_role() = 'admin');

create policy creditors_negotiator_write
  on public.creditors for all
  using (public.is_negotiator() or public.current_app_role() = 'admin')
  with check (public.is_negotiator() or public.current_app_role() = 'admin');
create policy creditors_compliance_read
  on public.creditors for select
  using (public.current_app_role() = 'compliance' or public.is_staff_or_admin());

create policy outreach_logs_negotiator
  on public.outreach_logs for all
  using (public.negotiator_assigned_to(merchant_id) or public.is_staff_or_admin())
  with check (public.negotiator_assigned_to(merchant_id) or public.is_staff_or_admin());
create policy outreach_logs_compliance_read
  on public.outreach_logs for select
  using (public.current_app_role() = 'compliance');

create policy legal_events_negotiator
  on public.legal_events for all
  using (public.negotiator_assigned_to(merchant_id) or public.is_staff_or_admin())
  with check (public.negotiator_assigned_to(merchant_id) or public.is_staff_or_admin());
create policy legal_events_compliance_read
  on public.legal_events for select
  using (public.current_app_role() = 'compliance');
create policy legal_events_merchant_read
  on public.legal_events for select
  using (merchant_id = public.current_merchant_id());

create policy complaints_insert_roles
  on public.complaints for insert
  with check (
    public.current_app_role() in ('admin', 'staff', 'compliance', 'merchant', 'iso', 'negotiator')
  );
create policy complaints_staff_compliance
  on public.complaints for select
  using (
    public.is_staff_or_admin()
    or public.current_app_role() = 'compliance'
    or merchant_id = public.current_merchant_id()
    or iso_id = public.current_iso_id()
  );
create policy complaints_compliance_update
  on public.complaints for update
  using (public.current_app_role() in ('admin', 'compliance'))
  with check (public.current_app_role() in ('admin', 'compliance'));

create policy cancellation_staff_select
  on public.cancellation_requests for select
  using (public.is_staff_or_admin() or public.current_app_role() = 'compliance' or merchant_id = public.current_merchant_id());
create policy cancellation_insert
  on public.cancellation_requests for insert
  with check (
    public.is_staff_or_admin()
    or merchant_id = public.current_merchant_id()
  );
create policy cancellation_admin_update
  on public.cancellation_requests for update
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy retention_admin_compliance
  on public.retention_flags for all
  using (public.current_app_role() in ('admin', 'compliance'))
  with check (public.current_app_role() in ('admin', 'compliance'));

create policy program_setting_versions_admin
  on public.program_setting_versions for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy audit_logs_compliance_select
  on public.audit_logs for select
  using (public.current_app_role() = 'compliance');

revoke delete on public.merchants, public.merchant_debts, public.isos, public.documents, public.weekly_payments from authenticated, anon;
