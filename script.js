(function(){
"use strict";
var C = window.AMIR_CONFIG || {};
var SB = (C.SUPABASE_URL||"").replace(/\/+$/,"");
var KEY = C.SUPABASE_ANON_KEY||"";
var configured = !!(SB && KEY);
var $ = function(id){return document.getElementById(id)};
var latest = null; // {version, notes, url}
var session = null;

/* ---------- modals ---------- */
function openM(id){ $(id).classList.add("open"); if(id==="m-admin") initAdmin(); }
function closeM(el){ el.classList.remove("open"); }
document.querySelectorAll("[data-open]").forEach(function(b){
  b.addEventListener("click",function(){ openM(b.getAttribute("data-open")); });
});
document.querySelectorAll(".modal").forEach(function(m){
  m.addEventListener("click",function(e){ if(e.target===m) closeM(m); });
  m.querySelectorAll("[data-close]").forEach(function(b){ b.addEventListener("click",function(){ closeM(m); }); });
});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape") document.querySelectorAll(".modal.open").forEach(closeM);
});

function say(el,text,cls){ el.textContent=text; el.className="msg "+(cls||""); }

/* ---------- Supabase REST helpers (no secrets, only public anon key) ---------- */
function h(token,extra){
  var o={apikey:KEY,Authorization:"Bearer "+(token||KEY)};
  for(var k in (extra||{})) o[k]=extra[k];
  return o;
}
function publicUrl(path,name){
  return SB+"/storage/v1/object/public/"+C.BUCKET+"/"+encodeURIComponent(path)+"?download="+encodeURIComponent(name||path);
}

/* ---------- latest release: Supabase first, latest.json as fallback ---------- */
async function fromSupabase(){
  var r = await fetch(SB+"/rest/v1/releases?published=eq.true&order=created_at.desc&limit=1&select=*",{headers:h()});
  if(!r.ok) throw new Error("sb");
  var a = await r.json();
  if(!a.length) return null;
  var x=a[0];
  return {version:x.version, notes:x.notes||"", url:publicUrl(x.file_path, "Amir_iOS_"+x.version+".mcaddon")};
}
async function fromJson(){
  var r = await fetch((C.FALLBACK_JSON||"latest.json")+"?t="+Date.now(),{cache:"no-store"});
  if(!r.ok) throw new Error("json");
  var j = await r.json();
  if(!j.download_url) return null;
  return {version:j.version||"", notes:j.notes||"", url:j.download_url};
}
async function loadLatest(){
  var res=null;
  if(configured){ try{ res=await fromSupabase(); }catch(e){} }
  if(!res){ try{ res=await fromJson(); }catch(e){} }
  latest=res;
  if(res){
    $("ver").textContent=res.version||"—";
    $("ver-status").textContent="آماده دانلود";
    $("notes").textContent=res.notes||"توضیحاتی ثبت نشده است.";
  }else{
    $("ver").textContent="—";
    $("ver-status").textContent="هنوز نسخه‌ای منتشر نشده است";
  }
}

/* ---------- download ---------- */
$("dl").addEventListener("click",async function(){
  var btn=$("dl"), msg=$("dl-msg");
  btn.disabled=true; say(msg,"در حال آماده‌سازی...");
  await loadLatest();
  btn.disabled=false;
  if(!latest){ say(msg,"هنوز فایلی برای دانلود منتشر نشده است.","err"); return; }
  say(msg,"دانلود نسخه "+latest.version+" شروع شد.","ok");
  var a=document.createElement("a");
  a.href=latest.url; a.download="Amir_iOS_"+(latest.version||"latest")+".mcaddon"; a.rel="noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ openM("m-after"); },700);
});

