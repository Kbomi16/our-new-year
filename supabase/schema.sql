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
    nickname = btrim(nickname) and char_length(nickname) between 1 and 10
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
