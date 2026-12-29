-- Leaderboard rows are opt-in and show the ISO display name only.

alter table public.isos
  add column if not exists leaderboard_opt_in boolean not null default false;

create or replace function public.iso_public_leaderboard(period text default 'all_time')
returns table (
  display_name text,
  enrolled_debt numeric,
  active_enrollments integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.display_name,
    coalesce(sum((
      select coalesce(sum(d.current_balance), 0)
      from public.merchant_debts d
      where d.merchant_id = m.id
    )) filter (
      where m.enrollment_status = 'active'
        and (
          period <> 'month'
          or coalesce(m.enrolled_at, m.updated_at) >= date_trunc('month', now())
        )
    ), 0) as enrolled_debt,
    coalesce(count(m.id) filter (
      where m.enrollment_status = 'active'
        and (
          period <> 'month'
          or coalesce(m.enrolled_at, m.updated_at) >= date_trunc('month', now())
        )
    ), 0)::integer as active_enrollments
  from public.isos i
  left join public.merchants m on m.iso_id = i.id
  where i.leaderboard_opt_in = true
    and nullif(i.display_name, '') is not null
  group by i.id, i.display_name
  order by enrolled_debt desc, active_enrollments desc, display_name;
$$;

revoke all on function public.iso_public_leaderboard(text) from public, anon;
grant execute on function public.iso_public_leaderboard(text) to authenticated, service_role;
