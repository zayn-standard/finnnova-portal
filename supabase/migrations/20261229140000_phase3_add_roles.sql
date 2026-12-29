-- New roles must be committed before later migrations reference them.
-- Do not edit earlier migrations; all 11 existing files are already applied.

alter type public.app_role add value if not exists 'negotiator';
alter type public.app_role add value if not exists 'compliance';
