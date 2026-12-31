-- Partner program, phase 3: follow-up emails (built off) and team alerts.
--
-- Six partner automations, all paused until an admin turns them on from
-- Admin, Emails. A team_alerts table for the in-portal bell: new partner,
-- first deal, partner message. The weekly partner call card lives in
-- program_settings and stays hidden until it is set.

insert into public.email_automations (event_name, paused) values
  ('partner.welcome_0', true),
  ('partner.welcome_2', true),
  ('partner.welcome_5', true),
  ('partner.welcome_10', true),
  ('partner.never_sent', true),
  ('partner.quiet', true)
on conflict (event_name) do nothing;

insert into public.program_settings (key, value, description)
values
  ('partner_call_card', '{}'::jsonb,
   'Weekly partner call shown on the partner Home and in follow-up emails. An empty object hides it. Shape: {"day":"Thursday","time":"2:00 pm ET","link":"https://...","note":""}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Team alerts: the bell for staff and admin. Partners never read this.
-- ---------------------------------------------------------------------------
create table if not exists public.team_alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('partner_signed', 'partner_first_deal', 'partner_message', 'partner_unresponsive')),
  title text not null check (char_length(title) <= 200),
  body text check (body is null or char_length(body) <= 1000),
  href text check (href is null or char_length(href) <= 500),
  iso_id uuid references public.isos (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists team_alerts_created_at_idx on public.team_alerts (created_at desc);

-- Who has read what. One row per person per alert.
create table if not exists public.team_alert_reads (
  alert_id uuid not null references public.team_alerts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (alert_id, profile_id)
);

alter table public.team_alerts enable row level security;
alter table public.team_alert_reads enable row level security;

drop policy if exists team_alerts_staff_select on public.team_alerts;
create policy team_alerts_staff_select on public.team_alerts
  for select to authenticated
  using (public.is_staff_or_admin());

drop policy if exists team_alert_reads_own on public.team_alert_reads;
create policy team_alert_reads_own on public.team_alert_reads
  for all to authenticated
  using (profile_id = auth.uid() and public.is_staff_or_admin())
  with check (profile_id = auth.uid() and public.is_staff_or_admin());
