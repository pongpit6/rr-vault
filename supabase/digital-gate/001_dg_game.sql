-- Digital Gate (V42) in LifeQuest: private game schema. Owner decisions 21 Dec 2026.
-- All Digimon data and images stay private: nothing in this repo names them; the app reads them only
-- through the dg_* functions below, which allow the owner's account alone (dg_game.owners).
-- Tables have RLS on and no policies, and the schema is not exposed: no direct table access at all.

create schema if not exists dg_game;
revoke all on schema dg_game from public, anon, authenticated;

create table if not exists dg_game.owners (user_id uuid primary key, added_at timestamptz not null default now());

-- V42 data files (catalog/atlas/entries/combat/cast/drops/items/...), gzip, keyed by name, cached on device by sha256
create table if not exists dg_game.packs (
  name text primary key, version text not null, sha256 text not null, bytes int not null,
  gz bytea not null, updated_at timestamptz not null default now());

-- one save per player, optimistic revision for cross-device play
create table if not exists dg_game.saves (
  user_id uuid primary key, data jsonb not null default '{}'::jsonb, rev bigint not null default 0,
  updated_at timestamptz not null default now());

-- a Digimon life and its history; the source never mixes (V42 §6): demo, simulated (in-game life),
-- manual (player-entered), device_verified (read from a real device)
create table if not exists dg_game.lives (
  id uuid primary key default gen_random_uuid(), user_id uuid not null,
  source text not null check (source in ('demo','simulated','manual','device_verified')),
  model text, entry_key text, data jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create table if not exists dg_game.life_events (
  id bigserial primary key, user_id uuid not null, life_id uuid references dg_game.lives(id),
  request_id uuid not null unique, kind text not null,
  source text not null check (source in ('demo','simulated','manual','device_verified')),
  data jsonb not null default '{}'::jsonb, at timestamptz not null default now());

-- rewards: one receipt per (player, enemy, Bangkok day); request ids make every write run once
create table if not exists dg_game.receipts (
  user_id uuid not null, enemy_id text not null, day date not null, request_id uuid not null unique,
  result jsonb not null, at timestamptz not null default now(), primary key (user_id, enemy_id, day));
create table if not exists dg_game.inventory (
  user_id uuid not null, item_id text not null, qty int not null default 0 check (qty >= 0), primary key (user_id, item_id));
create table if not exists dg_game.pity (
  user_id uuid not null, enemy_id text not null, misses int not null default 0 check (misses >= 0), primary key (user_id, enemy_id));

alter table dg_game.owners enable row level security;
alter table dg_game.packs enable row level security;
alter table dg_game.saves enable row level security;
alter table dg_game.lives enable row level security;
alter table dg_game.life_events enable row level security;
alter table dg_game.receipts enable row level security;
alter table dg_game.inventory enable row level security;
alter table dg_game.pity enable row level security;

create or replace function public.dg_is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from dg_game.owners o where o.user_id = (select auth.uid()))
$$;

