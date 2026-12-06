-- Admin > Histórico de partidas. A snapshot of every game, kept up to date by a trigger on room_state,
-- so it works without touching the game server and survives "Jogar de novo" and room cleanup.
create table if not exists public.game_history (
  id bigint generated always as identity primary key,
  room_code text not null,
  room_created_at bigint not null,
  game_number int not null,
  lang text,
  mode text,
  letter text,
  phase text not null,
  round_index int,
  host_name text,
  players jsonb not null default '[]',   -- [{name, avatar, team}]
  words jsonb not null default '[]',     -- [{text, author}]
  scores jsonb,
  winner smallint,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz,
  unique (room_code, room_created_at, game_number)
);
alter table public.game_history enable row level security;
-- No direct access: admins read it through admin_game_history().

create or replace function public.snapshot_game(s jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_players jsonb;
  v_words jsonb;
  v_host text;
  v_winner smallint;
begin
  if jsonb_array_length(coalesce(s->'players', '[]')) = 0 then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', p->>'name', 'avatar', p->>'avatar', 'team', p->'team') order by (p->>'seq')::int), '[]')
    into v_players from jsonb_array_elements(s->'players') p;
  select coalesce(jsonb_agg(jsonb_build_object('text', c->>'text',
           'author', (select p->>'name' from jsonb_array_elements(s->'players') p where p->>'id' = c->>'authorId' limit 1))), '[]')
    into v_words from jsonb_array_elements(coalesce(s->'cards', '[]')) c;
  select p->>'name' into v_host from jsonb_array_elements(s->'players') p where p->>'id' = s->>'hostId' limit 1;
  if s->>'phase' = 'ended' then
    v_winner := case
      when jsonb_typeof(s->'tiebreakWinner') = 'number' then (s->>'tiebreakWinner')::smallint
      when (s->'scores'->>0)::int > (s->'scores'->>1)::int then 0
      when (s->'scores'->>1)::int > (s->'scores'->>0)::int then 1
    end;
  end if;
  insert into public.game_history as g (room_code, room_created_at, game_number, lang, mode, letter, phase, round_index,
                                        host_name, players, words, scores, winner, ended_at)
  values (s->>'code', (s->>'createdAt')::bigint, coalesce((s->>'game')::int, 1), s->'settings'->>'lang',
          coalesce(s->'settings'->>'mode', 'classic'), s->'settings'->>'letter', s->>'phase', (s->>'roundIndex')::int,
          v_host, v_players, v_words, s->'scores', v_winner, case when s->>'phase' = 'ended' then now() end)
  on conflict (room_code, room_created_at, game_number) do update set
    lang = excluded.lang, mode = excluded.mode, letter = excluded.letter, phase = excluded.phase,
    round_index = excluded.round_index, host_name = excluded.host_name, players = excluded.players,
    words = excluded.words, scores = excluded.scores, winner = excluded.winner, updated_at = now(),
    ended_at = coalesce(g.ended_at, excluded.ended_at);
end;
$$;
revoke all on function public.snapshot_game(jsonb) from public, anon, authenticated;

create or replace function public.room_state_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform public.snapshot_game(new.state);
  exception when others then
    raise warning 'snapshot_game failed: %', sqlerrm; -- never block the game
  end;
  return new;
end;
$$;
revoke all on function public.room_state_snapshot() from public, anon, authenticated;

drop trigger if exists room_state_snapshot on public.room_state;
create trigger room_state_snapshot after insert or update of state on public.room_state
for each row execute function public.room_state_snapshot();

-- Rooms that already exist.
select public.snapshot_game(state) from public.room_state;

create or replace function public.admin_game_history()
returns setof public.game_history
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select * from public.game_history order by updated_at desc limit 300;
end;
$$;
revoke all on function public.admin_game_history() from public, anon;
grant execute on function public.admin_game_history() to authenticated;

-- One-off, run after the backfill above: real dates for the rooms that already existed
-- (the backfill had stamped them all with the migration time).
-- update public.game_history g set started_at = to_timestamp(g.room_created_at / 1000.0),
--   updated_at = coalesce(r.updated_at, to_timestamp(g.room_created_at / 1000.0)),
--   ended_at = case when g.phase = 'ended' then coalesce(r.updated_at, g.ended_at) end
-- from public.rooms r where r.code = g.room_code and g.updated_at = '<migration time>';
