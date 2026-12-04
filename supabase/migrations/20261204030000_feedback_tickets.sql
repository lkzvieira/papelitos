-- Feedback as tickets: stars for "feedback", seen/resolved flags (resolved = archive), title optional for "feedback".
alter table public.feedback add column if not exists stars smallint check (stars between 1 and 5);
alter table public.feedback add column if not exists seen boolean not null default false;
alter table public.feedback alter column title drop not null;
alter table public.feedback drop constraint if exists feedback_title_check;
alter table public.feedback add constraint feedback_title_check check (title is null or char_length(title) between 1 and 120);
alter table public.feedback add constraint feedback_stars_needed check (kind <> 'feedback' or stars is not null) not valid; -- old feedbacks have no stars
alter table public.feedback add constraint feedback_title_needed check (kind = 'feedback' or title is not null);

drop function if exists public.submit_feedback(text, text, text, text, text, text, text);
create or replace function public.submit_feedback(p_kind text, p_name text, p_title text, p_body text, p_stars int, p_lang text, p_page text, p_user_agent text)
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
  insert into public.feedback (kind, name, title, body, stars, lang, page, user_agent)
  values (p_kind, nullif(left(btrim(coalesce(p_name, '')), 60), ''), nullif(left(btrim(coalesce(p_title, '')), 120), ''),
          left(btrim(p_body), 4000), case when p_kind = 'feedback' then p_stars end,
          left(p_lang, 5), left(p_page, 200), left(p_user_agent, 300))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_feedback(text, text, text, text, int, text, text, text) from public;
grant execute on function public.submit_feedback(text, text, text, text, int, text, text, text) to anon, authenticated;

drop function if exists public.admin_feedback_set(bigint, text);
create or replace function public.admin_feedback_update(p_id bigint, p_seen boolean, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.feedback
  set seen = p_seen or p_done, status = case when p_done then 'done' else 'new' end
  where id = p_id;
end;
$$;
revoke all on function public.admin_feedback_update(bigint, boolean, boolean) from public, anon;
grant execute on function public.admin_feedback_update(bigint, boolean, boolean) to authenticated;
