-- Phase 3 follow-up: remaining role-matrix gaps after the security migration.
-- New file only. Do not edit applied migrations.

alter function public.protect_profile_privileges() set search_path = public;
alter function public.protect_iso_privileges() set search_path = public;
alter function public.protect_merchant_attribution() set search_path = public;
alter function public.prevent_client_hard_delete() set search_path = public;

revoke execute on function public.protect_profile_privileges() from public, anon, authenticated;
revoke execute on function public.protect_iso_privileges() from public, anon, authenticated;
revoke execute on function public.protect_merchant_attribution() from public, anon, authenticated;
revoke execute on function public.prevent_client_hard_delete() from public, anon, authenticated;

drop policy if exists weekly_payments_iso_select on public.weekly_payments;
drop policy if exists verbal_yes_merchant_select on public.verbal_yes_records;
drop policy if exists signer_verifications_merchant_select on public.signer_verifications;

create policy step_completions_merchant_insert
  on public.step_completions for insert
  with check (
    merchant_id = public.current_merchant_id()
    and step_key in ('plan_review', 'disclosures', 'esign')
  );

create policy esign_packets_merchant_insert
  on public.esign_packets for insert
  with check (merchant_id = public.current_merchant_id());

create policy documents_merchant_insert
  on public.documents for insert
  with check (
    merchant_id = public.current_merchant_id()
    and document_type not in ('call_recording', 'internal_note', 'id')
  );

create policy documents_iso_insert
  on public.documents for insert
  with check (
    iso_id = public.current_iso_id()
    and merchant_id is null
  );

create policy merchant_tasks_compliance_select
  on public.merchant_tasks for select
  using (public.current_app_role() = 'compliance');
create policy merchant_notes_compliance_select
  on public.merchant_notes for select
  using (public.current_app_role() = 'compliance');
create policy merchant_alerts_compliance_select
  on public.merchant_alerts for select
  using (public.current_app_role() = 'compliance');
create policy step_completions_compliance_select
  on public.step_completions for select
  using (public.current_app_role() = 'compliance');
create policy merchant_status_history_compliance_select
  on public.merchant_status_history for select
  using (public.current_app_role() = 'compliance');
create policy signer_verifications_compliance_select
  on public.signer_verifications for select
  using (public.current_app_role() = 'compliance');
create policy esign_packets_compliance_select
  on public.esign_packets for select
  using (public.current_app_role() = 'compliance');
create policy reliant_accounts_compliance_select
  on public.reliant_accounts for select
  using (public.current_app_role() = 'compliance');
create policy commission_ledger_compliance_select
  on public.commission_ledger for select
  using (public.current_app_role() = 'compliance');

create policy merchant_notes_negotiator_select
  on public.merchant_notes for select
  using (public.negotiator_assigned_to(merchant_id));
create policy settlement_offers_negotiator_update
  on public.settlement_offers for update
  using (public.negotiator_assigned_to(merchant_id))
  with check (public.negotiator_assigned_to(merchant_id));
create policy settlement_offers_compliance_update
  on public.settlement_offers for update
  using (public.current_app_role() in ('admin', 'compliance'))
  with check (public.current_app_role() in ('admin', 'compliance'));

create or replace function public.protect_merchant_intake_after_sign()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and public.current_app_role()::text = 'merchant'
     and old.enrollment_status in ('active', 'hold', 'cancelled') then
    raise exception 'after enrollment, merchant changes go through a request';
  end if;
  return new;
end;
$$;

drop trigger if exists merchants_protect_intake_after_sign on public.merchants;
create trigger merchants_protect_intake_after_sign
before update on public.merchants
for each row execute function public.protect_merchant_intake_after_sign();

revoke execute on function public.protect_merchant_intake_after_sign() from public, anon, authenticated;
