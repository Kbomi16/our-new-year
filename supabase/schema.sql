-- 해돋이 소원 전용 Supabase 프로젝트의 SQL Editor에서 한 번 실행합니다.
-- 다시 실행해도 이미 남긴 소원은 지워지지 않습니다.

create table if not exists public.wishes (
  id bigint generated always as identity primary key,
  nickname text not null,
  memo text not null,
  azimuth double precision not null,
  altitude double precision not null,
  size double precision not null,
  brightness double precision not null,
  twinkle_seed integer not null,
  tint text not null default 'white',
  created_at timestamptz not null default now(),
  visitor_id uuid not null unique,
  browser_key uuid not null unique,
  edit_secret_hash text not null unique,
  deleted_at timestamptz,
  constraint wishes_nickname_check check (
    nickname = btrim(nickname) and char_length(nickname) between 1 and 8
  ),
  constraint wishes_memo_check check (
    memo = btrim(memo) and char_length(memo) between 1 and 80
  ),
  constraint wishes_azimuth_check check (azimuth >= 0 and azimuth < 360),
  constraint wishes_altitude_check check (altitude between 15 and 80),
  constraint wishes_size_check check (size > 0 and size <= 3),
  constraint wishes_brightness_check check (brightness > 0 and brightness <= 1),
  constraint wishes_tint_check check (tint in ('white', 'warm', 'blue'))
);

create index if not exists wishes_created_at_id_idx
  on public.wishes (created_at desc, id desc);

create or replace function public.keep_wish_identity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  new.azimuth := old.azimuth;
  new.altitude := old.altitude;
  new.size := old.size;
  new.brightness := old.brightness;
  new.twinkle_seed := old.twinkle_seed;
  new.tint := old.tint;
  new.visitor_id := old.visitor_id;
  new.browser_key := old.browser_key;
  new.nickname := btrim(new.nickname);
  new.memo := btrim(new.memo);
  return new;
end;
$$;

drop trigger if exists wishes_keep_identity on public.wishes;
create trigger wishes_keep_identity
before update on public.wishes
for each row execute function public.keep_wish_identity();

alter table public.wishes enable row level security;
alter table public.wishes force row level security;

revoke all on table public.wishes from public, anon, authenticated;
grant select (id, nickname, memo, azimuth, altitude, size, brightness, twinkle_seed, tint, created_at)
  on table public.wishes to anon, authenticated;
grant select, insert, update on table public.wishes to service_role;
grant usage, select on sequence public.wishes_id_seq to service_role;

drop policy if exists "누구나 소원을 읽을 수 있다" on public.wishes;
create policy "누구나 소원을 읽을 수 있다"
  on public.wishes for select
  to anon, authenticated
  using (deleted_at is null);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wishes'
  ) then
    alter publication supabase_realtime add table public.wishes;
  end if;
end;
$$;

-- 반짝 보내기 추가. 기존 wishes 테이블이 있는 상태에서 실행합니다.
begin;

alter table public.wishes
  add column if not exists sparkle_count integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'wishes_sparkle_count_check'
      and conrelid = 'public.wishes'::regclass
  ) then
    alter table public.wishes
      add constraint wishes_sparkle_count_check check (sparkle_count >= 0);
  end if;
end;
$$;

grant select (sparkle_count) on table public.wishes to anon, authenticated;

create table if not exists public.wish_sparkles (
  id bigint generated always as identity primary key,
  wish_id bigint not null references public.wishes(id) on delete cascade,
  visitor_id uuid not null,
  browser_key uuid not null,
  created_at timestamptz not null default now(),
  constraint wish_sparkles_wish_visitor_key unique (wish_id, visitor_id),
  constraint wish_sparkles_wish_browser_key unique (wish_id, browser_key)
);

create index if not exists wish_sparkles_visitor_idx
  on public.wish_sparkles (visitor_id);
create index if not exists wish_sparkles_browser_idx
  on public.wish_sparkles (browser_key);

alter table public.wish_sparkles enable row level security;
alter table public.wish_sparkles force row level security;

revoke all on table public.wish_sparkles from public, anon, authenticated;
grant select, insert on table public.wish_sparkles to service_role;
grant usage, select on sequence public.wish_sparkles_id_seq to service_role;

create or replace function public.send_wish_sparkle(
  p_wish_id bigint,
  p_visitor_id uuid,
  p_browser_key uuid
)
returns table (result text, sparkle_count integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  target public.wishes%rowtype;
  next_count integer;
begin
  if p_wish_id is null or p_visitor_id is null or p_browser_key is null then
    return query select 'invalid'::text, 0;
    return;
  end if;

  select w.* into target
  from public.wishes w
  where w.id = p_wish_id
  for update;

  if not found or target.deleted_at is not null then
    return query select 'not_found'::text, 0;
    return;
  end if;

  if target.visitor_id = p_visitor_id or target.browser_key = p_browser_key then
    return query select 'own'::text, target.sparkle_count;
    return;
  end if;

  if exists (
    select 1 from public.wish_sparkles s
    where s.wish_id = p_wish_id
      and (s.visitor_id = p_visitor_id or s.browser_key = p_browser_key)
  ) then
    return query select 'duplicate'::text, target.sparkle_count;
    return;
  end if;

  insert into public.wish_sparkles (wish_id, visitor_id, browser_key)
  values (p_wish_id, p_visitor_id, p_browser_key);

  update public.wishes w
  set sparkle_count = w.sparkle_count + 1
  where w.id = p_wish_id
  returning w.sparkle_count into next_count;

  return query select 'created'::text, next_count;
end;
$$;

revoke all on function public.send_wish_sparkle(bigint, uuid, uuid) from public, anon, authenticated;
grant execute on function public.send_wish_sparkle(bigint, uuid, uuid) to service_role;

commit;

-- 프로필 아이콘. 기존 wishes 테이블이 있는 상태에서 실행합니다.
begin;

alter table public.wishes
  add column if not exists profile text not null default 'star';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'wishes_profile_check'
      and conrelid = 'public.wishes'::regclass
  ) then
    alter table public.wishes
      add constraint wishes_profile_check
      check (profile in ('star', 'moon', 'comet', 'sheep', 'tteokguk', 'pouch', 'cloud', 'heart'));
  end if;
end;
$$;

grant select (profile) on table public.wishes to anon, authenticated;

commit;

-- 고양이, 여우를 빼고 떡국, 복주머니를 넣습니다. 이미 프로필 SQL을 실행한 프로젝트에서 실행합니다.
begin;

update public.wishes
set profile = 'star'
where profile in ('cat', 'fox');

update public.wishes
set profile = 'sheep'
where profile = 'rabbit';

alter table public.wishes drop constraint if exists wishes_profile_check;

alter table public.wishes
  add constraint wishes_profile_check
  check (profile in ('star', 'moon', 'comet', 'sheep', 'tteokguk', 'pouch', 'cloud', 'heart'));

commit;

-- 닉네임은 최대 8글자입니다. 이미 wishes 테이블이 있는 프로젝트에서 실행합니다.
begin;

alter table public.wishes drop constraint if exists wishes_nickname_check;

alter table public.wishes
  add constraint wishes_nickname_check
  check (nickname = btrim(nickname) and char_length(nickname) between 1 and 8);

commit;
