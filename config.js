/*
  تنظیمات اتصال به Supabase
  ------------------------
  فقط این دو مقدار را جایگزین کنید (راهنمای کامل در README.txt):
    Project Settings > API
      - Project URL        ← SUPABASE_URL
      - anon public key    ← SUPABASE_ANON_KEY

  هشدار: هرگز کلید service_role را اینجا یا در هیچ فایل عمومی دیگری نگذارید.
  کلید anon عمومی است و امنیت واقعی با Row Level Security در Supabase تأمین می‌شود.
*/
window.AMIR_CONFIG = {
  SUPABASE_URL: "https://YOUR-PROJECT-ID.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_ANON_PUBLIC_KEY",
  BUCKET: "mods",
  FILE_PATH: "Amir-iOS-latest.mcaddon"
};
