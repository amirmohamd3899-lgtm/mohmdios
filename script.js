(function () {
  "use strict";

  var cfg = window.AMIR_CONFIG || {};
  var BUCKET = cfg.BUCKET || "mods";
  var FILE_PATH = cfg.FILE_PATH || "Amir-iOS-latest.mcaddon";
  var DOWNLOAD_NAME = "Amir-iOS.mcaddon";

  var configured =
    typeof cfg.SUPABASE_URL === "string" &&
    typeof cfg.SUPABASE_ANON_KEY === "string" &&
    /^https:\/\/.+\.supabase\.co\/?$/.test(cfg.SUPABASE_URL) &&
    cfg.SUPABASE_URL.indexOf("YOUR") === -1 &&
    cfg.SUPABASE_ANON_KEY.indexOf("YOUR") === -1 &&
    cfg.SUPABASE_ANON_KEY.length > 20;

  var sb = null;
  if (configured && window.supabase && typeof window.supabase.createClient === "function") {
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  }

  function $(id) { return document.getElementById(id); }

  /* ---------- بخش دانلود ---------- */
  var elVersion = $("dlVersion");
  var elDate = $("dlDate");
  var elNotes = $("dlNotes");
  var elBtn = $("dlBtn");
  var elStatus = $("dlStatus");

  function setStatus(text, isErr) {
    elStatus.textContent = text || "";
    elStatus.className = "dl-status" + (isErr ? " err" : "");
  }

  function disableDownload() {
    elBtn.classList.add("is-disabled");
    elBtn.setAttribute("aria-disabled", "true");
    elBtn.setAttribute("href", "#download");
  }

  function enableDownload(url) {
    elBtn.classList.remove("is-disabled");
    elBtn.removeAttribute("aria-disabled");
    elBtn.setAttribute("href", url);
    elBtn.setAttribute("rel", "noopener");
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
    } catch (e) {
      return iso;
    }
  }

  function downloadUrl(release) {
    var res = sb.storage.from(BUCKET).getPublicUrl(FILE_PATH, { download: DOWNLOAD_NAME });
    var url = res && res.data && res.data.publicUrl;
    if (!url) return null;
    // پارامتر نسخه برای جلوگیری از کش شدن فایل قدیمی
    var stamp = encodeURIComponent(release.published_at || release.version || "");
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "v=" + stamp;
  }

  async function loadRelease() {
    if (!configured) {
      elNotes.textContent = "اتصال سایت به سرویس ذخیره‌سازی هنوز انجام نشده است.";
      setStatus("مدیر سایت باید فایل config.js را طبق راهنما تنظیم کند.", true);
      disableDownload();
      return;
    }
    if (!sb) {
      elNotes.textContent = "بارگذاری کتابخانه Supabase انجام نشد.";
      setStatus("اتصال اینترنت را بررسی کنید و صفحه را دوباره باز کنید.", true);
      disableDownload();
      return;
    }
    try {
      var r = await sb
        .from("releases")
        .select("version, notes, file_name, published_at")
        .eq("id", 1)
        .maybeSingle();
      if (r.error) throw r.error;
      if (!r.data) {
        elVersion.textContent = "—";
        elDate.textContent = "—";
        elNotes.textContent = "هنوز نسخه‌ای منتشر نشده است.";
        setStatus("", false);
        disableDownload();
        return;
      }
      var rel = r.data;
      elVersion.textContent = rel.version;
      elDate.textContent = formatDate(rel.published_at);
      elNotes.textContent = rel.notes && rel.notes.trim() ? rel.notes : "توضیحی برای این نسخه ثبت نشده است.";
      var url = downloadUrl(rel);
      if (url) {
        enableDownload(url);
        setStatus("", false);
      } else {
        disableDownload();
        setStatus("لینک دانلود ساخته نشد.", true);
      }
    } catch (e) {
      console.error(e);
      elNotes.textContent = "دریافت اطلاعات نسخه ناموفق بود.";
      setStatus("اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.", true);
      disableDownload();
    }
  }

  /* ---------- پنل مدیریت ---------- */
  var dialog = $("adminDialog");
  var loginForm = $("loginForm");
  var publishForm = $("publishForm");
  var adminMsg = $("adminMsg");
  var setupMsg = $("adminSetupMsg");

  function msg(text, kind) {
    adminMsg.textContent = text || "";
    adminMsg.className = "admin-msg" + (kind ? " " + kind : "");
  }

  function showLogin() {
    loginForm.hidden = false;
    publishForm.hidden = true;
  }

  function showPublish(email) {
    loginForm.hidden = true;
    publishForm.hidden = false;
    $("adminEmail").textContent = email || "";
  }

  // بررسی می‌کند کاربر واردشده در جدول admins ثبت شده باشد (سمت سرور با RLS هم اعمال می‌شود)
  async function isAdmin(user) {
    var r = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    return !r.error && !!r.data;
  }

  async function syncSession() {
    if (!sb) { showLogin(); return; }
    var s = await sb.auth.getSession();
    var session = s.data && s.data.session;
    if (!session) { showLogin(); return; }
    if (await isAdmin(session.user)) {
      showPublish(session.user.email);
    } else {
      await sb.auth.signOut();
      showLogin();
      msg("این حساب مجاز به مدیریت نیست.", "err");
    }
  }

  function openAdmin() {
    msg("");
    if (!configured || !sb) {
      setupMsg.hidden = false;
      loginForm.hidden = true;
      publishForm.hidden = true;
    } else {
      setupMsg.hidden = true;
      syncSession();
    }
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function closeAdmin() {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  $("openAdmin").addEventListener("click", openAdmin);
  $("closeAdmin").addEventListener("click", closeAdmin);
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) closeAdmin();
  });

  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!sb) return;
    var email = $("loginEmail").value.trim();
    var pass = $("loginPass").value;
    if (!email || !pass) { msg("ایمیل و رمز عبور را وارد کنید.", "err"); return; }
    var btn = $("loginBtn");
    btn.disabled = true;
    msg("در حال ورود…");
    try {
      var r = await sb.auth.signInWithPassword({ email: email, password: pass });
      if (r.error) { msg("ایمیل یا رمز عبور درست نیست.", "err"); return; }
      $("loginPass").value = "";
      if (await isAdmin(r.data.user)) {
        msg("");
        showPublish(r.data.user.email);
      } else {
        await sb.auth.signOut();
        msg("این حساب مجاز به مدیریت نیست.", "err");
      }
    } catch (err) {
      console.error(err);
      msg("ورود انجام نشد. اتصال اینترنت را بررسی کنید.", "err");
    } finally {
      btn.disabled = false;
    }
  });

  $("logoutBtn").addEventListener("click", async function () {
    if (sb) await sb.auth.signOut();
    showLogin();
    msg("از حساب خارج شدید.", "ok");
  });

  publishForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!sb) return;
    var version = $("newVersion").value.trim();
    var notes = $("newNotes").value.trim();
    var file = $("newFile").files[0];

    if (!version) { msg("شماره نسخه را وارد کنید.", "err"); return; }
    if (!/^[0-9A-Za-z][0-9A-Za-z.\-+_ ]{0,31}$/.test(version)) { msg("شماره نسخه فقط می‌تواند شامل حرف، عدد و نقطه باشد.", "err"); return; }
    if (!file) { msg("فایل mcaddon را انتخاب کنید.", "err"); return; }
    if (!/\.mcaddon$/i.test(file.name)) { msg("فقط فایل با پسوند mcaddon پذیرفته می‌شود.", "err"); return; }

    var btn = $("publishBtn");
    btn.disabled = true;
    msg("در حال بارگذاری فایل… لطفاً صفحه را نبندید.");

    try {
      var s = await sb.auth.getSession();
      if (!s.data || !s.data.session) { msg("نشست شما منقضی شده؛ دوباره وارد شوید.", "err"); showLogin(); return; }

      // ۱) فایل جدید روی همان مسیر قبلی ذخیره می‌شود و فایل قبلی را جایگزین می‌کند
      var up = await sb.storage.from(BUCKET).upload(FILE_PATH, file, {
        upsert: true,
        contentType: "application/octet-stream",
        cacheControl: "60"
      });
      if (up.error) throw up.error;

      // ۲) فقط پس از موفق بودن آپلود، شماره نسخه و توضیحات به‌روز می‌شوند
      var db = await sb.from("releases").upsert({
        id: 1,
        version: version,
        notes: notes,
        file_name: file.name,
        file_size: file.size,
        published_at: new Date().toISOString()
      });
      if (db.error) throw db.error;

      msg("نسخه " + version + " منتشر شد.", "ok");
      publishForm.reset();
      await loadRelease();
    } catch (err) {
      console.error(err);
      var m = (err && err.message) || "";
      if (/row-level security|policy|not authorized|permission/i.test(m)) {
        msg("اجازه انتشار ندارید. مطمئن شوید حساب شما در جدول admins ثبت شده است.", "err");
      } else if (/size|too large|exceeded/i.test(m)) {
        msg("حجم فایل بیشتر از حد مجاز فضای ذخیره‌سازی است.", "err");
      } else {
        msg("انتشار انجام نشد: " + m, "err");
      }
    } finally {
      btn.disabled = false;
    }
  });

  loadRelease();
})();
