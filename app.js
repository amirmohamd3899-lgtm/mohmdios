(function(){
"use strict";
var C=window.AMIR_CONFIG||{},$=function(s){return document.querySelector(s)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
var fd=function(d){return new Date(d).toLocaleDateString("fa-IR")};
if(!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY){document.body.innerHTML='<div class="glass"><h2>تنظیم نشده</h2><p>فایل config.js را طبق README پر کنید.</p></div>';return;}
var sb=supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
var me=null,stack=[],view=$("#scr"),ACT={},tab="rel";
function toast(m){var t=$("#toast");t.textContent=m;t.style.display="block";setTimeout(function(){t.style.display="none"},3500)}
function set(h){view.innerHTML='<div class="page">'+h+'</div>'}
function go(n){stack.push(n);render()} function back(){stack.pop();render()}
$("#bk").onclick=back;
view.addEventListener("dblclick",function(e){if(e.target===view||e.target.classList.contains("page"))back()});
view.addEventListener("submit",function(e){e.preventDefault();var f=e.target.dataset.f;if(ACT[f])ACT[f](e.target)});
view.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(b&&ACT[b.dataset.a])ACT[b.dataset.a](b)});

/* ---------- helpers ---------- */
async function settings(){var r=await sb.from("settings").select("*"),m={};(r.data||[]).forEach(function(x){m[x.key]=x.value});return m}
async function latest(k){var r=await sb.from("releases").select("*").eq("kind",k).order("created_at",{ascending:false}).limit(1);return r.data&&r.data[0]}
function pubUrl(p,n){return sb.storage.from("public-files").getPublicUrl(p,{download:n}).data.publicUrl}
async function up(b,p,f){var r=await sb.storage.from(b).upload(p,f,{upsert:true,contentType:f.type||"application/octet-stream"});if(r.error)throw r.error}
async function signed(b,p,n){var r=await sb.storage.from(b).createSignedUrl(p,120,n?{download:n}:undefined);if(r.error)throw r.error;return r.data.signedUrl}
async function users(){var r=await sb.from("profiles").select("*").order("created_at");return r.data||[]}
var isAdmin=function(){return me&&me.role==="admin"};
async function refreshMe(){var r=await sb.auth.getUser();if(!r.data.user)return null;var p=await sb.from("profiles").select("*").eq("id",r.data.user.id).single();me=p.data;return me}

/* ---------- auth ---------- */
var signup=false;
$("#sw").onclick=function(e){e.preventDefault();signup=!signup;$("#un").hidden=!signup;$("#at").textContent=signup?"Create account":"Welcome back";$("#ab").textContent=signup?"Sign up":"Log in";$("#sw").textContent=signup?"ورود به حساب":"ساخت حساب"};
$("#authf").onsubmit=async function(e){e.preventDefault();var m=$("#am");m.textContent="...";
  var em=$("#em").value.trim(),pw=$("#pw").value;
  try{
    if(signup){var s=await sb.auth.signUp({email:em,password:pw,options:{data:{username:$("#un").value.trim()||em.split("@")[0]}}});if(s.error)throw s.error;}
    var l=await sb.auth.signInWithPassword({email:em,password:pw});
    if(l.error)throw l.error;
    $("#pw").value="";m.textContent="";start();
  }catch(x){m.textContent="خطا: "+(x.message||"ورود ناموفق")}};
async function start(){await refreshMe();if(!me){$("#auth").hidden=false;$("#phone").hidden=true;return}
  $("#auth").hidden=true;$("#phone").hidden=false;stack=[];render()}

/* ---------- screens ---------- */
var APPS=[["dl","⬇️","دانلود مود گوشی"],["t1","📖","آموزش نصب مود"],["t2","🔄","آموزش نصب نسخه جدید"],["pro","⭐","نسخه Pro گوشی"],["sup","🛟","پشتیبانی"],["acc","👤","حساب کاربری"],["sms","💬","پیامک"],["app","📱","دانلود پشتیبانی گوشی"]];
var NAMES={dl:"دانلود مود",t1:"آموزش نصب مود",t2:"آموزش نصب نسخه جدید",pro:"نسخه Pro",sup:"پشتیبانی",acc:"حساب کاربری",sms:"پیامک",app:"دانلود پشتیبانی گوشی",adm:"مدیریت"};
function render(){var n=stack[stack.length-1]||"home";$("#title").textContent=n==="home"?"Amir iOS":NAMES[n];$("#bk").style.visibility=n==="home"?"hidden":"visible";
  if(n==="home")return home();(SCR[n]||home)().catch(function(e){set("<p>خطا: "+esc(e.message)+"</p>")})}
function home(){var a=APPS.slice();if(isAdmin())a.push(["adm","🛠️","مدیریت"]);
  view.innerHTML='<div class="page home"><div class="grid">'+a.map(function(x){return '<button class="app" data-a="open" data-n="'+x[0]+'"><i>'+x[1]+'</i>'+x[2]+'</button>'}).join("")+'</div></div>'}
ACT.open=function(b){go(b.dataset.n)};
var SCR={};
SCR.dl=async function(){var r=await latest("normal");if(!r)return set("<p>هنوز نسخه‌ای منتشر نشده است.</p>");
  set('<h3>نسخه '+esc(r.version)+'</h3><small>تاریخ انتشار: '+fd(r.created_at)+'</small><p class="pre">'+esc(r.notes)+'</p><a class="btn" href="'+pubUrl(r.file_path,"Amir_iOS_"+r.version+".mcaddon")+'" download>⬇ دریافت فایل MCADDON</a><p class="sm">بعد از دانلود، فایل را لمس کنید و Minecraft را انتخاب کنید.</p>')};
var DEF1="۱. فایل را دانلود کنید.\n۲. فایل .mcaddon را باز کنید و Minecraft را انتخاب کنید.\n۳. صبر کنید تا Import تمام شود.\n۴. تنظیمات دنیا > Resource Packs و Behavior Packs را فعال کنید.\n۵. وارد دنیا شوید.";
var DEF2="⚠️ قبل از حذف، از دنیاهای مهم نسخه پشتیبان بگیرید.\n۱. نسخه قبلی را از تنظیمات دنیا غیرفعال یا حذف کنید (Storage > بسته‌ها).\n۲. نسخه جدید را دانلود کنید.\n۳. فایل را با Minecraft باز کنید.\n۴. بسته‌های جدید را در تنظیمات دنیا فعال کنید.";
async function tut(k,d){var s=await settings(),v=s[k]||{};set('<p class="pre">'+esc(v.text||d)+'</p>'+(v.images||[]).map(function(u){return '<img src="'+esc(u)+'">'}).join(""))}
SCR.t1=function(){return tut("tut_install",DEF1)};SCR.t2=function(){return tut("tut_update",DEF2)};

SCR.pro=async function(){var s=await settings(),r=await latest("pro");
  var h='<h3>نسخه Pro</h3>'+(r?'<p>نسخه '+esc(r.version)+' — '+fd(r.created_at)+'</p><p class="pre">'+esc(r.notes)+'</p>':'<p>هنوز نسخه Pro منتشر نشده.</p>')+'<p><b>قیمت: '+esc(s.price||"—")+'</b></p>';
  if(me.pro||isAdmin()){h+=r?'<button class="btn" data-a="prodl">⬇ دانلود Pro</button>':''}
  else{h+='<p>🔒 دانلود قفل است. پس از تأیید پرداخت توسط مدیر فعال می‌شود.</p><div class="card">شماره کارت: <b dir="ltr">'+esc(s.card||"—")+'</b><br>به نام: '+esc(s.holder||"—")+'</div>'+
   '<form data-f="pay"><input name="payer" placeholder="نام پرداخت‌کننده" required><label class="sm">عکس رسید</label><input type="file" name="rc" accept="image/*" required><button class="btn">ارسال رسید</button></form>'}
  var p=await sb.from("payments").select("*").eq("user_id",me.id).order("created_at",{ascending:false});
  h+='<h4>درخواست‌های من</h4>'+((p.data||[]).map(function(x){return '<div class="card">'+fd(x.created_at)+' — '+({pending:"در انتظار بررسی",approved:"تأیید شد",rejected:"رد شد"})[x.status]+'</div>'}).join("")||"<p class='sm'>—</p>");
  set(h);window._pro=r};
ACT.prodl=async function(){try{location.href=await signed("pro-files",window._pro.file_path,"Amir_iOS_Pro_"+window._pro.version+".mcaddon")}catch(e){toast("دسترسی ندارید")}};
ACT.pay=async function(f){var file=f.rc.files[0];try{var path=me.id+"/"+Date.now()+"."+(file.name.split(".").pop()||"jpg").replace(/\W/g,"");await up("receipts",path,file);
  var r=await sb.from("payments").insert({user_id:me.id,username:me.username,payer_name:f.payer.value,receipt_path:path});if(r.error)throw r.error;
  await sb.from("messages").insert({user_id:me.id,from_admin:false,body:"رسید پرداخت Pro ارسال شد (در انتظار بررسی)."});toast("رسید ارسال شد");render()}catch(e){toast("خطا: "+e.message)}};

SCR.acc=async function(){await refreshMe();set('<h3>'+esc(me.username)+'</h3><p dir="ltr" style="text-align:right">'+esc(me.email)+'</p><p>وضعیت حساب: '+(isAdmin()?"مدیر":"کاربر عادی")+'</p><p>دسترسی Pro: '+(me.pro||isAdmin()?"فعال":"غیرفعال")+'</p>'+
  '<form data-f="pwd"><input type="password" name="p" minlength="8" placeholder="رمز جدید (حداقل ۸ نویسه)" dir="ltr" required><button class="btn">تغییر رمز</button></form><button class="btn r" data-a="out">خروج از حساب</button>')};
ACT.pwd=async function(f){var r=await sb.auth.updateUser({password:f.p.value});toast(r.error?"خطا: "+r.error.message:"رمز تغییر کرد");f.reset()};
ACT.out=async function(){await sb.auth.signOut();me=null;location.reload()};

SCR.app=async function(){var r=await latest("support");if(!r)return set("<p>هنوز فایلی منتشر نشده است.</p>");
  set('<h3>نسخه '+esc(r.version)+'</h3><small>'+fd(r.created_at)+'</small><p class="pre">'+esc(r.notes)+'</p><a class="btn" href="'+pubUrl(r.file_path,"Amir_iOS_Support_"+r.version+"."+r.file_path.split(".").pop())+'" download>⬇ دریافت</a>')};

SCR.sms=async function(){if(isAdmin())return smsAdmin();var m=await sb.from("messages").select("*").eq("user_id",me.id).order("created_at");
  var s=await sb.from("support_codes").select("*").eq("user_id",me.id);
  set((m.data||[]).map(function(x){return '<div class="card '+(x.from_admin?"ad":"me")+'">'+esc(x.body)+'<br><small>'+fd(x.created_at)+'</small></div>'}).join("")||"<p>پیامی ندارید.</p>")};
async function smsAdmin(sel){var us=await users(),h='<select id="su">'+us.map(function(u){return '<option value="'+u.id+'"'+(u.id===sel?" selected":"")+'>'+esc(u.username)+'</option>'}).join("")+'</select><button class="btn s" data-a="smsload">نمایش</button>';
  if(sel){var m=await sb.from("messages").select("*").eq("user_id",sel).order("created_at");h+=(m.data||[]).map(function(x){return '<div class="card '+(x.from_admin?"ad":"me")+'">'+esc(x.body)+'</div>'}).join("")+'<form data-f="smsend" data-u="'+sel+'"><textarea name="b" required placeholder="پیام"></textarea><button class="btn">ارسال</button></form>'}
  set(h)}
ACT.smsload=function(){smsAdmin($("#su").value)};
ACT.smsend=async function(f){var r=await sb.from("messages").insert({user_id:f.dataset.u,from_admin:true,body:f.b.value});toast(r.error?"خطا":"ارسال شد");smsAdmin(f.dataset.u)};

SCR.sup=async function(){var r=await sb.from("support_requests").select("*").eq("user_id",me.id).order("created_at",{ascending:false});
  set('<form data-f="sreq"><input name="c" placeholder="کد پشتیبانی" dir="ltr" required><textarea name="b" placeholder="مشکل خود را توضیح دهید" required></textarea><button class="btn">ارسال درخواست</button></form><h4>درخواست‌ها</h4>'+(r.data||[]).map(function(x){return '<div class="card">'+esc(x.body)+'<br><small>وضعیت: '+esc(x.status)+'</small>'+(x.reply?'<br><b>پاسخ:</b> '+esc(x.reply):"")+'</div>'}).join(""))};
ACT.sreq=async function(f){var r=await sb.from("support_requests").insert({user_id:me.id,username:me.username,code:f.c.value.trim(),body:f.b.value});toast(r.error?"کد پشتیبانی معتبر نیست":"ارسال شد");if(!r.error)render()};

/* ---------- admin ---------- */
SCR.adm=async function(){if(!isAdmin())return set("<p>دسترسی ندارید.</p>");
  var T=[["rel","نسخه‌ها"],["set","تنظیمات و آموزش"],["pay","پرداخت‌ها"],["buy","خریداران"],["sp","پشتیبانی"]];
  var h='<div class="tabs">'+T.map(function(t){return '<button class="btn s'+(tab===t[0]?" on":"")+'" data-a="tab" data-t="'+t[0]+'">'+t[1]+'</button>'}).join("")+'</div>';
  if(tab==="rel"){var s=await settings();["normal:نسخه معمولی","pro:نسخه Pro","support:اپ پشتیبانی گوشی"].forEach(function(x){var p=x.split(":");
    h+='<form data-f="rel" data-k="'+p[0]+'" class="card"><b>'+p[1]+'</b><input name="v" placeholder="شماره نسخه" required><textarea name="n" placeholder="توضیحات"></textarea><input type="file" name="file" required><button class="btn">آپلود و انتشار</button></form>'})}
  if(tab==="set"){var s=await settings();h+='<form data-f="cfg" class="card"><input name="card" placeholder="شماره کارت" value="'+esc(s.card||"")+'"><input name="holder" placeholder="نام صاحب کارت" value="'+esc(s.holder||"")+'"><input name="price" placeholder="قیمت Pro" value="'+esc(s.price||"")+'"><button class="btn">ذخیره</button></form>';
    [["tut_install","آموزش نصب مود"],["tut_update","آموزش نصب نسخه جدید"]].forEach(function(t){var v=s[t[0]]||{};h+='<form data-f="tut" data-k="'+t[0]+'" class="card"><b>'+t[1]+'</b><textarea name="t" rows="6">'+esc(v.text||"")+'</textarea><label class="sm">افزودن عکس</label><input type="file" name="im" accept="image/*" multiple><label class="sm"><input type="checkbox" name="clr" style="display:inline;width:auto"> حذف عکس‌های قبلی ('+(v.images||[]).length+')</label><button class="btn">ذخیره</button></form>'})}
  if(tab==="pay"){var p=await sb.from("payments").select("*").order("created_at",{ascending:false});h+=(p.data||[]).map(function(x){return '<div class="card"><b>'+esc(x.username)+'</b> — '+esc(x.payer_name)+'<br>'+fd(x.created_at)+' — '+x.status+'<br><button class="btn s" data-a="rcpt" data-p="'+esc(x.receipt_path)+'">رسید</button><button class="btn s" data-a="pst" data-id="'+x.id+'" data-u="'+x.user_id+'" data-s="approved">تأیید</button><button class="btn s" data-a="pst" data-id="'+x.id+'" data-u="'+x.user_id+'" data-s="rejected">رد</button></div>'}).join("")||"<p>—</p>"}
  if(tab==="buy"){var us=await users();h+=us.filter(function(u){return u.pro}).map(function(u){return '<div class="card">'+esc(u.username)+' — <span dir="ltr">'+esc(u.email)+'</span></div>'}).join("")||"<p>خریداری نیست.</p>"}
  if(tab==="sp"){var us=await users();h+='<form data-f="code" class="card"><b>صدور دستی کد پشتیبانی</b><select name="u">'+us.map(function(u){return '<option value="'+u.id+'">'+esc(u.username)+'</option>'}).join("")+'</select><input name="c" placeholder="کد" dir="ltr" required><button class="btn">ارسال به پیامک کاربر</button></form>';
    var r=await sb.from("support_requests").select("*").order("created_at",{ascending:false});h+=(r.data||[]).map(function(x){return '<form data-f="rrep" data-id="'+x.id+'" class="card"><b>'+esc(x.username)+'</b> ('+esc(x.code)+')<br>'+esc(x.body)+'<textarea name="r" placeholder="پاسخ">'+esc(x.reply||"")+'</textarea><select name="s">'+["open","answered","closed"].map(function(o){return '<option'+(x.status===o?" selected":"")+'>'+o+'</option>'}).join("")+'</select><button class="btn">ذخیره</button></form>'}).join("")}
  set(h)};
ACT.tab=function(b){tab=b.dataset.t;render()};
ACT.rel=async function(f){var k=f.dataset.k,file=f.file.files[0],bk=k==="pro"?"pro-files":"public-files";toast("در حال آپلود...");
  try{var path=k+"/"+Date.now()+"."+(file.name.split(".").pop()||"bin").replace(/\W/g,"");await up(bk,path,file);
    var old=(await sb.from("releases").select("id,file_path").eq("kind",k)).data||[];
    var r=await sb.from("releases").insert({kind:k,version:f.v.value.trim(),notes:f.n.value,file_path:path});if(r.error)throw r.error;
    if(old.length){await sb.storage.from(bk).remove(old.map(function(o){return o.file_path}));await sb.from("releases").delete().in("id",old.map(function(o){return o.id}))}
    toast("منتشر شد");f.reset()}catch(e){toast("خطا: "+e.message)}};
ACT.cfg=async function(f){var r=await sb.from("settings").upsert([{key:"card",value:f.card.value},{key:"holder",value:f.holder.value},{key:"price",value:f.price.value}]);toast(r.error?"خطا":"ذخیره شد")};
ACT.tut=async function(f){var k=f.dataset.k,s=await settings(),v=s[k]||{},imgs=f.clr.checked?[]:(v.images||[]);
  try{for(var i=0;i<f.im.files.length;i++){var fl=f.im.files[i],p="tut/"+k+"/"+Date.now()+"_"+i+"."+(fl.name.split(".").pop()||"jpg").replace(/\W/g,"");await up("public-files",p,fl);imgs.push(sb.storage.from("public-files").getPublicUrl(p).data.publicUrl)}
    var r=await sb.from("settings").upsert({key:k,value:{text:f.t.value,images:imgs}});toast(r.error?"خطا":"ذخیره شد");render()}catch(e){toast("خطا: "+e.message)}};
ACT.rcpt=async function(b){try{window.open(await signed("receipts",b.dataset.p),"_blank")}catch(e){toast("خطا")}};
ACT.pst=async function(b){var d=b.dataset,ok=d.s==="approved";
  var r=await sb.from("payments").update({status:d.s}).eq("id",d.id);if(r.error)return toast("خطا");
  if(ok)await sb.from("profiles").update({pro:true}).eq("id",d.u);
  await sb.from("messages").insert({user_id:d.u,from_admin:true,body:ok?"پرداخت شما تأیید شد. دسترسی Pro فعال است.":"پرداخت شما رد شد. در صورت نیاز با پشتیبانی تماس بگیرید."});render()};
ACT.code=async function(f){var u=f.u.value,c=f.c.value.trim(),r=await sb.from("support_codes").insert({user_id:u,code:c});if(r.error)return toast("خطا");
  await sb.from("messages").insert({user_id:u,from_admin:true,body:"کد پشتیبانی شما: "+c});toast("ارسال شد");f.reset()};
ACT.rrep=async function(f){var r=await sb.from("support_requests").update({reply:f.r.value,status:f.s.value}).eq("id",f.dataset.id);toast(r.error?"خطا":"ذخیره شد")};

sb.auth.getSession().then(function(r){if(r.data.session)start()});
})();
