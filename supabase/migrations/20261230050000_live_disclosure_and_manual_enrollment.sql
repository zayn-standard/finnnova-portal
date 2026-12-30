-- Live disclosure v1.0 and staff-completed enrollment records.
-- Do not apply this file to the hosted database until the owner approves it.

alter table public.disclosure_versions
  add column if not exists approval_status text not null default 'draft';

alter table public.disclosure_versions
  drop constraint if exists disclosure_versions_approval_status_check;
alter table public.disclosure_versions
  add constraint disclosure_versions_approval_status_check
  check (approval_status in ('draft', 'approved', 'retired'));

alter table public.verbal_script_versions
  add column if not exists approval_status text not null default 'draft';

alter table public.verbal_script_versions
  drop constraint if exists verbal_script_versions_approval_status_check;
alter table public.verbal_script_versions
  add constraint verbal_script_versions_approval_status_check
  check (approval_status in ('draft', 'approved', 'retired'));

alter table public.signer_verifications
  add column if not exists attested_name text,
  add column if not exists attested_at timestamptz;

alter table public.reliant_accounts
  add column if not exists reliant_client_id text,
  add column if not exists first_ach_date date;

update public.disclosure_versions
set
  retired_at = coalesce(retired_at, timestamptz '2026-12-30 00:00:00+00'),
  approval_status = 'retired'
where disclosure_key = 'enrollment'
  and version = 'draft-2026-12-29';

insert into public.disclosure_versions (
  disclosure_key,
  version,
  title,
  body,
  effective_at,
  retired_at,
  approval_status
)
values (
  'enrollment',
  'v1.0',
  'FinNova Relief Program Disclosure',
  $disclosure$FinNova LLC d/b/a Finnova Relief is a Florida company that negotiates unsecured business debt, including short-term working capital, on behalf of business owners. We are not a lender and not a law firm, and we do not give legal or tax advice.

Results vary. We cannot guarantee that any creditor will settle, how much any debt will be reduced, or how long it will take.

Program fee: 22% of the debt you enroll. It is collected at 33% of each cleared weekly payment until the full fee is collected. After that, 100% of each payment goes to your settlement savings. The fee never exceeds 22% of enrolled debt. Your exact fee, weekly payment and estimated weeks to collect the fee are shown on your cost sheet.

Your weekly payments go into a dedicated account at RAM Payment, LLC dba Reliant. You own that account. Any optional add-on is priced separately on your cost sheet and is your choice.

You decide whether to keep paying your creditors. We do not tell you to stop. If payments to a creditor stop, that creditor may continue collection, sue, or report to credit agencies, and fees or interest may increase.

Cancellation: you may cancel within 5 business days of signing for a full refund of program fees by written notice to [MAILING_ADDRESS] or zayn@finnnovarelief.com.

This program is not available to businesses located, formed, or owned by residents in Washington, New Jersey, or Pennsylvania.$disclosure$,
  timestamptz '2026-12-30 00:00:00+00',
  null,
  'approved'
)
on conflict (disclosure_key, version) do update
set
  title = excluded.title,
  body = excluded.body,
  effective_at = excluded.effective_at,
  retired_at = null,
  approval_status = 'approved';

update public.verbal_script_versions
set
  retired_at = coalesce(retired_at, timestamptz '2026-12-30 00:00:00+00'),
  approval_status = 'retired'
where version = 'draft-2026-12-29';

insert into public.verbal_script_versions (
  version,
  title,
  body,
  effective_at,
  retired_at,
  approval_status
)
values (
  'v1.0',
  'Verbal yes script',
  'FinNova Relief is not a lender and not a law firm. Results vary. We cannot guarantee that any creditor will settle. The program fee is 22% of enrolled debt and is collected at 33% of each cleared weekly payment. You may cancel within 5 business days of signing for a full refund. Washington, New Jersey, and Pennsylvania cannot enroll. You decide whether to keep paying your creditors. We do not tell you to stop. Do you agree to enroll?',
  timestamptz '2026-12-30 00:00:00+00',
  null,
  'approved'
)
on conflict (version) do update
set
  title = excluded.title,
  body = excluded.body,
  effective_at = excluded.effective_at,
  retired_at = null,
  approval_status = 'approved';

drop trigger if exists audit_disclosure_versions on public.disclosure_versions;
create trigger audit_disclosure_versions
after insert or update or delete on public.disclosure_versions
for each row execute function public.audit_row_change();

drop trigger if exists audit_documents on public.documents;
create trigger audit_documents
after insert or update or delete on public.documents
for each row execute function public.audit_row_change();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'id-documents',
    'id-documents',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'call-recordings',
    'call-recordings',
    false,
    524288000,
    array['audio/mpeg', 'audio/wav', 'audio/webm', 'audio/mp4', 'video/mp4']
  ),
  (
    'signed-packets',
    'signed-packets',
    false,
    52428800,
    array['application/pdf']
  )
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists id_documents_merchant_read_own on storage.objects;
drop policy if exists id_documents_merchant_insert_own on storage.objects;
drop policy if exists call_recordings_iso_select_own_merchants on storage.objects;

drop policy if exists id_documents_staff_all on storage.objects;
create policy id_documents_staff_all
  on storage.objects for all
  using (bucket_id = 'id-documents' and public.is_staff_or_admin())
  with check (bucket_id = 'id-documents' and public.is_staff_or_admin());

drop policy if exists call_recordings_staff_all on storage.objects;
create policy call_recordings_staff_all
  on storage.objects for all
  using (bucket_id = 'call-recordings' and public.is_staff_or_admin())
  with check (bucket_id = 'call-recordings' and public.is_staff_or_admin());
