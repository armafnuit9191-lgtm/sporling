-- Simpanan cloud Sporling. Jalankan sekali di Supabase: SQL Editor > New query > Run.
create table if not exists public.saves (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- Tiap pemain hanya bisa membaca dan mengubah simpanannya sendiri.
alter table public.saves enable row level security;

drop policy if exists "simpanan sendiri" on public.saves;
create policy "simpanan sendiri" on public.saves
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
