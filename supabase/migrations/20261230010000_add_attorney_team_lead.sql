-- New roles must be committed before later migrations reference them.
-- Repo only. Do not apply to the hosted database from this change.

alter type public.app_role add value if not exists 'attorney';
alter type public.app_role add value if not exists 'team_lead';
