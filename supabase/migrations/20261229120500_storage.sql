-- Private buckets for identity documents and call recordings.
-- Objects are never public. Access is limited to staff/admin and the owning merchant.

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
  )
on conflict (id) do nothing;

create policy id_documents_staff_all
  on storage.objects for all
  using (
    bucket_id = 'id-documents' and public.is_staff_or_admin()
  )
  with check (
    bucket_id = 'id-documents' and public.is_staff_or_admin()
  );

create policy id_documents_merchant_read_own
  on storage.objects for select
  using (
    bucket_id = 'id-documents'
    and (storage.foldername(name))[1] = public.current_merchant_id()::text
  );

create policy id_documents_merchant_insert_own
  on storage.objects for insert
  with check (
    bucket_id = 'id-documents'
    and (storage.foldername(name))[1] = public.current_merchant_id()::text
  );

create policy call_recordings_staff_all
  on storage.objects for all
  using (
    bucket_id = 'call-recordings' and public.is_staff_or_admin()
  )
  with check (
    bucket_id = 'call-recordings' and public.is_staff_or_admin()
  );

create policy call_recordings_iso_select_own_merchants
  on storage.objects for select
  using (
    bucket_id = 'call-recordings'
    and exists (
      select 1
      from public.merchants m
      where m.iso_id = public.current_iso_id()
        and (storage.foldername(name))[1] = m.id::text
    )
  );
