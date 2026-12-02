-- Public word ranking: public words by how many different games used them.
-- Returns the top p_limit (optionally filtered by a search) plus, wherever they rank, the
-- words in p_texts (the papelitos of the game that just ended), so the end screen can say
-- where each of them stands. Rank is global within the language filter (ties share a rank).
create or replace function public.word_ranking(
  p_lang text default null,
  p_search text default null,
  p_limit int default 50,
  p_texts text[] default null
)
returns table (rank bigint, display text, lang text, games_count int, norm text, in_top boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select w.display, w.lang, w.games_count, w.norm,
           rank() over (order by w.games_count desc) as rank,
           row_number() over (order by w.games_count desc, w.last_seen desc, w.id) as pos
    from public.words w
    where w.status = 'public'
      and (p_lang is null or w.lang = p_lang)
  ),
  wanted as (
    select public.normalize_word(t) as norm from unnest(coalesce(p_texts, '{}'::text[])) t
  ),
  filtered as (
    select r.*, row_number() over (order by r.pos) as fpos
    from ranked r
    where p_search is null or p_search = ''
       or r.norm like '%' || public.normalize_word(p_search) || '%'
  )
  select f.rank, f.display, f.lang, f.games_count, f.norm, f.fpos <= least(greatest(p_limit, 1), 200) as in_top
  from filtered f
  where f.fpos <= least(greatest(p_limit, 1), 200)
     or f.norm in (select norm from wanted)
  order by f.pos;
$$;

revoke all on function public.word_ranking(text, text, int, text[]) from public;
grant execute on function public.word_ranking(text, text, int, text[]) to anon, authenticated;
