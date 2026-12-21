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

-- Batas panggilan dewan kota AI per pemain (sidang + chat): minimal 4 detik antar panggilan, maksimal 300 per hari.
create table if not exists public.ai_usage (
  user_id uuid primary key references auth.users on delete cascade,
  day     date not null default current_date,
  n       int  not null default 0,
  last_at timestamptz not null default 'epoch'
);
alter table public.ai_usage enable row level security;  -- tanpa policy: hanya fungsi di bawah yang menyentuhnya

create or replace function public.ai_boleh()
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.ai_usage;
begin
  if uid is null then return false; end if;
  insert into public.ai_usage(user_id) values (uid) on conflict (user_id) do nothing;
  select * into r from public.ai_usage where user_id = uid for update;
  if r.day <> current_date then r.day := current_date; r.n := 0; end if;
  if now() - r.last_at < interval '4 seconds' or r.n >= 300 then return false; end if;
  update public.ai_usage set day = r.day, n = r.n + 1, last_at = now() where user_id = uid;
  return true;
end $$;
revoke all on function public.ai_boleh() from public, anon;
grant execute on function public.ai_boleh() to authenticated;

-- Pemain boleh MELIHAT pemakaian dewan AI miliknya sendiri (untuk tampilan kuota), tapi tidak mengubahnya.
drop policy if exists "baca pemakaian sendiri" on public.ai_usage;
create policy "baca pemakaian sendiri" on public.ai_usage
  for select to authenticated
  using ((select auth.uid()) = user_id);
revoke insert, update, delete, truncate on public.ai_usage from anon, authenticated;
revoke all on public.ai_usage from anon;
grant select on public.ai_usage to authenticated;
