-- Owner's account is the only admin.
insert into public.admins (user_id, email)
values ('802500ac-765e-45db-88fc-4473520c3b41', 'lkzvieira@gmail.com')
on conflict (user_id) do nothing;

-- Only anonymous (player) accounts can be created from now on. Email/password
-- sign-ups are refused unless the email is already in admins.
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
  if exists (select 1 from public.admins a where lower(a.email) = lower(new.email)) then
    return new;
  end if;
  raise exception 'Sign-ups are closed' using errcode = '42501';
end;
$$;

drop trigger if exists block_non_anonymous_signup on auth.users;
create trigger block_non_anonymous_signup
before insert on auth.users
for each row execute function public.block_non_anonymous_signup();

revoke all on function public.block_non_anonymous_signup() from public, anon, authenticated;
