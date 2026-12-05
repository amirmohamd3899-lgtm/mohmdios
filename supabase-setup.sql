-- در Supabase > SQL Editor کامل اجرا کنید (یک بار).
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, email text, username text, role text not null default 'user' check(role in('user','admin')), pro boolean not null default false, created_at timestamptz default now());
create table public.releases(id bigserial primary key, kind text not null check(kind in('normal','pro','support')), version text not null, notes text, file_path text not null, created_at timestamptz default now());
create table public.settings(key text primary key, value jsonb);
create table public.payments(id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, username text, payer_name text, receipt_path text not null, status text not null default 'pending' check(status in('pending','approved','rejected')), created_at timestamptz default now());
create table public.messages(id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, from_admin boolean not null default false, body text not null, created_at timestamptz default now());
create table public.support_codes(id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, code text not null, created_at timestamptz default now());
create table public.support_requests(id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, username text, code text not null, body text not null, status text not null default 'open', reply text, created_at timestamptz default now());

create function public.is_admin() returns boolean language sql security definer stable set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;
create function public.is_pro() returns boolean language sql security definer stable set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and pro) $$;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,email,username) values(new.id,new.email,coalesce(nullif(new.raw_user_meta_data->>'username',''),split_part(new.email,'@',1))); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security; alter table public.releases enable row level security; alter table public.settings enable row level security;
alter table public.payments enable row level security; alter table public.messages enable row level security; alter table public.support_codes enable row level security; alter table public.support_requests enable row level security;

-- profiles: کاربر فقط خودش را می‌بیند؛ فقط مدیر تغییر می‌دهد (کاربر نمی‌تواند Pro یا نقش را عوض کند)
create policy p_sel on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
create policy p_upd on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
-- releases و settings: ورود لازم است؛ فقط مدیر می‌نویسد
create policy r_sel on public.releases for select to authenticated using(true);
create policy r_w on public.releases for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy s_sel on public.settings for select to authenticated using(true);
create policy s_w on public.settings for all to authenticated using(public.is_admin()) with check(public.is_admin());
-- payments
create policy pay_sel on public.payments for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy pay_ins on public.payments for insert to authenticated with check(user_id=auth.uid() and status='pending');
create policy pay_upd on public.payments for update to authenticated using(public.is_admin()) with check(public.is_admin());
-- messages: کاربر فقط پیام خودش را می‌خواند و فقط پیام غیرمدیر می‌فرستد
create policy m_sel on public.messages for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy m_ins_u on public.messages for insert to authenticated with check((user_id=auth.uid() and from_admin=false) or public.is_admin());
-- کد پشتیبانی: فقط مدیر صادر می‌کند
create policy c_sel on public.support_codes for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy c_w on public.support_codes for all to authenticated using(public.is_admin()) with check(public.is_admin());
-- درخواست پشتیبانی: فقط با کدی که مدیر برای همان کاربر صادر کرده
create policy sr_sel on public.support_requests for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy sr_ins on public.support_requests for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.support_codes c where c.user_id=auth.uid() and c.code=support_requests.code));
create policy sr_upd on public.support_requests for update to authenticated using(public.is_admin()) with check(public.is_admin());

-- فضای ذخیره‌سازی
insert into storage.buckets(id,name,public) values('public-files','public-files',true),('pro-files','pro-files',false),('receipts','receipts',false) on conflict(id) do nothing;
create policy pf_w on storage.objects for all to authenticated using(bucket_id='public-files' and public.is_admin()) with check(bucket_id='public-files' and public.is_admin());
create policy pro_w on storage.objects for all to authenticated using(bucket_id='pro-files' and public.is_admin()) with check(bucket_id='pro-files' and public.is_admin());
create policy pro_r on storage.objects for select to authenticated using(bucket_id='pro-files' and (public.is_admin() or public.is_pro()));
create policy rc_ins on storage.objects for insert to authenticated with check(bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text);
create policy rc_sel on storage.objects for select to authenticated using(bucket_id='receipts' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
