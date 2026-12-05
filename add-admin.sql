-- بعد از ساخت کاربر مدیر در Authentication > Users، این دستور را اجرا کنید.
-- ایمیل را با ایمیل مدیر جایگزین کنید.
insert into public.admins (user_id)
select id from auth.users where email = 'ADMIN_EMAIL@example.com'
on conflict do nothing;

-- بررسی: باید یک ردیف نمایش دهد
select * from public.admins;
