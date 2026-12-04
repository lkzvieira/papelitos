-- Ranking switch (Admin > Área de teste), off until there is moderation.
insert into public.app_settings (key, value) values ('ranking_enabled', 'false'::jsonb)
on conflict (key) do nothing;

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
  if p_key not in ('demo_enabled', 'ranking_enabled') then
    raise exception 'unknown_setting';
  end if;
  if jsonb_typeof(p_value) <> 'boolean' then
    raise exception 'bad_value';
  end if;
  insert into public.app_settings (key, value, updated_at, updated_by)
  values (p_key, p_value, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  return public.get_app_settings();
end;
$$;
-- Supabase grants new functions to anon by default; admins are never anonymous visitors.
revoke all on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;
