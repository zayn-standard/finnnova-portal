-- Careers applications. Repo migration only.
-- Do not apply to the hosted database until Zayn approves it.

create table if not exists public.careers_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  role_interest text not null,
  portfolio_url text,
  note text,
  created_at timestamptz not null default now()
);

alter table public.careers_applications enable row level security;

revoke all on public.careers_applications from anon, authenticated;

create policy careers_applications_admin_select
  on public.careers_applications for select
  using (public.current_app_role() = 'admin');

grant select on public.careers_applications to authenticated;
