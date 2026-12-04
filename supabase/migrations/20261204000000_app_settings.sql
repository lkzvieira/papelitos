-- App-wide switches the admin can flip (e.g. hide the demo for beta testers).
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.app_settings enable row level security;
-- No direct access: reads and writes go through the functions below.

insert into public.app_settings (key, value) values ('demo_enabled', 'true'::jsonb)
on conflict (key) do nothing;

-- Everyone (players, anonymous) can read the switches.
create or replace function public.get_app_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb) from public.app_settings s
$$;
revoke all on function public.get_app_settings() from public;
grant execute on function public.get_app_settings() to anon, authenticated;

-- Only admins can change them, and only known keys.
create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_key not in ('demo_enabled') then
    raise exception 'unknown_setting';
  end if;
  insert into public.app_settings (key, value, updated_at, updated_by)
  values (p_key, p_value, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  return public.get_app_settings();
end;
$$;
revoke all on function public.admin_set_setting(text, jsonb) from public;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;
