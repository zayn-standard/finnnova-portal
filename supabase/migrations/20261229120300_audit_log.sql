-- Append-only audit log. Updates and deletes are rejected in the database.
-- Triggers record inserts and updates on PII-bearing tables.

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  actor_role text,
  action text not null,
  table_name text,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  ip_address inet,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists audit_logs_occurred_at_idx on public.audit_logs (occurred_at desc);
create index if not exists audit_logs_table_record_idx on public.audit_logs (table_name, record_id);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$;

drop trigger if exists audit_logs_no_update on public.audit_logs;
create trigger audit_logs_no_update
before update on public.audit_logs
for each row execute function public.prevent_audit_log_mutation();

drop trigger if exists audit_logs_no_delete on public.audit_logs;
create trigger audit_logs_no_delete
before delete on public.audit_logs
for each row execute function public.prevent_audit_log_mutation();

revoke update, delete, truncate on public.audit_logs from public, anon, authenticated;

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid;
  role_name text;
  rec_id text;
begin
  actor := auth.uid();
  select role::text into role_name from public.profiles where id = actor;

  if tg_op = 'DELETE' then
    rec_id := old.id::text;
    insert into public.audit_logs (
      actor_id, actor_role, action, table_name, record_id, old_data, new_data
    ) values (
      actor, role_name, tg_table_name || '.delete', tg_table_name, rec_id, to_jsonb(old), null
    );
    return old;
  elsif tg_op = 'UPDATE' then
    rec_id := new.id::text;
    insert into public.audit_logs (
      actor_id, actor_role, action, table_name, record_id, old_data, new_data
    ) values (
      actor, role_name, tg_table_name || '.update', tg_table_name, rec_id, to_jsonb(old), to_jsonb(new)
    );
    return new;
  else
    rec_id := new.id::text;
    insert into public.audit_logs (
      actor_id, actor_role, action, table_name, record_id, old_data, new_data
    ) values (
      actor, role_name, tg_table_name || '.insert', tg_table_name, rec_id, null, to_jsonb(new)
    );
    return new;
  end if;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'isos',
    'merchants',
    'merchant_entities',
    'merchant_bank_statement_addresses',
    'merchant_debts',
    'qualification_results',
    'plan_cost_sheets',
    'disclosure_acceptances',
    'verbal_yes_records',
    'signer_verifications',
    'esign_packets',
    'reliant_accounts',
    'step_completions'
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
