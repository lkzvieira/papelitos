-- "Me dá uma ideia": suggestion pool.
-- Starts from a curated list (app/src/data/suggestions.ts, seeded below) and also draws
-- from the global word bank: public words used in at least 2 different games
-- (one-off inside jokes stay out). Admins can switch suggestions on/off and add new ones.

create table if not exists public.suggestions (
  id bigserial primary key,
  text text not null,
  norm text generated always as (public.normalize_word(text)) stored,
  lang text not null check (lang in ('pt', 'en')),
  category text not null default 'outros',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (norm, lang)
);
alter table public.suggestions enable row level security;

-- Random suggestions for the phone. Skips words already written in the room
-- (so nobody gets a duplicate) and anything passed in p_exclude (already shown).
create or replace function public.suggest_words(
  p_lang text,
  p_letter text default null,
  p_code text default null,
  p_count int default 3,
  p_exclude text[] default '{}'
)
returns table (text text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  letter text := lower(nullif(trim(coalesce(p_letter, '')), ''));
begin
  return query
  with pool as (
    select s.text, s.norm from public.suggestions s
    where s.active and s.lang = p_lang
    union
    select w.display, w.norm from public.words w
    where w.status = 'public' and w.lang = p_lang and w.games_count >= 2
  ),
  taken as (
    select public.normalize_word(c ->> 'text') as norm
    from public.room_state rs, jsonb_array_elements(rs.state -> 'cards') c
    where p_code is not null and rs.code = upper(p_code)
    union
    select public.normalize_word(x) from unnest(coalesce(p_exclude, '{}')) x
  ),
  candidates as (
    select distinct on (p.norm) p.text, p.norm from pool p
    where (letter is null or left(p.norm, 1) = letter)
      and p.norm not in (select t.norm from taken t where t.norm is not null)
  )
  select c.text from candidates c
  order by random()
  limit least(greatest(coalesce(p_count, 3), 1), 10);
end;
$$;
revoke all on function public.suggest_words(text, text, text, int, text[]) from public, anon;
grant execute on function public.suggest_words(text, text, text, int, text[]) to authenticated;

-- Admin: manage the suggestion list.
create or replace function public.admin_suggestions(p_search text default '', p_lang text default null)
returns table (id bigint, text text, lang text, category text, active boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select s.id, s.text, s.lang, s.category, s.active from public.suggestions s
    where (coalesce(p_search, '') = '' or s.norm like '%' || public.normalize_word(p_search) || '%')
      and (p_lang is null or s.lang = p_lang)
    order by s.lang, s.category, s.norm
    limit 1000;
end;
$$;

create or replace function public.admin_suggestion_set(p_id bigint, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.suggestions set active = p_active where id = p_id;
end;
$$;

create or replace function public.admin_suggestion_add(p_text text, p_lang text, p_category text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if trim(coalesce(p_text, '')) = '' then raise exception 'empty'; end if;
  insert into public.suggestions (text, lang, category)
  values (trim(p_text), p_lang, coalesce(nullif(trim(p_category), ''), 'outros'))
  on conflict (norm, lang) do update set active = true;
end;
$$;

revoke all on function public.admin_suggestions(text, text) from public, anon;
revoke all on function public.admin_suggestion_set(bigint, boolean) from public, anon;
revoke all on function public.admin_suggestion_add(text, text, text) from public, anon;
grant execute on function public.admin_suggestions(text, text) to authenticated;
grant execute on function public.admin_suggestion_set(bigint, boolean) to authenticated;
grant execute on function public.admin_suggestion_add(text, text, text) to authenticated;
