-- 해돋이 소원
-- 새 Supabase 프로젝트의 SQL Editor에서 전체를 한 번 실행합니다. 다시 실행해도 안전합니다.
-- 브라우저(anon)는 삭제되지 않은 풍등의 공개 열만 읽습니다.
-- 등록, 수정, 삭제는 서버가 비밀 키(service_role)로 처리합니다.

create table if not exists public.lanterns (
  id bigint generated always as identity primary key,
  color text not null,
  nickname text not null,
  memo text not null,
  pos_x double precision not null,
  pos_y double precision not null,
  pos_z double precision not null,
  created_at timestamptz not null default now(),
  visitor_id uuid not null unique,
  browser_key uuid not null unique,
  edit_secret_hash text not null unique,
  deleted_at timestamptz,
  constraint lanterns_color_check check (color in ('gold', 'orange', 'rose', 'cream')),
  constraint lanterns_nickname_check check (
    nickname = btrim(nickname) and char_length(nickname) between 1 and 10
  ),
  constraint lanterns_memo_check check (
    memo = btrim(memo) and char_length(memo) between 1 and 80
  )
);

create index if not exists lanterns_created_at_id_idx
  on public.lanterns (created_at desc, id desc);

create or replace function public.keep_lantern_identity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  new.pos_x := old.pos_x;
  new.pos_y := old.pos_y;
  new.pos_z := old.pos_z;
  new.visitor_id := old.visitor_id;
  new.browser_key := old.browser_key;
  new.nickname := btrim(new.nickname);
  new.memo := btrim(new.memo);
  return new;
end;
$$;

drop trigger if exists lanterns_keep_identity on public.lanterns;
create trigger lanterns_keep_identity
before update on public.lanterns
for each row execute function public.keep_lantern_identity();

alter table public.lanterns enable row level security;
alter table public.lanterns force row level security;

revoke all on table public.lanterns from public, anon, authenticated;
grant select (id, color, nickname, memo, pos_x, pos_y, pos_z, created_at)
  on table public.lanterns to anon, authenticated;
grant select, insert, update on table public.lanterns to service_role;
grant usage, select on sequence public.lanterns_id_seq to service_role;

drop policy if exists "누구나 풍등을 읽을 수 있다" on public.lanterns;
create policy "누구나 풍등을 읽을 수 있다"
  on public.lanterns for select
  to anon, authenticated
  using (deleted_at is null);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'lanterns'
  ) then
    alter publication supabase_realtime add table public.lanterns;
  end if;
end;
$$;
