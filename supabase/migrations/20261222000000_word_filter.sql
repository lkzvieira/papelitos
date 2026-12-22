-- Word filter: offensive words are refused when a player writes them, and every refused
-- text is kept for the admin, who can release false positives. Who wrote it is not stored.

create table public.blocked_terms (
  id bigint generated always as identity primary key,
  term text not null unique,            -- as returned by clean_word()
  category text not null check (category in ('racismo', 'homofobia', 'misoginia', 'palavrao', 'outros')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.blocked_words (
  id bigint generated always as identity primary key,
  norm text not null unique,
  display text not null,
  lang text not null,
  term text not null,
  category text not null,
  tries integer not null default 1,
  released boolean not null default false,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table public.blocked_terms enable row level security;
alter table public.blocked_words enable row level security;
revoke all on public.blocked_terms, public.blocked_words from anon, authenticated;

-- No accents, letters written as numbers undone (put4), punctuation as spaces, "aaaa" as "a".
create function public.clean_word(t text) returns text
language sql immutable set search_path to '' as $$
  select trim(regexp_replace(regexp_replace(
    translate(public.normalize_word(coalesce(t, '')), '@$01345', 'asoieas'),
    '[^a-z0-9]+', ' ', 'g'), '(.)\1{2,}', '\1', 'g'))
$$;

/** Returns the texts the filter refuses, and records them. Only whole words count (plural included). */
create function public.check_words(p_texts text[], p_lang text, p_log boolean default true)
returns table (blocked text, term text, category text)
language plpgsql security definer set search_path to '' as $$
begin
  return query
  with input as (
    select distinct on (public.normalize_word(x)) trim(x) as txt, public.normalize_word(x) as n, public.clean_word(x) as c
    from unnest(p_texts) x where trim(coalesce(x, '')) <> ''
  ),
  hit as (
    select distinct on (i.n) i.txt, i.n, b.term as bterm, b.category as bcat
    from input i
    cross join lateral (values (i.c), (case when i.c ~ '^\S( \S)+$' then replace(i.c, ' ', '') end)) v(s)
    join public.blocked_terms b on b.active
      and (' ' || v.s || ' ' like '% ' || b.term || ' %' or ' ' || v.s || ' ' like '% ' || b.term || 's %')
    where not exists (select 1 from public.blocked_words w where w.norm = i.n and w.released)
    order by i.n, length(b.term) desc
  ),
  log as (
    insert into public.blocked_words as w (norm, display, lang, term, category)
    select h.n, left(h.txt, 80), p_lang, h.bterm, h.bcat from hit h where p_log
    on conflict (norm) do update set tries = w.tries + 1, last_seen = now(), term = excluded.term, category = excluded.category
  )
  select h.txt, h.bterm, h.bcat from hit h;
end $$;
revoke all on function public.check_words(text[], text, boolean) from public, anon, authenticated;
grant execute on function public.check_words(text[], text, boolean) to service_role;

create function public.admin_blocked_words() returns setof public.blocked_words
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select * from public.blocked_words order by last_seen desc limit 500;
end $$;

create function public.admin_blocked_release(p_id bigint, p_released boolean) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.blocked_words set released = p_released where id = p_id;
end $$;

create function public.admin_filter_terms() returns setof public.blocked_terms
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select * from public.blocked_terms order by category, term;
end $$;

create function public.admin_filter_add(p_term text, p_category text) returns void
language plpgsql security definer set search_path to '' as $$
declare t text := public.clean_word(p_term);
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if length(t) < 2 then raise exception 'too_short'; end if;
  insert into public.blocked_terms (term, category) values (left(t, 60), p_category)
  on conflict (term) do update set active = true, category = excluded.category;
end $$;

create function public.admin_filter_set(p_id bigint, p_active boolean) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.blocked_terms set active = p_active where id = p_id;
end $$;

/** Turns a whole group on or off. */
create function public.admin_filter_group(p_category text, p_active boolean) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.blocked_terms set active = p_active where category = p_category;
end $$;

revoke all on function public.admin_blocked_words(), public.admin_blocked_release(bigint, boolean), public.admin_filter_terms(),
  public.admin_filter_add(text, text), public.admin_filter_set(bigint, boolean), public.admin_filter_group(text, boolean) from public, anon;
grant execute on function public.admin_blocked_words(), public.admin_blocked_release(bigint, boolean), public.admin_filter_terms(),
  public.admin_filter_add(text, text), public.admin_filter_set(bigint, boolean), public.admin_filter_group(text, boolean) to authenticated;

-- Starting list. Left out on purpose because they are everyday words too: macaco, veado, piranha, vaca, galinha, cachorra.
-- Common swearing starts switched off: the filter is about attacks on people, not about bad language between friends.
insert into public.blocked_terms (term, category, active)
select public.clean_word(x), g.category, g.active
from (values
  ('racismo', true, 'crioulo,crioula,criolinho,preto macaco,negro macaco,macaco preto,preta macaca,negra macaca,preto fedido,preta fedida,negro fedido,preto imundo,negro imundo,negro safado,volta pra senzala,volta pra africa,cabelo de bombril,cabelo ruim,servico de preto,coisa de preto,judeu imundo,supremacia branca,poder branco,heil hitler,sieg heil,ku klux klan,white power,white supremacy,nigger,nigga,niggers,chink,gook,spic,kike,wetback,raghead,towelhead,beaner,darkie,jigaboo,porch monkey,sand nigger'),
  ('homofobia', true, 'viado,viada,viadinho,viadao,viadagem,viadasso,bicha,bichinha louca,bichona,bichola,boiola,baitola,baitolo,boiolagem,sapatao,sapatona,sapatoes,traveco,travecao,mulher macho,cura gay,faggot,fag,faggy,dyke,tranny,trannies,shemale,ladyboy'),
  ('misoginia', true, 'puta,putinha,putona,putiane,vadia,vadiazinha,vagabunda,piriguete,arrombada,biscate,quenga,rameira,rapariga safada,mulher de malandro,lugar de mulher e na cozinha,feminazi,mal comida,bitch,bitches,slut,slutty,whore,cunt,thot,skank'),
  ('palavrao', false, 'porra,caralho,merda,bosta,foda,foder,fodase,foda se,fodido,cu,cuzao,buceta,boceta,xoxota,piroca,pica,rola,punheta,siririca,cacete,arrombado,desgracado,filho da puta,fdp,vai tomar no cu,fuck,fucking,fucker,motherfucker,shit,bullshit,asshole,dick,cock,pussy,bastard'),
  ('outros', true, 'retardado mental,mongoloide,estuprador,estupro,estuprar,pedofilo,pedofilia,rape,rapist,pedophile,retard')
) g(category, active, list), unnest(string_to_array(g.list, ',')) x
on conflict (term) do nothing;
