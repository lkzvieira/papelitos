-- Bug reports, suggestions and feedback sent from the "Bug / feedback" form (#/feedback).
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('bug', 'suggestion', 'feedback')),
  name text check (char_length(name) <= 60),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 4000),
  lang text,
  page text,
  user_agent text,
  status text not null default 'new' check (status in ('new', 'done'))
);
alter table public.feedback enable row level security;
-- No direct access: sending and reading go through the functions below.

-- Anyone can send (no login needed). Basic flood guard: at most 30 per 10 minutes in total.
create or replace function public.submit_feedback(p_kind text, p_name text, p_title text, p_body text, p_lang text, p_page text, p_user_agent text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare v_id bigint;
begin
  if (select count(*) from public.feedback where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too_many';
  end if;
  insert into public.feedback (kind, name, title, body, lang, page, user_agent)
  values (p_kind, nullif(left(btrim(coalesce(p_name, '')), 60), ''), left(btrim(p_title), 120), left(btrim(p_body), 4000),
          left(p_lang, 5), left(p_page, 200), left(p_user_agent, 300))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_feedback(text, text, text, text, text, text, text) from public;
grant execute on function public.submit_feedback(text, text, text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_feedback()
returns setof public.feedback
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select * from public.feedback order by created_at desc limit 500;
end;
$$;
revoke all on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;

create or replace function public.admin_feedback_set(p_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.feedback set status = p_status where id = p_id;
end;
$$;
revoke all on function public.admin_feedback_set(bigint, text) from public, anon;
grant execute on function public.admin_feedback_set(bigint, text) to authenticated;
