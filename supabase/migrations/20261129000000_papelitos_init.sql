-- Papelitos: rooms with server-authoritative state.
--   room_state   full game state (secret words included). Only the Edge Function (service role) can touch it.
--   rooms        public view of the room, readable by anyone, pushed via Realtime.
--   room_private per-player view (own papelitos and hand), readable only by that player.

create table if not exists public.rooms (
  code        text primary key,
  public      jsonb not null,
  version     integer not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.room_state (
  code     text primary key references public.rooms(code) on delete cascade,
  state    jsonb not null,
  version  integer not null
);

create table if not exists public.room_private (
  code       text not null references public.rooms(code) on delete cascade,
  player_id  uuid not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (code, player_id)
);

alter table public.rooms enable row level security;
alter table public.room_state enable row level security;
alter table public.room_private enable row level security;

drop policy if exists "rooms are public" on public.rooms;
create policy "rooms are public" on public.rooms for select using (true);

drop policy if exists "own private view" on public.room_private;
create policy "own private view" on public.room_private for select using ((select auth.uid()) = player_id);
-- room_state has no policies: invisible to clients.

-- Realtime pushes changes on these two tables (RLS still applies to subscribers).
do $$
begin
  begin
    alter publication supabase_realtime add table public.rooms;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.room_private;
  exception when duplicate_object then null;
  end;
end $$;

-- Atomic commit with optimistic concurrency: fails (returns false) if someone else
-- changed the room since `p_old_version` was read. The Edge Function then retries.
create or replace function public.commit_room(
  p_code text,
  p_old_version integer,
  p_state jsonb,
  p_public jsonb,
  p_privates jsonb  -- [{ "player_id": uuid, "data": {...} }]
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new integer := (p_state->>'version')::integer;
begin
  update room_state set state = p_state, version = v_new
   where code = p_code and version = p_old_version;
  if not found then
    return false;
  end if;

  update rooms set public = p_public, version = v_new, updated_at = now() where code = p_code;

  insert into room_private (code, player_id, data, updated_at)
  select p_code, (x->>'player_id')::uuid, x->'data', now()
    from jsonb_array_elements(coalesce(p_privates, '[]'::jsonb)) x
  on conflict (code, player_id) do update set data = excluded.data, updated_at = now();

  return true;
end $$;

revoke all on function public.commit_room(text, integer, jsonb, jsonb, jsonb) from public, anon, authenticated;

-- Housekeeping: rooms idle for more than 2 days can be removed (run manually or via pg_cron).
create or replace function public.cleanup_old_rooms() returns integer
language sql
security definer
set search_path = public
as $$
  with d as (delete from rooms where updated_at < now() - interval '2 days' returning 1)
  select count(*)::integer from d;
$$;

revoke all on function public.cleanup_old_rooms() from public, anon, authenticated;
