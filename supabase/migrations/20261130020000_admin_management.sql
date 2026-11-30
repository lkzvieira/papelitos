-- Admins can add other admins from the admin area (through the `admin` Edge Function).
-- The function first writes an invite, so the sign-up block lets that one email through.
create table if not exists public.admin_invites (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.admin_invites enable row level security;

create or replace function public.block_non_anonymous_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;
  if exists (select 1 from public.admins a where lower(a.email) = lower(new.email))
     or exists (select 1 from public.admin_invites i where lower(i.email) = lower(new.email) and i.created_at > now() - interval '5 minutes') then
    return new;
  end if;
  raise exception 'Sign-ups are closed' using errcode = '42501';
end;
$$;

create or replace function public.admin_list()
returns table (user_id uuid, email text, added_at timestamptz, last_sign_in_at timestamptz, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select a.user_id, coalesce(u.email, a.email)::text, a.added_at, u.last_sign_in_at, a.user_id = auth.uid()
    from public.admins a
    left join auth.users u on u.id = a.user_id
    order by a.added_at;
end;
$$;
revoke all on function public.admin_list() from public, anon;
grant execute on function public.admin_list() to authenticated;
