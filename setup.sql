-- =====================================================
--  Amir iOS - تنظیمات Supabase
--  این فایل را یک‌بار در SQL Editor اجرا کنید.
-- =====================================================

-- ۱) جدول مدیران (فقط از طریق SQL Editor قابل تغییر است)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;

drop policy if exists "admins can read own row" on public.admins;
create policy "admins can read own row"
  on public.admins for select to authenticated
  using (user_id = auth.uid());
-- عمداً هیچ policy برای insert/update/delete نیست: هیچ کاربری از سایت نمی‌تواند مدیر اضافه کند.

-- تابع کمکی بررسی مدیر بودن
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ۲) جدول نسخه (فقط یک ردیف با id=1 که همیشه آخرین نسخه است)
create table if not exists public.releases (
  id int primary key default 1 check (id = 1),
  version text not null check (char_length(version) between 1 and 32),
  notes text not null default '' check (char_length(notes) <= 5000),
  file_name text,
  file_size bigint,
  published_at timestamptz not null default now()
);
alter table public.releases enable row level security;

drop policy if exists "anyone can read release" on public.releases;
create policy "anyone can read release"
  on public.releases for select to anon, authenticated
  using (true);

drop policy if exists "admin can insert release" on public.releases;
create policy "admin can insert release"
  on public.releases for insert to authenticated
  with check (public.is_admin());

drop policy if exists "admin can update release" on public.releases;
create policy "admin can update release"
  on public.releases for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
-- delete: هیچ policy ای وجود ندارد، پس کسی نمی‌تواند حذف کند.

-- ۳) فضای ذخیره‌سازی فایل (دانلود عمومی، نوشتن فقط مدیر)
insert into storage.buckets (id, name, public, file_size_limit)
values ('mods', 'mods', true, 52428800)  -- حداکثر ۵۰ مگابایت (سقف پلن رایگان)
on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists "mods admin select" on storage.objects;
create policy "mods admin select"
  on storage.objects for select to authenticated
  using (bucket_id = 'mods' and public.is_admin());

drop policy if exists "mods admin insert" on storage.objects;
create policy "mods admin insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'mods' and public.is_admin());

drop policy if exists "mods admin update" on storage.objects;
create policy "mods admin update"
  on storage.objects for update to authenticated
  using (bucket_id = 'mods' and public.is_admin())
  with check (bucket_id = 'mods' and public.is_admin());

drop policy if exists "mods admin delete" on storage.objects;
create policy "mods admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'mods' and public.is_admin());
-- دانلود عمومی از طریق لینک عمومی bucket انجام می‌شود و نیازی به policy ندارد.