/* ---------- admin ---------- */
function initAdmin(){
  $("admin-off").hidden=configured;
  $("login").hidden = !configured || !!session;
  $("panel").hidden = !session;
  if(session) refreshList();
}
async function checkAdmin(token,uid){
  var r=await fetch(SB+"/rest/v1/admins?user_id=eq."+uid+"&select=user_id",{headers:h(token)});
  if(!r.ok) return false;
  return (await r.json()).length>0;
}
$("login").addEventListener("submit",async function(e){
  e.preventDefault(); var m=$("admin-msg"); say(m,"در حال ورود...");
  try{
    var r=await fetch(SB+"/auth/v1/token?grant_type=password",{method:"POST",headers:h(null,{"Content-Type":"application/json"}),body:JSON.stringify({email:$("em").value.trim(),password:$("pw").value})});
    var j=await r.json();
    if(!r.ok) throw new Error("bad");
    if(!(await checkAdmin(j.access_token,j.user.id))){ say(m,"این حساب مجوز مدیریت ندارد.","err"); return; }
    session={token:j.access_token,uid:j.user.id};
    $("pw").value=""; say(m,"");
    initAdmin();
  }catch(err){ say(m,"ایمیل یا رمز اشتباه است.","err"); }
});
$("logout").addEventListener("click",function(){ session=null; initAdmin(); say($("admin-msg"),""); });

$("pub").addEventListener("submit",async function(e){
  e.preventDefault(); var m=$("admin-msg"), f=$("pf").files[0], v=$("pv").value.trim();
  if(!f||!v) return;
  say(m,"در حال آپلود...");
  var path=v.replace(/[^\w.\-]/g,"_")+"_"+Date.now()+".mcaddon";
  try{
    var up=await fetch(SB+"/storage/v1/object/"+C.BUCKET+"/"+encodeURIComponent(path),{method:"POST",headers:h(session.token,{"Content-Type":"application/octet-stream","x-upsert":"false"}),body:f});
    if(!up.ok) throw new Error("upload");
    var ins=await fetch(SB+"/rest/v1/releases",{method:"POST",headers:h(session.token,{"Content-Type":"application/json",Prefer:"return=minimal"}),body:JSON.stringify({version:v,notes:$("pn").value,file_path:path,published:true})});
    if(!ins.ok) throw new Error("insert");
    say(m,"نسخه منتشر شد.","ok"); $("pub").reset();
    refreshList(); loadLatest();
  }catch(err){ say(m,"خطا در آپلود یا انتشار. تنظیمات SQL و دسترسی مدیر را بررسی کنید.","err"); }
});

async function refreshList(){
  var box=$("list"); box.textContent="...";
  var r=await fetch(SB+"/rest/v1/releases?order=created_at.desc&select=*",{headers:h(session.token)});
  if(!r.ok){ box.textContent="خطا در دریافت لیست."; return; }
  var a=await r.json(); box.textContent="";
  if(!a.length){ box.textContent="هنوز نسخه‌ای ثبت نشده است."; return; }
  a.forEach(function(x){
    var row=document.createElement("div"); row.className="rel";
    var t=document.createElement("span");
    t.textContent=x.version+(x.published?" ✅ منتشرشده":" ⏸ پنهان");
    var tog=document.createElement("button");
    tog.textContent=x.published?"پنهان کردن":"انتشار";
    tog.onclick=function(){ patch(x.id,{published:!x.published}); };
    var ed=document.createElement("button");
    ed.textContent="ویرایش توضیحات";
    ed.onclick=function(){
      var nv=prompt("شماره نسخه:",x.version); if(nv===null) return;
      var nn=prompt("توضیحات:",x.notes||""); if(nn===null) return;
      patch(x.id,{version:nv,notes:nn});
    };
    var del=document.createElement("button"); del.className="del"; del.textContent="حذف";
    del.onclick=function(){ if(confirm("این نسخه و فایلش حذف شود؟")) remove(x); };
    row.append(t,tog,ed,del); box.appendChild(row);
  });
}
async function patch(id,body){
  var r=await fetch(SB+"/rest/v1/releases?id=eq."+id,{method:"PATCH",headers:h(session.token,{"Content-Type":"application/json"}),body:JSON.stringify(body)});
  say($("admin-msg"),r.ok?"ذخیره شد.":"خطا در ذخیره.",r.ok?"ok":"err");
  refreshList(); loadLatest();
}
async function remove(x){
  await fetch(SB+"/storage/v1/object/"+C.BUCKET+"/"+encodeURIComponent(x.file_path),{method:"DELETE",headers:h(session.token)});
  var r=await fetch(SB+"/rest/v1/releases?id=eq."+x.id,{method:"DELETE",headers:h(session.token)});
  say($("admin-msg"),r.ok?"حذف شد.":"خطا در حذف.",r.ok?"ok":"err");
  refreshList(); loadLatest();
}

loadLatest();
})();
