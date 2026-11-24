-- إعداد قاعدة بيانات لوحة LA FER في Supabase
-- انسخي الملف كامل والصقيه في: Supabase ← SQL Editor ← New query ← Run

create table if not exists public.docs (
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);

-- الإيميلات المسموح لها تدخل اللوحة
create table if not exists public.team (email text primary key);

create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team where lower(email) = lower(coalesce(auth.jwt()->>'email','')));
$$;
grant execute on function public.is_team() to authenticated;

alter table public.docs enable row level security;
alter table public.team enable row level security;

drop policy if exists "team reads" on public.docs;
drop policy if exists "team writes" on public.docs;
create policy "team reads" on public.docs for select to authenticated using (public.is_team());
create policy "team writes" on public.docs for all to authenticated using (public.is_team()) with check (public.is_team());

-- التحديث المباشر بين الأجهزة
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- صور لوحة الأحلام
insert into storage.buckets (id, name, public) values ('dreams','dreams', true) on conflict (id) do nothing;
drop policy if exists "team uploads dreams" on storage.objects;
create policy "team uploads dreams" on storage.objects for insert to authenticated
  with check (bucket_id = 'dreams' and public.is_team());

-- غيّري الإيميل لإيميلك (وأضيفي سطر لكل شخص تبين يدخل)
insert into public.team (email) values ('your-email@example.com') on conflict do nothing;
