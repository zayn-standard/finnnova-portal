-- Database advisor hardening (Supabase security and performance advisors, Jan 1 2027).
--
-- 1. Role helper functions are SECURITY DEFINER and were executable by anon
--    because Postgres grants EXECUTE to PUBLIC on creation. Policies run as the
--    signed-in user, so authenticated keeps EXECUTE; anon and PUBLIC lose it.
-- 2. Trigger functions get a fixed search_path and are not callable directly.
-- 3. Four policies re-evaluated auth.uid() per row; wrap it in a subselect so
--    it is computed once per statement.
-- 4. Covering indexes for every foreign key that had none.
--
-- iso_merchant_summaries stays SECURITY DEFINER on purpose: it filters to the
-- current ISO and exposes only safe columns. See 20261229145452_prelaunch_hardening.

-- 1. Helper functions: no anonymous execution ---------------------------------
revoke execute on function public.attorney_assigned_to(uuid) from public, anon;
revoke execute on function public.contact_is_blocked(text, text) from public, anon;
revoke execute on function public.is_attorney() from public, anon;
revoke execute on function public.is_team_lead() from public, anon;
revoke execute on function public.merchant_states_approved(uuid) from public, anon;
revoke execute on function public.staff_mfa_ok() from public, anon;
revoke execute on function public.state_status(text) from public, anon;
grant execute on function public.contact_is_blocked(text, text) to service_role;

-- 2. Trigger functions: fixed search_path, never called directly ---------------
alter function public.mask_audit_json(jsonb) set search_path = public;
alter function public.touch_esign_envelope() set search_path = public;
revoke execute on function public.touch_esign_envelope() from public, anon, authenticated;
revoke execute on function public.stamp_iso_first_deal() from public, anon, authenticated;

-- 3. Policies: evaluate auth.uid() once per statement --------------------------
drop policy if exists commission_ledger_team_lead_select on public.commission_ledger;
create policy commission_ledger_team_lead_select on public.commission_ledger
  for select using (
    public.is_team_lead()
    and exists (
      select 1 from public.isos i
      where i.id = commission_ledger.iso_id
        and i.team_lead_profile_id = (select auth.uid())
    )
  );

drop policy if exists iso_spiff_rules_read on public.iso_spiff_rules;
create policy iso_spiff_rules_read on public.iso_spiff_rules
  for select using ((select auth.uid()) is not null);

drop policy if exists iso_messages_iso_insert on public.iso_messages;
create policy iso_messages_iso_insert on public.iso_messages
  for insert to authenticated with check (
    iso_id = public.current_iso_id()
    and sender_role = 'iso'
    and sender_profile_id = (select auth.uid())
    and (merchant_id is null or public.iso_owns_merchant(merchant_id))
  );

drop policy if exists team_alert_reads_own on public.team_alert_reads;
create policy team_alert_reads_own on public.team_alert_reads
  for all to authenticated
  using (profile_id = (select auth.uid()) and public.is_staff_or_admin())
  with check (profile_id = (select auth.uid()) and public.is_staff_or_admin());

