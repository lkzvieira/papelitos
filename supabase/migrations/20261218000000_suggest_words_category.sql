-- Category mode: "Me dá uma ideia" can be limited to one theme of the suggestion list
-- (p_category = the suggestions.category name, e.g. 'comida e bebida'). With a theme, only the
-- curated list is used (words from the word bank have no theme). Without one, nothing changes.
drop function if exists public.suggest_words(text, text, text, int, text[]);

create or replace function public.suggest_words(
  p_lang text,
  p_letter text default null,
  p_code text default null,
  p_count int default 3,
  p_exclude text[] default '{}',
  p_category text default null
)
returns table (text text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  letter text := lower(nullif(trim(coalesce(p_letter, '')), ''));
  theme text := lower(nullif(trim(coalesce(p_category, '')), ''));
begin
  return query
  with pool as (
    select s.text, s.norm from public.suggestions s
    where s.active and s.lang = p_lang and (theme is null or lower(s.category) = theme)
    union
    select w.display, w.norm from public.words w
    where theme is null and w.status = 'public' and w.lang = p_lang and w.games_count >= 2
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
revoke all on function public.suggest_words(text, text, text, int, text[], text) from public, anon;
grant execute on function public.suggest_words(text, text, text, int, text[], text) to authenticated;