create or replace function public.dg_pack_list() returns table(name text, version text, sha256 text, bytes int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select p.name, p.version, p.sha256, p.bytes from dg_game.packs p order by p.name;
end $$;

create or replace function public.dg_pack(p_name text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r text;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  select encode(p.gz, 'base64') into r from dg_game.packs p where p.name = p_name;
  return r;
end $$;

create or replace function public.dg_sprite_index() returns table(asset_id text, model text, sha256 text, width int, height int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select f.asset_id, f.model, f.sha256, f.width, f.height from dg_reference.sprite_file_v3 f order by f.asset_id;
end $$;

-- up to 400 images per call; the app keeps them in IndexedDB by sha256 and only asks for missing ones
create or replace function public.dg_sprites(p_sha text[]) returns table(sha256 text, b64 text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  if coalesce(array_length(p_sha, 1), 0) > 400 then raise exception 'dg: too many sprites in one call'; end if;
  return query select g.sha256, encode(g.payload, 'base64') from dg_reference.sprite_gif_v3 g where g.sha256 = any(p_sha);
end $$;

create or replace function public.dg_save_get() returns table(data jsonb, rev bigint, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select s.data, s.rev, s.updated_at from dg_game.saves s where s.user_id = (select auth.uid());
end $$;

-- write only if the caller saw the latest revision; returns the new rev, or null on a conflict (reload and merge)
create or replace function public.dg_save_put(p_data jsonb, p_rev bigint) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); r bigint;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  if p_rev = 0 then
    insert into dg_game.saves(user_id, data, rev) values (uid, p_data, 1) on conflict (user_id) do nothing returning rev into r;
  else
    update dg_game.saves set data = p_data, rev = rev + 1, updated_at = now() where user_id = uid and rev = p_rev returning rev into r;
  end if;
  return r;
end $$;

-- life history: each request id runs once; a repeat returns the first result
create or replace function public.dg_life_start(p_request uuid, p_source text, p_model text, p_entry text, p_data jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lid uuid;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  -- device_verified is never accepted from the page; the Phase 5 device reader gets its own function
  if p_source not in ('demo', 'simulated', 'manual') then raise exception 'dg: source not allowed here'; end if;
  select e.life_id into lid from dg_game.life_events e where e.request_id = p_request and e.user_id = uid;
  if found then return lid; end if;
  insert into dg_game.lives(user_id, source, model, entry_key, data) values (uid, p_source, p_model, p_entry, coalesce(p_data, '{}'::jsonb)) returning id into lid;
  insert into dg_game.life_events(user_id, life_id, request_id, kind, source, data) values (uid, lid, p_request, 'start', p_source, coalesce(p_data, '{}'::jsonb));
  return lid;
end $$;

create or replace function public.dg_life_event(p_request uuid, p_life uuid, p_kind text, p_data jsonb) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); src text; eid bigint;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  select e.id into eid from dg_game.life_events e where e.request_id = p_request and e.user_id = uid;
  if found then return eid; end if;
  select l.source into src from dg_game.lives l where l.id = p_life and l.user_id = uid;
  if src is null then raise exception 'dg: no such life'; end if;
  insert into dg_game.life_events(user_id, life_id, request_id, kind, source, data) values (uid, p_life, p_request, p_kind, src, coalesce(p_data, '{}'::jsonb)) returning id into eid;
  return eid;
end $$;

create or replace function public.dg_lives() returns table(id uuid, source text, model text, entry_key text, data jsonb, created_at timestamptz, events jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select l.id, l.source, l.model, l.entry_key, l.data, l.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'data', e.data, 'at', e.at) order by e.id) from dg_game.life_events e where e.life_id = l.id), '[]'::jsonb)
  from dg_game.lives l where l.user_id = (select auth.uid()) order by l.created_at;
end $$;

create or replace function public.dg_inventory() returns table(item_id text, qty int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select i.item_id, i.qty from dg_game.inventory i where i.user_id = (select auth.uid()) and i.qty > 0 order by i.item_id;
end $$;

revoke all on function public.dg_is_owner(), public.dg_pack_list(), public.dg_pack(text), public.dg_sprite_index(), public.dg_sprites(text[]),
  public.dg_save_get(), public.dg_save_put(jsonb, bigint), public.dg_life_start(uuid, text, text, text, jsonb),
  public.dg_life_event(uuid, uuid, text, jsonb), public.dg_lives(), public.dg_inventory() from public, anon;
grant execute on function public.dg_is_owner(), public.dg_pack_list(), public.dg_pack(text), public.dg_sprite_index(), public.dg_sprites(text[]),
  public.dg_save_get(), public.dg_save_put(jsonb, bigint), public.dg_life_start(uuid, text, text, text, jsonb),
  public.dg_life_event(uuid, uuid, text, jsonb), public.dg_lives(), public.dg_inventory() to authenticated;

-- Battle rewards (receipts, drops, pity) are written in Phase 2 by a server-side replay of the battle with the
-- V42 engine, never from values the page sends. Until then the tables above stay empty.

-- Applied 21 Dec 2026 as migration dg_game_v42_phase1. The owner row is inserted separately (not kept in this public repo).
-- V42 data packs (47 files, 7.9 MB raw / 840 KB gzip) were uploaded once through a token-guarded temporary function
-- that was dropped right after; every pack was re-hashed against the local V42 package (identical).