-- 4. Covering indexes for foreign keys -----------------------------------------
create index if not exists cancellation_requests_created_by_idx on public.cancellation_requests (created_by);
create index if not exists commission_ledger_payout_batch_id_idx on public.commission_ledger (payout_batch_id);
create index if not exists commission_ledger_weekly_payment_id_idx on public.commission_ledger (weekly_payment_id);
create index if not exists complaints_created_by_idx on public.complaints (created_by);
create index if not exists contact_consents_merchant_id_idx on public.contact_consents (merchant_id);
create index if not exists creditor_contacts_creditor_id_idx on public.creditor_contacts (creditor_id);
create index if not exists creditor_directory_imports_imported_by_idx on public.creditor_directory_imports (imported_by);
create index if not exists creditor_outreach_created_by_idx on public.creditor_outreach (created_by);
create index if not exists creditor_outreach_creditor_id_idx on public.creditor_outreach (creditor_id);
create index if not exists creditor_outreach_merchant_debt_id_idx on public.creditor_outreach (merchant_debt_id);
create index if not exists creditor_payment_schedules_merchant_debt_id_idx on public.creditor_payment_schedules (merchant_debt_id);
create index if not exists disclosure_acceptances_disclosure_version_id_idx on public.disclosure_acceptances (disclosure_version_id);
create index if not exists document_access_logs_document_id_idx on public.document_access_logs (document_id);
create index if not exists documents_uploaded_by_idx on public.documents (uploaded_by);
create index if not exists esign_envelopes_created_by_idx on public.esign_envelopes (created_by);
create index if not exists esign_events_signer_id_idx on public.esign_events (signer_id);
create index if not exists esign_fields_signer_id_idx on public.esign_fields (signer_id);
create index if not exists fee_gate_approvals_recorded_by_idx on public.fee_gate_approvals (recorded_by);
create index if not exists fee_gate_approvals_state_code_idx on public.fee_gate_approvals (state_code);
create index if not exists iso_agreement_signatures_agreement_version_id_idx on public.iso_agreement_signatures (agreement_version_id);
create index if not exists iso_badge_awards_awarded_by_idx on public.iso_badge_awards (awarded_by);
create index if not exists iso_badge_awards_badge_code_idx on public.iso_badge_awards (badge_code);
create index if not exists iso_challenges_created_by_idx on public.iso_challenges (created_by);
create index if not exists iso_messages_sender_profile_id_idx on public.iso_messages (sender_profile_id);
create index if not exists iso_resources_uploaded_by_idx on public.iso_resources (uploaded_by);
create index if not exists iso_spiff_awards_reviewed_by_idx on public.iso_spiff_awards (reviewed_by);
create index if not exists iso_spiff_awards_rule_code_idx on public.iso_spiff_awards (rule_code);
create index if not exists iso_tier_change_log_changed_by_idx on public.iso_tier_change_log (changed_by);
create index if not exists iso_wheel_spins_milestone_code_idx on public.iso_wheel_spins (milestone_code);
create index if not exists iso_wheel_spins_perk_code_idx on public.iso_wheel_spins (perk_code);
create index if not exists isos_negotiated_starting_rate_by_idx on public.isos (negotiated_starting_rate_by);
create index if not exists isos_team_lead_profile_id_idx on public.isos (team_lead_profile_id);
create index if not exists isos_tier_code_idx on public.isos (tier_code);
create index if not exists legal_events_created_by_idx on public.legal_events (created_by);
create index if not exists legal_events_deadline_confirmed_by_idx on public.legal_events (deadline_confirmed_by);
create index if not exists legal_events_merchant_debt_id_idx on public.legal_events (merchant_debt_id);
create index if not exists merchant_bank_statement_addresses_entity_id_idx on public.merchant_bank_statement_addresses (entity_id);
create index if not exists merchant_debts_creditor_id_idx on public.merchant_debts (creditor_id);
create index if not exists merchant_debts_entity_id_idx on public.merchant_debts (entity_id);
create index if not exists merchant_notes_author_profile_id_idx on public.merchant_notes (author_profile_id);
create index if not exists merchant_status_history_changed_by_idx on public.merchant_status_history (changed_by);
create index if not exists merchant_tasks_owner_profile_id_idx on public.merchant_tasks (owner_profile_id);
create index if not exists merchants_assigned_attorney_id_idx on public.merchants (assigned_attorney_id);
create index if not exists merchants_assigned_staff_id_idx on public.merchants (assigned_staff_id);
create index if not exists merchants_weekly_minimum_exception_by_idx on public.merchants (weekly_minimum_exception_by);
create index if not exists outreach_logs_created_by_idx on public.outreach_logs (created_by);
create index if not exists outreach_logs_creditor_id_idx on public.outreach_logs (creditor_id);
create index if not exists outreach_logs_merchant_debt_id_idx on public.outreach_logs (merchant_debt_id);
create index if not exists partner_contacts_actor_profile_id_idx on public.partner_contacts (actor_profile_id);
create index if not exists partner_debt_entries_created_by_idx on public.partner_debt_entries (created_by);
create index if not exists partner_debt_entries_iso_id_idx on public.partner_debt_entries (iso_id);
create index if not exists partner_debt_entries_promoted_by_idx on public.partner_debt_entries (promoted_by);
create index if not exists partner_debt_entries_promoted_debt_id_idx on public.partner_debt_entries (promoted_debt_id);
create index if not exists plan_cost_sheets_citadel_tier_idx on public.plan_cost_sheets (citadel_tier);
create index if not exists plan_cost_sheets_qualification_result_id_idx on public.plan_cost_sheets (qualification_result_id);
create index if not exists program_setting_versions_changed_by_idx on public.program_setting_versions (changed_by);
create index if not exists qualification_drafts_completed_merchant_id_idx on public.qualification_drafts (completed_merchant_id);
create index if not exists qualification_drafts_iso_id_idx on public.qualification_drafts (iso_id);
create index if not exists qualification_overrides_admin_profile_id_idx on public.qualification_overrides (admin_profile_id);
create index if not exists qualification_overrides_qualification_result_id_idx on public.qualification_overrides (qualification_result_id);
create index if not exists retention_flags_set_by_idx on public.retention_flags (set_by);
create index if not exists settlement_offers_compliance_approved_by_idx on public.settlement_offers (compliance_approved_by);
create index if not exists settlement_offers_merchant_debt_id_idx on public.settlement_offers (merchant_debt_id);
create index if not exists signer_verifications_verified_by_idx on public.signer_verifications (verified_by);
create index if not exists state_program_rules_updated_by_idx on public.state_program_rules (updated_by);
create index if not exists step_completions_completed_by_idx on public.step_completions (completed_by);
create index if not exists team_alert_reads_profile_id_idx on public.team_alert_reads (profile_id);
create index if not exists team_alerts_iso_id_idx on public.team_alerts (iso_id);
create index if not exists verbal_yes_records_script_version_id_idx on public.verbal_yes_records (script_version_id);
create index if not exists verbal_yes_records_staff_profile_id_idx on public.verbal_yes_records (staff_profile_id);
create index if not exists wire_records_confirmed_by_idx on public.wire_records (confirmed_by);
create index if not exists zoom_onboarding_calls_completed_by_idx on public.zoom_onboarding_calls (completed_by);
