-- Digital Gate round 2 (owner 21 Dec 2026): a personal collection of every real device and every life raised on it.
-- Lives are written by the owner ("manual") now; "device_verified" comes later from the A-Com reader only.
-- V42's in-game simulated lives are dropped (owner: "เอาออกไปเลย"); the page can no longer start them.

create table if not exists dg_game.devices (
  id uuid primary key default gen_random_uuid(), user_id uuid not null,
  model text not null, version text, nickname text, color text, note text,
  archived boolean not null default false, created_at timestamptz not null default now());
alter table dg_game.devices enable row level security;

alter table dg_game.lives add column if not exists device_id uuid references dg_game.devices(id);
alter table dg_game.lives add column if not exists ended_at date;
alter table dg_game.lives add column if not exists end_kind text check (end_kind in ('died', 'finished', 'gate', 'other'));
alter table dg_game.lives add column if not exists started_at date;

drop function if exists public.dg_life_start(uuid, text, text, text, jsonb);

create or replace function public.dg_models() returns table(model text, label text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select m.model, m.label from dg_reference.models m order by m.model;
end $$;

create or replace function public.dg_devices() returns table(id uuid, model text, version text, nickname text, color text, note text, archived boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select d.id, d.model, d.version, d.nickname, d.color, d.note, d.archived, d.created_at
    from dg_game.devices d where d.user_id = (select auth.uid()) order by d.created_at;
end $$;

-- add (p_id null) or edit a device of mine
create or replace function public.dg_device_save(p_id uuid, p_model text, p_version text, p_nickname text, p_color text, p_note text, p_archived boolean) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); r uuid;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  if coalesce(trim(p_model), '') = '' then raise exception 'dg: model required'; end if;
  if p_id is null then
    insert into dg_game.devices(user_id, model, version, nickname, color, note) values (uid, p_model, p_version, p_nickname, p_color, p_note) returning id into r;
  else
    update dg_game.devices set model = p_model, version = p_version, nickname = p_nickname, color = p_color, note = p_note, archived = coalesce(p_archived, archived)
      where id = p_id and user_id = uid returning id into r;
    if r is null then raise exception 'dg: no such device'; end if;
  end if;
  return r;
end $$;

-- a new life on one of my devices, starting at a form (entry key); each request id runs once
create or replace function public.dg_life_begin(p_request uuid, p_device uuid, p_entry text, p_at date, p_note text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lid uuid; mdl text; ver text;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  select e.life_id into lid from dg_game.life_events e where e.request_id = p_request and e.user_id = uid;
  if found then return lid; end if;
  select d.model, d.version into mdl, ver from dg_game.devices d where d.id = p_device and d.user_id = uid;
  if mdl is null then raise exception 'dg: no such device'; end if;
  insert into dg_game.lives(user_id, source, model, entry_key, device_id, started_at, data)
    values (uid, 'manual', mdl, p_entry, p_device, coalesce(p_at, (now() at time zone 'Asia/Bangkok')::date), jsonb_build_object('version', ver, 'note', p_note)) returning id into lid;
  insert into dg_game.life_events(user_id, life_id, request_id, kind, source, data)
    values (uid, lid, p_request, 'form', 'manual', jsonb_build_object('key', p_entry, 'at', coalesce(p_at, (now() at time zone 'Asia/Bangkok')::date), 'note', p_note));
  return lid;
end $$;

-- the life reached a new form, or a note
create or replace function public.dg_life_add(p_request uuid, p_life uuid, p_kind text, p_entry text, p_at date, p_note text) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); eid bigint; src text;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  if p_kind not in ('form', 'note') then raise exception 'dg: kind not allowed'; end if;
  select e.id into eid from dg_game.life_events e where e.request_id = p_request and e.user_id = uid;
  if found then return eid; end if;
  select l.source into src from dg_game.lives l where l.id = p_life and l.user_id = uid;
  if src is null then raise exception 'dg: no such life'; end if;
  insert into dg_game.life_events(user_id, life_id, request_id, kind, source, data)
    values (uid, p_life, p_request, p_kind, src, jsonb_build_object('key', p_entry, 'at', coalesce(p_at, (now() at time zone 'Asia/Bangkok')::date), 'note', p_note)) returning id into eid;
  if p_kind = 'form' then update dg_game.lives set entry_key = p_entry where id = p_life; end if;
  return eid;
end $$;

-- how the life ended (died, finished, sent into the gate, other); null kind reopens it
create or replace function public.dg_life_end(p_life uuid, p_kind text, p_at date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  update dg_game.lives set end_kind = p_kind, ended_at = case when p_kind is null then null else coalesce(p_at, (now() at time zone 'Asia/Bangkok')::date) end
    where id = p_life and user_id = uid;
  if not found then raise exception 'dg: no such life'; end if;
end $$;

-- fix a mis-tap: remove one of my own manual entries (the life's current form follows its latest form)
create or replace function public.dg_event_remove(p_event bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lid uuid;
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  delete from dg_game.life_events where id = p_event and user_id = uid and source = 'manual' returning life_id into lid;
  if lid is null then raise exception 'dg: no such entry'; end if;
  if not exists (select 1 from dg_game.life_events e where e.life_id = lid and e.kind = 'form') then
    delete from dg_game.lives where id = lid and user_id = uid;
  else
    update dg_game.lives set entry_key = (select e.data->>'key' from dg_game.life_events e where e.life_id = lid and e.kind = 'form' order by (e.data->>'at') desc, e.id desc limit 1) where id = lid;
  end if;
end $$;

drop function if exists public.dg_lives();
create or replace function public.dg_lives() returns table(id uuid, source text, model text, entry_key text, device_id uuid, started_at date, ended_at date, end_kind text, data jsonb, created_at timestamptz, events jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dg_is_owner() then raise exception 'dg: not allowed' using errcode = '42501'; end if;
  return query select l.id, l.source, l.model, l.entry_key, l.device_id, l.started_at, l.ended_at, l.end_kind, l.data, l.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'source', e.source, 'data', e.data, 'at', e.at) order by e.id) from dg_game.life_events e where e.life_id = l.id), '[]'::jsonb)
  from dg_game.lives l where l.user_id = (select auth.uid()) order by l.created_at;
end $$;

revoke all on function public.dg_models(), public.dg_devices(), public.dg_device_save(uuid, text, text, text, text, text, boolean),
  public.dg_life_begin(uuid, uuid, text, date, text), public.dg_life_add(uuid, uuid, text, text, date, text), public.dg_life_end(uuid, text, date),
  public.dg_event_remove(bigint), public.dg_lives() from public, anon;
grant execute on function public.dg_models(), public.dg_devices(), public.dg_device_save(uuid, text, text, text, text, text, boolean),
  public.dg_life_begin(uuid, uuid, text, date, text), public.dg_life_add(uuid, uuid, text, text, date, text), public.dg_life_end(uuid, text, date),
  public.dg_event_remove(bigint), public.dg_lives() to authenticated;
