-- SunDeok 데이터베이스. Supabase SQL Editor에서 한 번 실행합니다. (여러 번 실행해도 안전)
create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  slot text not null unique check (slot in ('a', 'b'))   -- 자리가 둘뿐이라 세 번째 사람은 추가할 수 없음
);

create table if not exists public.items (
  id text primary key,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  author text not null check (author in ('a', 'b')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_item() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists touch_item on public.items;
create trigger touch_item before update on public.items for each row execute function public.touch_item();

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = (select auth.uid()))
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

alter table public.members enable row level security;
alter table public.items enable row level security;
revoke all on public.members, public.items from anon, authenticated;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.items to authenticated;

drop policy if exists "members read" on public.members;
create policy "members read" on public.members for select to authenticated using ((select public.is_member()));
drop policy if exists "couple only" on public.items;
create policy "couple only" on public.items for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false;
drop policy if exists "couple photos" on storage.objects;
create policy "couple photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (select public.is_member()))
  with check (bucket_id = 'photos' and (select public.is_member()));

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items') then
    alter publication supabase_realtime add table public.items;
  end if;
end $$;

-- 푸시 알림을 받을 폰. 두 사람만 읽고 쓸 수 있다.
create table if not exists public.push_subs (
  endpoint text primary key check (endpoint like 'https://%'),
  slot text not null check (slot in ('a', 'b')),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;
drop policy if exists "couple push" on public.push_subs;
create policy "couple push" on public.push_subs for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
