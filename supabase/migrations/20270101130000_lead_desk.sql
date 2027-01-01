-- Lead desk (Jan 1 2027).
--
-- One place to work a lead before it becomes a merchant file: who they are,
-- how to reach them, what the debt picture looks like, what happened on each
-- call, and who owns the next one. Leads come from a lead-list drop (CSV
-- import), the public booking link, or a rep typing one in.
--
-- Staff, team leads and admins read and write. Service role writes from the
-- public booking route. Nothing here is ever deleted: a lead that asks not to
-- be called keeps its row with status do_not_call and its numbers go on the
-- do-not-contact list.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'manual' check (source in ('list', 'website', 'manual')),
  source_key text unique,
  source_batch text check (source_batch is null or char_length(source_batch) <= 120),
  source_rank integer,
  tier text check (tier is null or char_length(tier) <= 12),
  score numeric(8, 2),
  legal_name text not null check (char_length(legal_name) <= 200),
  dba_name text check (dba_name is null or char_length(dba_name) <= 200),
  owner_name text check (owner_name is null or char_length(owner_name) <= 200),
  city text check (city is null or char_length(city) <= 100),
  state text check (state is null or char_length(state) <= 2),
  zip text check (zip is null or char_length(zip) <= 10),
  industry text check (industry is null or char_length(industry) <= 120),
  website text check (website is null or char_length(website) <= 300),
  phones jsonb not null default '[]'::jsonb,
  emails jsonb not null default '[]'::jsonb,
  avg_monthly_revenue numeric(14, 2),
  active_positions integer,
  weekly_debt_service numeric(14, 2),
  est_balance_total numeric(14, 2),
  total_funded numeric(14, 2),
  positions text check (positions is null or char_length(positions) <= 4000),
  distress_signals text check (distress_signals is null or char_length(distress_signals) <= 4000),
  fit text check (fit is null or char_length(fit) <= 40),
  fit_notes text check (fit_notes is null or char_length(fit_notes) <= 4000),
  bouncing_payments boolean,
  tcpa_litigator boolean not null default false,
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  status text not null default 'new' check (status in (
    'new', 'working', 'callback', 'interested', 'booked', 'file_started', 'in_file',
    'not_interested', 'no_contact', 'bad_number', 'do_not_call'
  )),
  assigned_to uuid references public.profiles (id) on delete set null,
  attempts integer not null default 0,
  last_outcome text,
  last_contact_at timestamptz,
  next_contact_at timestamptz,
  merchant_id uuid references public.merchants (id) on delete set null,
  qualification_resume_code text,
  booking_request_id uuid references public.booking_requests (id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 4000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_status_idx on public.leads (status);
create index if not exists leads_assigned_to_idx on public.leads (assigned_to);
create index if not exists leads_next_contact_at_idx on public.leads (next_contact_at);
create index if not exists leads_state_idx on public.leads (state);
create index if not exists leads_merchant_id_idx on public.leads (merchant_id);
create index if not exists leads_booking_request_id_idx on public.leads (booking_request_id);
create index if not exists leads_created_by_idx on public.leads (created_by);
create index if not exists leads_source_batch_rank_idx on public.leads (source_batch, source_rank);

create table if not exists public.lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('call', 'note', 'status', 'assign', 'import', 'file')),
  outcome text check (outcome is null or outcome in (
    'no_answer', 'left_voicemail', 'callback_requested', 'spoke', 'interested', 'booked',
    'not_interested', 'bad_number', 'do_not_call'
  )),
  phone text check (phone is null or char_length(phone) <= 25),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  call_id text check (call_id is null or char_length(call_id) <= 120),
  note text check (note is null or char_length(note) <= 2000),
  occurred_at timestamptz not null default now()
);

create index if not exists lead_events_lead_id_occurred_idx on public.lead_events (lead_id, occurred_at desc);
create index if not exists lead_events_actor_profile_id_idx on public.lead_events (actor_profile_id);

alter table public.leads enable row level security;
alter table public.lead_events enable row level security;

drop policy if exists leads_desk_select on public.leads;
create policy leads_desk_select on public.leads
  for select to authenticated
  using (public.is_staff_or_admin() or public.is_team_lead());

drop policy if exists leads_desk_insert on public.leads;
create policy leads_desk_insert on public.leads
  for insert to authenticated
  with check (public.is_staff_or_admin() or public.is_team_lead());

drop policy if exists leads_desk_update on public.leads;
create policy leads_desk_update on public.leads
  for update to authenticated
  using (public.is_staff_or_admin() or public.is_team_lead())
  with check (public.is_staff_or_admin() or public.is_team_lead());

drop policy if exists lead_events_desk_select on public.lead_events;
create policy lead_events_desk_select on public.lead_events
  for select to authenticated
  using (public.is_staff_or_admin() or public.is_team_lead());

drop policy if exists lead_events_desk_insert on public.lead_events;
create policy lead_events_desk_insert on public.lead_events
  for insert to authenticated
  with check (public.is_staff_or_admin() or public.is_team_lead());

-- Review-call requests already on file become leads so the desk has one list.
insert into public.leads (
  source, source_key, legal_name, owner_name, phones, emails, status, notes, booking_request_id, created_at
)
select
  'website',
  'booking:' || b.id::text,
  coalesce(nullif(b.business_name, ''), b.full_name),
  b.full_name,
  case
    when b.phone is null or b.phone = '' then '[]'::jsonb
    else jsonb_build_array(jsonb_build_object('number', b.phone, 'label', 'owner', 'source', 'website', 'flags', '[]'::jsonb, 'bad', false))
  end,
  jsonb_build_array(jsonb_build_object('address', b.email, 'label', 'owner', 'source', 'website')),
  'new',
  concat_ws(E'\n', 'Preferred times: ' || b.preferred_times, b.notes),
  b.id,
  b.created_at
from public.booking_requests b
on conflict (source_key) do nothing;
