-- Partner program, phase 2: the team desk.
--
-- A contact log per partner (calls, texts, emails, notes, edits) with the
-- outcome and the next scheduled touch, the follow-up fields the daily call
-- list reads, a booking link per manager, and one more document type a
-- partner may attach to a deal (funding contracts).

-- ---------------------------------------------------------------------------
-- Contact log: internal, staff only. Partners never read this table.
-- ---------------------------------------------------------------------------
create table if not exists public.partner_contacts (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  manager_id uuid references public.partner_managers (id) on delete set null,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('call', 'text', 'email', 'note', 'edit', 'reassign')),
  outcome text check (outcome in ('answered', 'no_answer', 'voicemail', 'booked', 'not_interested')),
  note text check (note is null or char_length(note) <= 2000),
  occurred_at timestamptz not null default now(),
  next_contact_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists partner_contacts_iso_id_occurred_at_idx on public.partner_contacts (iso_id, occurred_at desc);
create index if not exists partner_contacts_manager_id_occurred_at_idx on public.partner_contacts (manager_id, occurred_at desc);

alter table public.partner_contacts enable row level security;

drop policy if exists partner_contacts_staff_all on public.partner_contacts;
create policy partner_contacts_staff_all on public.partner_contacts
  for all to authenticated
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

-- ---------------------------------------------------------------------------
-- Follow-up fields the call list reads. Written by the server only.
-- ---------------------------------------------------------------------------
alter table public.isos
  add column if not exists last_contact_at timestamptz,
  add column if not exists next_contact_at timestamptz,
  add column if not exists no_answer_streak integer not null default 0,
  add column if not exists unresponsive_at timestamptz;

create index if not exists isos_next_contact_at_idx on public.isos (next_contact_at);

-- Partners cannot touch their own follow-up schedule, their manager, or their
-- login email (email changes go through the team so the login stays in step).
create or replace function public.protect_iso_privileges()
returns trigger
language plpgsql
set search_path = public
as $$
begin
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
       or new.email is distinct from old.email
       or new.last_contact_at is distinct from old.last_contact_at
       or new.next_contact_at is distinct from old.next_contact_at
       or new.no_answer_streak is distinct from old.no_answer_streak
       or new.unresponsive_at is distinct from old.unresponsive_at
     ) then
    raise exception 'ISO tier, rate, verification, and attribution fields are admin-only';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- A booking link per manager. Partners book a call when they have a file.
-- ---------------------------------------------------------------------------
alter table public.partner_managers
  add column if not exists booking_url text;

-- ---------------------------------------------------------------------------
-- Partners may also attach the client's funding contracts to their deal.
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
        and document_type in ('bank_statements', 'funding_contracts', 'debt_schedule', 'other')
      )
    )
  );
