-- Admin hardening.
-- 1) An admin who turned on two-step sign-in counts as admin only after typing the code (aal2).
--    Knowing the password alone opens nothing.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid())
    and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;

-- 2) Players' accounts get no direct table access beyond reading their room.
--    (RLS already refused it; this is a second lock.)
revoke all on public.admin_invites, public.admins, public.app_settings, public.feedback, public.game_history, public.game_words,
  public.games, public.room_state, public.suggestions, public.words from anon, authenticated;
revoke all on public.rooms, public.room_private from anon, authenticated;
grant select on public.rooms, public.room_private to anon, authenticated;
