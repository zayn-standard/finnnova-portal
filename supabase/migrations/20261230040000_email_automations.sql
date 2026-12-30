-- Email automations. Repo migration only.
-- Do not apply to the hosted database until Zayn approves it.
-- Automations stay paused until an admin turns them on.

create table if not exists public.email_automations (
  event_name text primary key,
  paused boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.email_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  template_id text not null,
  recipient text not null,
  related_id text,
  status text not null,
  provider_message_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.scheduled_emails (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  template_id text not null,
  recipient text not null,
  related_id text,
  send_after timestamptz not null,
  stop_condition text,
  status text not null default 'scheduled',
  created_at timestamptz not null default now()
);

create table if not exists public.email_unsubscribes (
  email text primary key,
  created_at timestamptz not null default now()
);

insert into public.email_automations (event_name, paused) values
  ('merchant.review_call_booked', true),
  ('merchant.qualification_received', true),
  ('merchant.disclosure_accepted', true),
  ('merchant.esign_packet_sent', true),
  ('merchant.esign_reminder_24h', true),
  ('merchant.esign_reminder_72h', true),
  ('merchant.enrollment_complete', true),
  ('merchant.first_deposit_cleared', true),
  ('merchant.cancellation_window_notice', true),
  ('iso.application_received', true),
  ('iso.approved', true),
  ('iso.merchant_stage', true),
  ('iso.statement_ready', true),
  ('careers.application_received', true),
  ('staff.lead_digest', true)
on conflict (event_name) do nothing;

alter table public.email_automations enable row level security;
alter table public.email_events enable row level security;
alter table public.scheduled_emails enable row level security;
alter table public.email_unsubscribes enable row level security;

revoke all on public.email_automations from anon, authenticated;
revoke all on public.email_events from anon, authenticated;
revoke all on public.scheduled_emails from anon, authenticated;
revoke all on public.email_unsubscribes from anon, authenticated;

create policy email_automations_admin_all
  on public.email_automations for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy email_events_admin_select
  on public.email_events for select
  using (public.current_app_role() = 'admin');

create policy scheduled_emails_admin_select
  on public.scheduled_emails for select
  using (public.current_app_role() = 'admin');

grant select, update on public.email_automations to authenticated;
grant select on public.email_events to authenticated;
grant select on public.scheduled_emails to authenticated;
