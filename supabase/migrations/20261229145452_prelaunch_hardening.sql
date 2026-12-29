-- Pre-launch hardening: lock the ISO summary view, revoke anon execute on
-- role helpers, wrap auth.uid() for RLS initplans, and index RLS filter keys.
--
-- iso_merchant_summaries stays SECURITY DEFINER. ISOs cannot SELECT merchants,
-- merchant_debts, or plan_cost_sheets, so security_invoker would hide the
-- summary rows the ISO portal is allowed to see. The view still returns only
-- safe columns for the current ISO.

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

revoke all on public.iso_merchant_summaries from public, anon, authenticated;
grant select on public.iso_merchant_summaries to authenticated, service_role;

revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.current_iso_id() from public, anon;
revoke execute on function public.current_merchant_id() from public, anon;
revoke execute on function public.is_compliance_or_admin() from public, anon;
revoke execute on function public.is_negotiator() from public, anon;
revoke execute on function public.is_staff_or_admin() from public, anon;
revoke execute on function public.negotiator_assigned_to(uuid) from public, anon;
revoke execute on function public.iso_public_leaderboard(text) from public, anon;

grant execute on function public.current_app_role() to authenticated, service_role;
grant execute on function public.current_iso_id() to authenticated, service_role;
grant execute on function public.current_merchant_id() to authenticated, service_role;
grant execute on function public.is_compliance_or_admin() to authenticated, service_role;
grant execute on function public.is_negotiator() to authenticated, service_role;
grant execute on function public.is_staff_or_admin() to authenticated, service_role;
grant execute on function public.negotiator_assigned_to(uuid) to authenticated, service_role;
grant execute on function public.iso_public_leaderboard(text) to authenticated, service_role;

alter policy profiles_select_own_or_staff
  on public.profiles
  using (id = (select auth.uid()) or public.is_staff_or_admin());

alter policy profiles_update_own_contact
  on public.profiles
  using (id = (select auth.uid()) or public.current_app_role() = 'admin')
  with check (id = (select auth.uid()) or public.current_app_role() = 'admin');

alter policy isos_self_select
  on public.isos
  using (profile_id = (select auth.uid()));

alter policy isos_self_update_contact
  on public.isos
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

alter policy merchants_self_select
  on public.merchants
  using (profile_id = (select auth.uid()) or id = public.current_merchant_id());

alter policy merchants_self_update_intake
  on public.merchants
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

alter policy document_access_logs_insert
  on public.document_access_logs
  with check ((select auth.uid()) is not null);

alter policy iso_challenges_read
  on public.iso_challenges
  using ((select auth.uid()) is not null);

-- Foreign keys used by RLS filters. Existing covering indexes are left in place.
create index if not exists merchants_assigned_negotiator_id_idx
  on public.merchants (assigned_negotiator_id);
create index if not exists merchant_debts_assigned_negotiator_id_idx
  on public.merchant_debts (assigned_negotiator_id);

create index if not exists cancellation_requests_merchant_id_idx
  on public.cancellation_requests (merchant_id);
create index if not exists commission_ledger_merchant_id_idx
  on public.commission_ledger (merchant_id);
create index if not exists complaints_merchant_id_idx
  on public.complaints (merchant_id);
create index if not exists creditor_outreach_merchant_id_idx
  on public.creditor_outreach (merchant_id);
create index if not exists creditor_payment_schedules_merchant_id_idx
  on public.creditor_payment_schedules (merchant_id);
create index if not exists documents_merchant_id_idx
  on public.documents (merchant_id);
create index if not exists legal_events_merchant_id_idx
  on public.legal_events (merchant_id);
create index if not exists merchant_alerts_merchant_id_idx
  on public.merchant_alerts (merchant_id);
create index if not exists merchant_notes_merchant_id_idx
  on public.merchant_notes (merchant_id);
create index if not exists merchant_status_history_merchant_id_idx
  on public.merchant_status_history (merchant_id);
create index if not exists merchant_tasks_merchant_id_idx
  on public.merchant_tasks (merchant_id);
create index if not exists outreach_logs_merchant_id_idx
  on public.outreach_logs (merchant_id);
create index if not exists retention_flags_merchant_id_idx
  on public.retention_flags (merchant_id);
create index if not exists settlement_offers_merchant_id_idx
  on public.settlement_offers (merchant_id);
create index if not exists wire_records_merchant_id_idx
  on public.wire_records (merchant_id);

create index if not exists commission_payout_batches_iso_id_idx
  on public.commission_payout_batches (iso_id);
create index if not exists complaints_iso_id_idx
  on public.complaints (iso_id);
create index if not exists documents_iso_id_idx
  on public.documents (iso_id);
create index if not exists iso_notifications_iso_id_idx
  on public.iso_notifications (iso_id);
create index if not exists iso_tier_change_log_iso_id_idx
  on public.iso_tier_change_log (iso_id);
create index if not exists iso_training_attempts_iso_id_idx
  on public.iso_training_attempts (iso_id);
