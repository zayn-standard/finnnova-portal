-- RLS for every Phase 2 table, plus private document buckets.

alter table public.verbal_script_versions enable row level security;
alter table public.zoom_onboarding_calls enable row level security;
alter table public.creditors enable row level security;
alter table public.creditor_directory_imports enable row level security;
alter table public.weekly_payments enable row level security;
alter table public.settlement_offers enable row level security;
alter table public.creditor_payment_schedules enable row level security;
alter table public.merchant_tasks enable row level security;
alter table public.merchant_notes enable row level security;
alter table public.merchant_status_history enable row level security;
alter table public.merchant_alerts enable row level security;
alter table public.creditor_outreach enable row level security;
alter table public.commission_ledger enable row level security;
alter table public.commission_payout_batches enable row level security;
alter table public.iso_commission_statements enable row level security;
alter table public.documents enable row level security;
alter table public.document_access_logs enable row level security;
alter table public.iso_resources enable row level security;
alter table public.email_logs enable row level security;

create policy verbal_script_versions_read
  on public.verbal_script_versions for select using (true);
create policy verbal_script_versions_staff_write
  on public.verbal_script_versions for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

create policy zoom_calls_staff_all
  on public.zoom_onboarding_calls for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy zoom_calls_merchant_select
  on public.zoom_onboarding_calls for select
  using (merchant_id = public.current_merchant_id());

create policy creditors_staff_all
  on public.creditors for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy creditor_imports_admin
  on public.creditor_directory_imports for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy weekly_payments_staff_all
  on public.weekly_payments for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy weekly_payments_merchant_select
  on public.weekly_payments for select
  using (merchant_id = public.current_merchant_id());
create policy weekly_payments_iso_select
  on public.weekly_payments for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy settlement_offers_staff_all
  on public.settlement_offers for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy settlement_offers_merchant_select
  on public.settlement_offers for select
  using (merchant_id = public.current_merchant_id());

create policy creditor_schedules_staff_all
  on public.creditor_payment_schedules for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy creditor_schedules_merchant_select
  on public.creditor_payment_schedules for select
  using (merchant_id = public.current_merchant_id());

create policy merchant_tasks_staff_all
  on public.merchant_tasks for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy merchant_tasks_merchant_select
  on public.merchant_tasks for select
  using (merchant_id = public.current_merchant_id());

create policy merchant_notes_staff_all
  on public.merchant_notes for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

create policy merchant_status_history_staff_select
  on public.merchant_status_history for select
  using (public.is_staff_or_admin());
create policy merchant_status_history_merchant_select
  on public.merchant_status_history for select
  using (merchant_id = public.current_merchant_id());
create policy merchant_status_history_staff_insert
  on public.merchant_status_history for insert
  with check (public.is_staff_or_admin());

create policy merchant_alerts_staff_all
  on public.merchant_alerts for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy merchant_alerts_merchant_select
  on public.merchant_alerts for select
  using (merchant_id = public.current_merchant_id());

create policy creditor_outreach_staff_all
  on public.creditor_outreach for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

create policy commission_ledger_staff_select
  on public.commission_ledger for select
  using (public.is_staff_or_admin());
create policy commission_ledger_iso_select
  on public.commission_ledger for select
  using (iso_id = public.current_iso_id());
create policy commission_ledger_staff_insert
  on public.commission_ledger for insert
  with check (public.is_staff_or_admin());

create policy payout_batches_staff_all
  on public.commission_payout_batches for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy payout_batches_iso_select
  on public.commission_payout_batches for select
  using (iso_id = public.current_iso_id());

create policy iso_statements_staff_all
  on public.iso_commission_statements for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy iso_statements_iso_select
  on public.iso_commission_statements for select
  using (iso_id = public.current_iso_id());

create policy documents_staff_all
  on public.documents for all
  using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());
create policy documents_merchant_select
  on public.documents for select
  using (merchant_id = public.current_merchant_id());
create policy documents_iso_select
  on public.documents for select
  using (iso_id = public.current_iso_id());

create policy document_access_logs_staff_select
  on public.document_access_logs for select
  using (public.is_staff_or_admin());
create policy document_access_logs_insert
  on public.document_access_logs for insert
  with check (auth.uid() is not null);

create policy iso_resources_iso_read
  on public.iso_resources for select
  using (
    is_active = true
    and public.current_app_role() in ('iso', 'admin', 'staff')
  );
create policy iso_resources_admin_write
  on public.iso_resources for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy email_logs_staff_select
  on public.email_logs for select
  using (public.is_staff_or_admin());
create policy email_logs_staff_insert
  on public.email_logs for insert
  with check (public.is_staff_or_admin());

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('merchant-documents', 'merchant-documents', false, 52428800),
  ('iso-documents', 'iso-documents', false, 52428800),
  ('iso-resources', 'iso-resources', false, 52428800),
  ('signed-packets', 'signed-packets', false, 52428800)
on conflict (id) do nothing;

create policy merchant_documents_staff_all
  on storage.objects for all
  using (bucket_id in ('merchant-documents', 'signed-packets') and public.is_staff_or_admin())
  with check (bucket_id in ('merchant-documents', 'signed-packets') and public.is_staff_or_admin());

create policy merchant_documents_merchant_read
  on storage.objects for select
  using (
    bucket_id in ('merchant-documents', 'signed-packets')
    and (storage.foldername(name))[1] = public.current_merchant_id()::text
  );

create policy iso_documents_staff_all
  on storage.objects for all
  using (bucket_id = 'iso-documents' and public.is_staff_or_admin())
  with check (bucket_id = 'iso-documents' and public.is_staff_or_admin());

create policy iso_documents_iso_read
  on storage.objects for select
  using (
    bucket_id = 'iso-documents'
    and (storage.foldername(name))[1] = public.current_iso_id()::text
  );

create policy iso_resources_staff_all
  on storage.objects for all
  using (bucket_id = 'iso-resources' and public.is_staff_or_admin())
  with check (bucket_id = 'iso-resources' and public.is_staff_or_admin());

create policy iso_resources_iso_read_objects
  on storage.objects for select
  using (
    bucket_id = 'iso-resources'
    and public.current_app_role() = 'iso'
  );

-- Audit triggers for new state-changing tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'zoom_onboarding_calls',
    'weekly_payments',
    'settlement_offers',
    'creditor_payment_schedules',
    'merchant_tasks',
    'merchant_notes',
    'merchant_alerts',
    'creditor_outreach',
    'commission_payout_batches',
    'documents',
    'iso_resources',
    'creditors'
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
