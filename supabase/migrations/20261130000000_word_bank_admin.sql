-- Global word bank + admin area.
--
-- Every papelito played in an online game is stored forever, normalized, per language,
-- with how many different games used it. Nothing is ever deleted: moderation only
-- changes `status`, which decides what public features (ranking, suggestions) can show.
--
-- Admins are real (email/password) users whose id is listed in `admins`. Everything admin-only goes through
-- security definer functions that check is_admin(); the tables have RLS on and no
-- policies, so the anon/authenticated roles can't read or write them directly.

create extension if not exists unaccent with schema extensions;

-- Keyed by user id (not email), added by hand after checking the account is really the owner's.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create table if not exists public.games (
  id bigserial primary key,
  room_code text not null,
  room_created_at bigint not null,   -- State.createdAt: room codes get reused, this makes a game unique
  game_number int not null,
  lang text not null check (lang in ('pt', 'en')),
  mode text not null default 'classic',
  letter text,
  players int not null,
  played_at timestamptz not null default now(),
  unique (room_code, room_created_at, game_number)
);
alter table public.games enable row level security;

create table if not exists public.words (
  id bigserial primary key,
  norm text not null,                 -- lowercase, no accents, single spaces
  lang text not null check (lang in ('pt', 'en')),
  display text not null,              -- how it was first written
  games_count int not null default 0, -- number of different games that used it
  status text not null default 'public' check (status in ('public', 'hidden', 'reported')),
  reports int not null default 0,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (norm, lang)
);
alter table public.words enable row level security;
create index if not exists words_lang_count on public.words (lang, games_count desc);

create table if not exists public.game_words (
  game_id bigint not null references public.games (id) on delete cascade,
  word_id bigint not null references public.words (id) on delete cascade,
  primary key (game_id, word_id)
);
alter table public.game_words enable row level security;

-- Same normalization as normalizeWord() in the engine.
create or replace function public.normalize_word(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, t)), '\s+', ' ', 'g'))
$$;

-- Called by the game Edge Function (service role) when a game starts.
-- Idempotent: the same game is only counted once.
create or replace function public.record_game(
  p_room_code text,
  p_room_created_at bigint,
  p_game_number int,
  p_lang text,
  p_mode text,
  p_letter text,
  p_players int,
  p_words text[]
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  g_id bigint;
  w text;
  n text;
  w_id bigint;
begin
  insert into public.games (room_code, room_created_at, game_number, lang, mode, letter, players)
  values (p_room_code, p_room_created_at, p_game_number, p_lang, coalesce(p_mode, 'classic'), p_letter, p_players)
  on conflict (room_code, room_created_at, game_number) do nothing
  returning id into g_id;
  if g_id is null then
    return null; -- already recorded
  end if;

  foreach w in array p_words loop
    n := public.normalize_word(w);
    continue when n = '';
    insert into public.words (norm, lang, display)
    values (n, p_lang, trim(w))
    on conflict (norm, lang) do update set last_seen = now()
    returning id into w_id;
    insert into public.game_words (game_id, word_id) values (g_id, w_id)
    on conflict do nothing;
  end loop;

  update public.words wd
  set games_count = (select count(*) from public.game_words gw where gw.word_id = wd.id)
  where wd.id in (select word_id from public.game_words where game_id = g_id);

  return g_id;
end;
$$;
revoke all on function public.record_game(text, bigint, int, text, text, text, int, text[]) from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid())
$$;

create or replace function public.admin_stats()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return json_build_object(
    'games', (select count(*) from public.games),
    'words', (select count(*) from public.words),
    'words_pt', (select count(*) from public.words where lang = 'pt'),
    'words_en', (select count(*) from public.words where lang = 'en'),
    'hidden', (select count(*) from public.words where status = 'hidden'),
    'reported', (select count(*) from public.words where status = 'reported'),
    'last_game', (select max(played_at) from public.games)
  );
end;
$$;

create or replace function public.admin_words(
  p_search text default '',
  p_lang text default null,
  p_status text default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (id bigint, display text, norm text, lang text, games_count int, status text, reports int, last_seen timestamptz, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select w.id, w.display, w.norm, w.lang, w.games_count, w.status, w.reports, w.last_seen, count(*) over () as total
    from public.words w
    where (coalesce(p_search, '') = '' or w.norm like '%' || public.normalize_word(p_search) || '%')
      and (p_lang is null or w.lang = p_lang)
      and (p_status is null or w.status = p_status)
    order by w.games_count desc, w.last_seen desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_set_word_status(p_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_status not in ('public', 'hidden', 'reported') then raise exception 'bad_status'; end if;
  update public.words set status = p_status, reports = case when p_status = 'public' then 0 else reports end where id = p_id;
end;
$$;

create or replace function public.admin_games(p_limit int default 20)
returns table (id bigint, room_code text, game_number int, lang text, mode text, letter text, players int, played_at timestamptz, words int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select g.id, g.room_code, g.game_number, g.lang, g.mode, g.letter, g.players, g.played_at,
      (select count(*)::int from public.game_words gw where gw.game_id = g.id)
    from public.games g
    order by g.played_at desc
    limit least(greatest(p_limit, 1), 100);
end;
$$;

revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_words(text, text, text, int, int) from public, anon;
revoke all on function public.admin_set_word_status(bigint, text) from public, anon;
revoke all on function public.admin_games(int) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_words(text, text, text, int, int) to authenticated;
grant execute on function public.admin_set_word_status(bigint, text) to authenticated;
grant execute on function public.admin_games(int) to authenticated;

-- (applied as a follow-up migration) is_admin is only for signed-in users.
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
