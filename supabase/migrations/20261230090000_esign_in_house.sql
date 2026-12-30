-- In-house electronic signature: envelopes, signers, fields, and a per-document
-- signing log. Documents live in the private "esign-documents" bucket. Signers
-- reach their document through a one-time link; the raw token is never stored,
-- only its SHA-256, and every open, consent, signature, decline, void, reminder
-- and download is written to esign_events with IP address and user agent.

create table if not exists public.esign_envelopes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  document_type text not null default 'agreement',
  merchant_id uuid references public.merchants (id) on delete set null,
  iso_id uuid references public.isos (id) on delete set null,
  created_by uuid references public.profiles (id),
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'completed', 'declined', 'voided', 'expired')),
  message text,
  source_path text not null,
  source_sha256 text not null,
  source_page_count integer not null default 1,
  signed_path text,
  signed_sha256 text,
  expires_at timestamptz,
  sent_at timestamptz,
  completed_at timestamptz,
  voided_at timestamptz,
  void_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists esign_envelopes_merchant_id_idx on public.esign_envelopes (merchant_id);
create index if not exists esign_envelopes_iso_id_idx on public.esign_envelopes (iso_id);
create index if not exists esign_envelopes_status_idx on public.esign_envelopes (status);

create table if not exists public.esign_signers (
  id uuid primary key default gen_random_uuid(),
  envelope_id uuid not null references public.esign_envelopes (id) on delete cascade,
  name text not null,
  email text not null,
  role text not null default 'signer' check (role in ('signer', 'cc')),
  signing_order integer not null default 1,
  token_hash text unique,
  token_expires_at timestamptz,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'viewed', 'signed', 'declined')),
  sent_at timestamptz,
  viewed_at timestamptz,
  signed_at timestamptz,
  declined_at timestamptz,
  decline_reason text,
  consent_electronic boolean not null default false,
  signature_kind text check (signature_kind in ('typed', 'drawn')),
  signature_name text,
  signature_image_path text,
  ip_address inet,
  user_agent text,
  reminder_count integer not null default 0,
  last_reminded_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists esign_signers_envelope_id_idx on public.esign_signers (envelope_id);
create index if not exists esign_signers_email_idx on public.esign_signers (lower(email));

-- Field positions are fractions of the page (0..1 from the top-left corner), so
-- they survive any page size. "date" fields are stamped automatically at signing.
create table if not exists public.esign_fields (
  id uuid primary key default gen_random_uuid(),
  envelope_id uuid not null references public.esign_envelopes (id) on delete cascade,
  signer_id uuid references public.esign_signers (id) on delete cascade,
  kind text not null check (kind in ('signature', 'initials', 'date', 'name', 'text', 'checkbox')),
  page integer not null default 1,
  x numeric(8, 6) not null,
  y numeric(8, 6) not null,
  width numeric(8, 6) not null default 0.3,
  height numeric(8, 6) not null default 0.05,
  label text,
  required boolean not null default true,
  value text,
  created_at timestamptz not null default now()
);

create index if not exists esign_fields_envelope_id_idx on public.esign_fields (envelope_id);

create table if not exists public.esign_events (
  id bigint generated always as identity primary key,
  envelope_id uuid not null references public.esign_envelopes (id) on delete cascade,
  signer_id uuid references public.esign_signers (id) on delete set null,
  event text not null,
  actor_id uuid,
  actor_role text,
  ip_address inet,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists esign_events_envelope_id_idx on public.esign_events (envelope_id, occurred_at);

create or replace function public.touch_esign_envelope()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists esign_envelopes_touch on public.esign_envelopes;
create trigger esign_envelopes_touch
  before update on public.esign_envelopes
  for each row execute function public.touch_esign_envelope();

alter table public.esign_envelopes enable row level security;
alter table public.esign_signers enable row level security;
alter table public.esign_fields enable row level security;
alter table public.esign_events enable row level security;

-- Admin and staff manage everything through the server (service role) and may
-- also read directly. Merchants and ISOs may read envelopes tied to their own
-- file. Signers without a portal account never touch these tables directly:
-- their signing link is served by the server with the service role.
create policy esign_envelopes_staff_all
  on public.esign_envelopes for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy esign_envelopes_own_read
  on public.esign_envelopes for select
  using (
    (merchant_id is not null and merchant_id = public.current_merchant_id())
    or (iso_id is not null and iso_id = public.current_iso_id())
  );

create policy esign_signers_staff_all
  on public.esign_signers for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy esign_signers_own_read
  on public.esign_signers for select
  using (
    exists (
      select 1 from public.esign_envelopes e
      where e.id = envelope_id
        and (
          (e.merchant_id is not null and e.merchant_id = public.current_merchant_id())
          or (e.iso_id is not null and e.iso_id = public.current_iso_id())
        )
    )
  );

create policy esign_fields_staff_all
  on public.esign_fields for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy esign_events_staff_read
  on public.esign_events for select
  using (public.is_staff_or_admin());

grant select on public.esign_envelopes to authenticated;
grant select on public.esign_signers to authenticated;
grant select on public.esign_fields to authenticated;
grant select on public.esign_events to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'esign-documents',
  'esign-documents',
  false,
  26214400,
  array['application/pdf', 'image/png']
)
on conflict (id) do nothing;

create policy esign_documents_staff_all
  on storage.objects for all
  using (bucket_id = 'esign-documents' and public.is_staff_or_admin())
  with check (bucket_id = 'esign-documents' and public.is_staff_or_admin());
