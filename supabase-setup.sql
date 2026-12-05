-- این فایل را در Supabase > SQL Editor اجرا کنید (یک بار).

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.releases (
  id bigserial primary key,
  version text not null,
  notes text,
  file_path text not null,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.releases enable row level security;

create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

drop policy if exists "admin reads self" on public.admins;
create policy "admin reads self" on public.admins for select to authenticated using (user_id = auth.uid());

drop policy if exists "public reads published" on public.releases;
create policy "public reads published" on public.releases for select to anon, authenticated using (published = true or public.is_admin());
drop policy if exists "admin insert" on public.releases;
create policy "admin insert" on public.releases for insert to authenticated with check (public.is_admin());
drop policy if exists "admin update" on public.releases;
create policy "admin update" on public.releases for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete" on public.releases;
create policy "admin delete" on public.releases for delete to authenticated using (public.is_admin());

-- فضای ذخیره فایل (عمومی برای دانلود، فقط مدیر برای تغییر)
insert into storage.buckets (id, name, public) values ('mods','mods',true)
on conflict (id) do update set public = true;

drop policy if exists "admin upload" on storage.objects;
create policy "admin upload" on storage.objects for insert to authenticated with check (bucket_id='mods' and public.is_admin());
drop policy if exists "admin update files" on storage.objects;
create policy "admin update files" on storage.objects for update to authenticated using (bucket_id='mods' and public.is_admin());
drop policy if exists "admin delete files" on storage.objects;
create policy "admin delete files" on storage.objects for delete to authenticated using (bucket_id='mods' and public.is_admin());

-- بعد از ساخت کاربر مدیر در Authentication > Users، این را با ایمیل خودتان اجرا کنید:
-- insert into public.admins (user_id) select id from auth.users where email = 'EMAIL-HERE';
