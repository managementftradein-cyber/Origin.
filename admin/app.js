(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const configs={
 news:{title:'TCC News',resource:'news',fields:[
  ['title','Title','input'],['excerpt','Excerpt','textarea'],['content','Content','textarea'],['image_url','Featured image URL','input'],['published','Published','check']
 ],cols:['title','published','created_at']},
 prophetic:{title:'Prophetic Room',resource:'prophetic_words',fields:[
  ['title','Title','input'],['content','Content','textarea'],['scripture','Scripture','input'],['image_url','Image URL','input'],['published','Published','check']
 ],cols:['title','scripture','published']},
 events:{title:'Program',resource:'events',fields:[
  ['title','Title','input'],
  ['image_url','Flyer / graphic','image'],
  ['date','Date & time (West Africa Time)','datetime'],
  ['date_label','Date label (optional). Shown instead of the date, e.g. "Every Sunday". Start with "Every" for weekly programs.','input'],
  ['location','Location','input'],
  ['description','Description','textarea'],
  ['display_order','Display order (1 = shown first)','number'],
  ['is_published','Show on website','check',true]
 ],cols:['image_url','title','date','display_order','is_published']},
 sermons:{title:'Sermons',resource:'sermons',fields:[
  ['title','Title','input'],['speaker','Speaker','input'],['date','Date','date'],
  ['video_url','Video: upload a file, or paste a YouTube / Facebook link','media',{bucket:'sermon-video',accept:'video/mp4,video/webm,.mp4,.webm',kind:'video',note:'MP4 or WEBM. Long sermons are usually better on YouTube/Facebook: paste the link instead.'}],
  ['audio_url','Audio for the app\'s Listen mode (MP3 or M4A)','media',{bucket:'sermon-audio',accept:'audio/mpeg,audio/mp4,.mp3,.m4a',kind:'audio',durationField:'audio_seconds',note:'MP3 at 64 kbps is plenty (about 29 MB per hour).'}],
  ['audio_seconds','Audio length in seconds (filled in automatically after upload)','number'],
  ['description','Description','textarea']
 ],cols:['title','speaker','date']},
 announcements:{title:'Announcements',resource:'announcements',fields:[
  ['title','Title','input'],['body','Announcement','textarea']
 ],cols:['title','created_at']},
 ministries:{title:'Ministries',resource:'departments',fields:[
  ['name','Name','input'],['description','Description','textarea'],['icon','Icon','input'],['contact_email','Contact email','input'],['display_order','Display order','input'],['is_active','Active','check']
 ],cols:['name','display_order','is_active']},
 communityPosts:{title:'Community Posts',resource:'community_posts',fields:[
  ['body','Post','textarea'],['is_hidden','Hidden from feed','check']
 ],cols:['body','is_hidden','created_at']},
 communityComments:{title:'Community Comments',resource:'community_comments',fields:[
  ['body','Comment','textarea'],['is_hidden','Hidden from feed','check']
 ],cols:['body','is_hidden','created_at']}
};
const resourceMap={news:'news',prophetic:'prophetic_words',events:'events',sermons:'sermons',announcements:'announcements',ministries:'departments',prayers:'prayer_requests',messages:'visitors',subscribers:'subscribers',giving:'giving_records'};
let cache={};

function toast(msg,type='success'){
 const t=$('#toast');if(!t)return;t.textContent=msg;t.className=`toast show ${type}`;
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.className='toast',3000);
}
async function api(resource,method='GET',body=null){
 const token=await TCCAdmin.token();
 if(!token) throw Error('Your admin session has expired. Please sign in again.');
 const opt={method,headers:{Authorization:`Bearer ${token}`}};
 if(body){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body)}
 const r=await fetch(`/api/admin?resource=${encodeURIComponent(resource)}`,opt);
 let d={};try{d=await r.json()}catch(_){}
 if(!r.ok)throw Error(d.error||`Request failed (${r.status})`);
 return d;
}
function showLogin(message=''){
 let x=$('#tccLogin');
 if(x){if(message)$('#tccLoginMsg').textContent=message;return}
 x=document.createElement('div');x.id='tccLogin';
 x.style='position:fixed;inset:0;background:#080808;z-index:99999;display:grid;place-items:center;padding:20px';
 x.innerHTML=`<div class="login-card"><h1 class="login-brand">TCC ADMIN</h1><p class="login-sub">Sign in to the Christocentric Church control center.</p>
 <form id="tccLoginForm"><div class="field"><label>Email</label><input name="email" type="email" required autocomplete="username" placeholder="Admin email"></div>
 <div class="field"><label>Password</label><input name="password" type="password" required autocomplete="current-password" placeholder="Password"></div>
 <button class="btn red" type="submit">SIGN IN</button><div id="tccLoginMsg" style="color:#A9C5FF;margin-top:12px;line-height:1.5"></div></form></div>`;
 document.body.appendChild(x);
 $('#tccLoginForm').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;b.textContent='SIGNING IN…';
  try{await TCCAdmin.login(f.email.value,f.password.value);x.remove();await boot()}catch(err){$('#tccLoginMsg').textContent=err.message;b.disabled=false;b.textContent='SIGN IN'}
 };
 if(message)$('#tccLoginMsg').textContent=message;
}
function go(p){
 if(!$('#'+p))p='dashboard';
 $$('.page').forEach(x=>x.classList.remove('active'));$('#'+p).classList.add('active');
 $$('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.p===p));
 const names={dashboard:'Dashboard',analytics:'Analytics',hero:'Hero & About',news:'TCC News',prophetic:'Prophetic Room',live:'Live Control',push:'App Notifications',events:'Programs & Events',sermons:'Sermons',announcements:'Announcements',ministries:'Ministries',gallery:'Gallery & Media',communityPosts:'Community Posts',communityComments:'Community Comments',roles:'Community Roles',prayers:'Prayer Requests',messages:'Contact Messages',subscribers:'Subscribers',giving:'Giving',settings:'Church Settings',admins:'Administrators'};
 $('#title').textContent=names[p]||p;
 history.replaceState(null,'','#'+p);
 load(p);
 if(innerWidth<=900){$('#side').classList.remove('open');$('#scrim').classList.remove('open')}
}
function cellHtml(page,k,v){
 if(k==='image_url')return v?`<img src="${esc(v)}" alt="" style="height:46px;width:auto;max-width:90px;object-fit:cover;border-radius:4px;border:1px solid #1B2C55">`:'<span style="opacity:.5">no image</span>';
 if(page==='events'&&k==='date'&&v){try{return esc(new Date(v).toLocaleString('en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'}))}catch(_){}}
 return esc(v);
}
function table(rows,page,filter=''){
 const el=$(`#table-${page}`);if(!el)return;
 const c=configs[page];cache[page]=rows;
 const q=filter.trim().toLowerCase();
 const filtered=q?rows.filter(r=>Object.values(r).some(v=>String(v??'').toLowerCase().includes(q))):rows;
 if(!filtered.length){el.innerHTML='<div class="empty">'+(rows.length?'No records match your search.':'No records yet. Use the button above to create one.')+'</div>';return}
 el.innerHTML=`<div class="table-wrap"><table><thead><tr>${c.cols.map(k=>`<th>${esc(k.replaceAll('_',' '))}</th>`).join('')}<th>Actions</th></tr></thead><tbody>`+
 filtered.map(r=>`<tr>${c.cols.map(k=>`<td>${cellHtml(page,k,r[k])}</td>`).join('')}<td><button class="btn" data-edit="${esc(r.id)}">Edit</button> <button class="btn danger" data-del="${esc(r.id)}">Delete</button></td></tr>`).join('')+
 '</tbody></table></div>';
 $$(`#table-${page} [data-edit]`).forEach(b=>b.onclick=()=>openEditor(page,b.dataset.edit,rows.find(r=>r.id===b.dataset.edit)));
 $$(`#table-${page} [data-del]`).forEach(b=>b.onclick=async()=>{
  if(!confirm('Delete this record?'))return;
  try{await api(c.resource,'DELETE',{id:b.dataset.del});toast('Deleted successfully');await loadContent(page)}catch(e){toast(e.message,'error')}
 });
}
async function loadContent(page){
 const el=$(`#table-${page}`);if(el)el.innerHTML='<div class="loading">Loading…</div>';
 try{const d=await api(configs[page].resource);table(d.items||[],page)}catch(e){if(el)el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}

/* ---------- image upload field (used by Programs & Events) ---------- */
(function(){const st=document.createElement('style');st.textContent='.imgfield{display:grid;gap:10px}.imgfield .imgprev{border:1px dashed #2a3f73;border-radius:8px;min-height:120px;display:grid;place-items:center;overflow:hidden;background:#0b1020;color:#8fa3d6;font-size:13px}.imgfield .imgprev img{display:block;width:100%;max-height:340px;object-fit:contain;background:#000}.imgfield .imgbtns{display:flex;gap:8px;flex-wrap:wrap}.imgfield .imgnote{font-size:12px;opacity:.7}';document.head.appendChild(st)})();
function imageFieldHtml(n,label,v,attrs='',note='JPG, PNG or WEBP. Large images are resized automatically. The whole flyer is shown on the website (never cropped).'){
 return `<div class="field"><label>${esc(label)}</label><div class="imgfield" data-imgfield="${n}" ${attrs}>
  <div class="imgprev">${v?`<img src="${esc(v)}" alt="">`:'No flyer yet — upload one below'}</div>
  <div class="imgbtns"><button type="button" class="btn red" data-pick>Upload flyer / image</button><button type="button" class="btn" data-clear>Remove</button></div>
  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
  <input name="${n}" type="text" value="${esc(v)}" placeholder="…or paste an image link">
  <div class="imgnote">${esc(note)}</div>
 </div></div>`;
}
function compressImage(file,maxSide=1800,quality=.88){
 return new Promise((resolve,reject)=>{
  if(file.type==='image/gif'){resolve(file);return}
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   try{
    const s=Math.min(1,maxSide/Math.max(img.width,img.height)),w=Math.round(img.width*s),h=Math.round(img.height*s);
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d');
    cx.fillStyle='#fff';cx.fillRect(0,0,w,h);cx.drawImage(img,0,0,w,h);URL.revokeObjectURL(url);
    const attempt=q=>cv.toBlob(b=>{if(!b)return reject(Error('Could not process this image'));if(b.size>3.2*1024*1024&&q>.5)attempt(q-.12);else resolve(b)},'image/jpeg',q);
    attempt(quality);
   }catch(e){reject(e)}
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('That file could not be read as an image'))};
  img.src=url;
 });
}
function blobToBase64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(Error('Could not read the file'));r.readAsDataURL(blob)})}

/* like compressImage, but keeps a transparent background (PNG/WebP cut-outs) and reports whether the picture has one */
function prepareImage(file,maxSide=1500){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   URL.revokeObjectURL(url);
   let side=maxSide;
   const attempt=()=>{
    const s=Math.min(1,side/Math.max(img.width,img.height)),w=Math.round(img.width*s),h=Math.round(img.height*s);
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0,w,h);
    let tr=0,n=0;try{const d=cx.getImageData(0,0,w,h).data,step=Math.max(1,Math.floor(Math.sqrt(w*h/40000)));for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){n++;if(d[(y*w+x)*4+3]<245)tr++}}catch(_){}
    const hasAlpha=n>0&&tr/n>0.04;
    cv.toBlob(b=>{
     if(!b)return reject(Error('Could not process this image'));
     if(b.size>3.2*1024*1024&&side>700){side=Math.round(side*.8);attempt();return}
     resolve({blob:b,hasAlpha});
    },hasAlpha?'image/webp':'image/jpeg',hasAlpha?.9:.88);
   };
   attempt();
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('That file could not be read as an image'))};
  img.src=url;
 });
}
function bindImageFields(form){
 form.querySelectorAll('[data-imgfield]').forEach(box=>{
  const name=box.dataset.imgfield,prev=box.querySelector('.imgprev'),file=box.querySelector('input[type=file]'),field=form.elements[name],pick=box.querySelector('[data-pick]'),clr=box.querySelector('[data-clear]');
  const show=u=>{prev.innerHTML=u?`<img src="${esc(u)}" alt="">`:'No flyer yet — upload one below'};
  pick.onclick=()=>file.click();
  clr.onclick=()=>{field.value='';show('');if(box.dataset.detect&&form.elements[box.dataset.detect])form.elements[box.dataset.detect].value='cutout'};
  field.addEventListener('input',()=>show(field.value.trim()));
  file.onchange=async()=>{
   const f=file.files[0];file.value='';if(!f)return;
   if(!/^image\//.test(f.type)){toast('Please choose an image file (JPG, PNG or WEBP)','error');return}
   const old=pick.textContent;pick.disabled=true;pick.textContent='Uploading…';
   try{
    let blob,hasAlpha=false;
    if(box.dataset.alpha==='1'){const pr=await prepareImage(f);blob=pr.blob;hasAlpha=pr.hasAlpha}else blob=await compressImage(f);
    const token=await TCCAdmin.token();
    const r=await fetch('/api/upload',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({contentType:blob.type||'image/jpeg',dataBase64:await blobToBase64(blob),caption:f.name,category:box.dataset.category||'Program Flyer',purpose:box.dataset.purpose||'program'})});
    let d={};try{d=await r.json()}catch(_){}
    if(!r.ok)throw Error(d.error||`Upload failed (${r.status})`);
    field.value=d.url;show(d.url);if(box.dataset.detect&&form.elements[box.dataset.detect])form.elements[box.dataset.detect].value=hasAlpha?'cutout':'photo';toast('Photo uploaded. Press Save to publish it.');
   }catch(e){toast(e.message,'error')}
   finally{pick.disabled=false;pick.textContent=old}
  };
 });
}


/* ---------- App Notifications (mobile app push) ---------- */
async function pushApi(action,method='GET',body=null){
 const token=await TCCAdmin.token();
 const r=await fetch('/api/push?action='+action,{method,headers:Object.assign({Authorization:`Bearer ${token}`},body?{'Content-Type':'application/json'}:{}),body:body?JSON.stringify(body):undefined,cache:'no-store'});
 let d={};try{d=await r.json()}catch(_){}
 if(!r.ok)throw Error(d.error||`Request failed (${r.status})`);
 return d;
}
async function loadPush(){
 const box=$('#pushStats'),setup=$('#pushSetup'),rec=$('#pushRecent');if(!box)return;
 box.textContent='Loading…';
 try{
  const d=await pushApi('stats');
  box.textContent=`${d.devices} phone${d.devices===1?'':'s'} have the app (iPhone ${d.ios}, Android ${d.android}). ${d.wantsLive} want live alerts, ${d.wantsNews} want announcements.`;
  $('#pushAuto').checked=d.auto_push!==false;
  const todo=[];if(!d.setup.cronSecret)todo.push('To announce a live service when nobody has the website open, add CRON_SECRET in Vercel and set up the one-minute check (see APP-NOTIFICATIONS-GUIDE.md).');if(!d.setup.youtubeKey)todo.push('Automatic YouTube detection is off (no YOUTUBE_API_KEY), so alerts only go out when you tick "Broadcast is LIVE" in Live Control.');
  setup.style.display=todo.length?'block':'none';setup.textContent=todo.join(' ');
  rec.textContent='';
  if(!d.recent.length)rec.textContent='Nothing sent yet.';
  d.recent.forEach(x=>{const row=document.createElement('div');row.style.cssText='padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08)';row.textContent=`${new Date(x.created_at).toLocaleString('en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})} · ${x.kind==='live'?'Live alert':'Message'} · ${x.title} · delivered to ${x.recipients}${x.failed?` (${x.failed} failed)`:''}`;rec.appendChild(row)});
 }catch(e){
  box.textContent=/relation|does not exist|schema cache|push_/i.test(e.message)?'One-time setup needed: run supabase/push_notifications_migration.sql in Supabase (SQL Editor), then reload this page.':e.message;
 }
}
$('#pushAuto')?.addEventListener('change',async e=>{
 try{await api('live_status','POST',{data:{auto_push:e.target.checked}});toast(e.target.checked?'Automatic live alerts are ON':'Automatic live alerts are OFF')}
 catch(x){e.target.checked=!e.target.checked;toast(/auto_push|column|schema cache/i.test(x.message)?'One-time setup needed: run supabase/push_notifications_migration.sql in Supabase (SQL Editor).':x.message,'error')}
});
$('#pushForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,btn=f.querySelector('button');
 if(!confirm('Send this notification to the phones now? It cannot be taken back.'))return;
 btn.disabled=true;
 try{
  const d=await pushApi('send','POST',{title:f.elements.title.value.trim(),body:f.elements.body.value.trim(),audience:f.elements.audience.value,screen:f.elements.screen.value});
  toast(d.devices?`Sent to ${d.sent} of ${d.devices} phones`:'No phones to send to yet');f.reset();loadPush();
 }catch(x){toast(x.message,'error')}
 finally{btn.disabled=false}
});
function enhanceStaticImageFields(){
 const about=$('#aboutForm');
 if(about&&about.elements.about_image_url&&!about.querySelector('[data-imgfield]')){
  const fe=about.elements.about_image_url.closest('.field');
  fe.outerHTML=imageFieldHtml('about_image_url','About photo','','data-purpose="about" data-category="About"','JPG, PNG or WEBP. Large images are resized automatically. You can also paste an image link.');
  bindImageFields(about);
 }
 const wf=$('#welcomeForm');
 if(wf&&!wf.querySelector('[data-imgfield]')){
  const fe=wf.querySelector('.welcome-photo-slot');
  fe.outerHTML=imageFieldHtml('welcome_photo_url','Photo','','data-purpose="welcome" data-category="Welcome" data-alpha="1" data-detect="welcome_photo_mode"','Use a portrait picture. A PNG or WEBP with a transparent background looks best (she appears to stand on the page). A normal photo is shown in a rounded frame. Leave empty to use the standard photo.');
  bindImageFields(wf);
 }
}
/* ---------- video / audio upload field: the file goes straight to Supabase Storage (no 4.5 MB limit) ---------- */
(function(){const st=document.createElement('style');st.textContent='.mediafield{display:grid;gap:10px}.mediafield .mprev{border:1px dashed #2a3f73;border-radius:8px;min-height:70px;display:grid;place-items:center;overflow:hidden;background:#0b1020;color:#8fa3d6;font-size:13px;padding:8px;text-align:center;word-break:break-all}.mediafield video{width:100%;max-height:240px;background:#000}.mediafield audio{width:100%}.mediafield .mbtns{display:flex;gap:8px;flex-wrap:wrap}.mediafield .mbar{height:8px;border-radius:4px;background:#12203f;overflow:hidden;display:none}.mediafield .mbar>i{display:block;height:100%;width:0;background:var(--red);transition:width .15s}.mediafield .mnote{color:#8fa3d6;font-size:12px}';document.head.appendChild(st)})();
const MEDIA_EXT={'sermon-video':{mp4:1,webm:1},'sermon-audio':{mp3:1,m4a:1}};
const isDirectMedia=u=>/\.(mp4|webm|mp3|m4a)(\?|#|$)/i.test(u);
function mediaFieldHtml(n,label,v,o={}){
 const kind=o.kind||'video';
 return `<div class="field"><label>${esc(label)}</label><div class="mediafield" data-mediafield="${esc(n)}" data-bucket="${esc(o.bucket||'')}" data-kind="${esc(kind)}" data-duration="${esc(o.durationField||'')}">
  <div class="mprev"></div>
  <div class="mbtns"><button type="button" class="btn red" data-pick>Upload ${kind==='audio'?'audio':'video'} file</button><button type="button" class="btn" data-clear>Remove</button></div>
  <input type="file" accept="${esc(o.accept||'')}" hidden>
  <div class="mbar"><i></i></div>
  <input name="${esc(n)}" type="text" value="${esc(v)}" placeholder="…or paste a link">
  <div class="mnote">${esc(o.note||'')}</div></div></div>`;
}
async function uploadLarge(file,bucket,onProgress){
 const ext=(file.name.split('.').pop()||'').toLowerCase();
 if(!(MEDIA_EXT[bucket]&&MEDIA_EXT[bucket][ext]))throw Error('This file type is not allowed here. Use '+Object.keys(MEDIA_EXT[bucket]||{}).join(' or ').toUpperCase()+'.');
 const token=await TCCAdmin.token();if(!token)throw Error('Your admin session has expired. Please sign in again.');
 /* step 1 of 2: ask our server for a one-time upload link */
 let r,d={};
 try{r=await fetch('/api/upload?action=sign',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({bucket,ext})});}
 catch(e){throw Error('Step 1 of 2 failed: could not reach the website server. Check your connection.')}
 try{d=await r.json()}catch(_){}
 if(!r.ok){
  console.error('upload step 1 failed',r.status,d);
  const m=d.error||'';
  if(r.status===400&&/Unsupported file type/i.test(m))throw Error('Step 1 of 2 failed (400): the website is still running the OLD upload.js. Copy the new upload.js into BOTH lib/api and api, deploy, and try again.');
  if(r.status===404)throw Error('Step 1 of 2 failed (404): /api/upload was not found.');
  throw Error(`Step 1 of 2 failed (${r.status}): ${m||'no details'}`+(r.status===500?' - the storage bucket "'+bucket+'" probably does not exist yet. Run sql/security_fixes.sql PART 1 in Supabase.':''));
 }
 if(!d.signedUrl)throw Error('Step 1 of 2 failed: the server did not return an upload link.');
 /* step 2 of 2: send the file straight to Supabase Storage */
 return new Promise((resolve,reject)=>{
  const fd=new FormData();fd.append('cacheControl','31536000');fd.append('',file);
  const x=new XMLHttpRequest();x.open('PUT',d.signedUrl);x.setRequestHeader('x-upsert','false');
  x.upload.onprogress=e=>{if(e.lengthComputable&&onProgress)onProgress(e.loaded/e.total)};
  x.onerror=()=>reject(Error('Step 2 of 2 failed: the browser could not reach Supabase Storage (network or blocked request). Open the browser console (F12) for details.'));
  x.ontimeout=()=>reject(Error('Step 2 of 2 failed: the upload timed out.'));
  x.onload=()=>{
   if(x.status>=200&&x.status<300)return resolve(d.publicUrl);
   let m='';try{const j=JSON.parse(x.responseText);m=j.message||j.error||''}catch(_){m=x.responseText||''}
   console.error('upload step 2 failed',x.status,x.responseText);
   let hint='';
   if(x.status===413||/too large|exceed|size/i.test(m))hint=' This file is larger than your Supabase plan or bucket allows. Use a smaller file, or paste a YouTube / Facebook link instead.';
   else if(/mime/i.test(m))hint=' The bucket does not accept this file type. Run sql/security_fixes.sql PART 1 (it creates sermon-video for video and sermon-audio for audio).';
   else if(x.status===401||x.status===403)hint=' The upload link was refused. Start the upload again.';
   reject(Error(`Step 2 of 2 failed (${x.status}): ${m||'no details'}.${hint}`));
  };
  x.send(fd);
 });
}
function mediaDuration(url){return new Promise(res=>{const a=new Audio();a.preload='metadata';a.onloadedmetadata=()=>res(isFinite(a.duration)?Math.round(a.duration):0);a.onerror=()=>res(0);a.src=url})}
function bindMediaFields(form){
 form.querySelectorAll('[data-mediafield]').forEach(box=>{
  const name=box.dataset.mediafield,kind=box.dataset.kind,bucket=box.dataset.bucket,dur=box.dataset.duration;
  const prev=box.querySelector('.mprev'),file=box.querySelector('input[type=file]'),field=form.elements[name],pick=box.querySelector('[data-pick]'),clr=box.querySelector('[data-clear]'),bar=box.querySelector('.mbar'),fill=bar.firstElementChild;
  const show=u=>{
   if(!u){prev.textContent=kind==='audio'?'No audio yet':'No video yet';return}
   if(isDirectMedia(u))prev.innerHTML=kind==='audio'?`<audio controls preload="metadata" src="${esc(u)}"></audio>`:`<video controls preload="metadata" playsinline src="${esc(u)}"></video>`;
   else prev.innerHTML=`<span>Link: ${esc(u)}</span>`;
  };
  show(field.value.trim());
  field.addEventListener('input',()=>show(field.value.trim()));
  pick.onclick=()=>file.click();
  clr.onclick=()=>{field.value='';show('');if(dur&&form.elements[dur])form.elements[dur].value=''};
  file.onchange=async()=>{
   const f=file.files[0];if(!f)return;
   const old=pick.textContent;pick.disabled=true;bar.style.display='block';fill.style.width='0';form.dataset.busy=(+form.dataset.busy||0)+1;
   try{
    const url=await uploadLarge(f,bucket,p=>{const n=Math.round(p*100);fill.style.width=n+'%';pick.textContent='Uploading '+n+'%'});
    field.value=url;show(url);
    if(dur&&form.elements[dur]){const s=await mediaDuration(url);if(s)form.elements[dur].value=s}
    toast('File uploaded. Press Save Changes to publish it.');
   }catch(e){toast(e.message,'error')}
   finally{pick.disabled=false;pick.textContent=old;bar.style.display='none';file.value='';form.dataset.busy=Math.max(0,(+form.dataset.busy||1)-1)}
  };
 });
}
function openEditor(page,id,row={}){
 const c=configs[page],m=$('#modal'),f=$('#editor');if(!m||!f)return;
 $('#modalTitle').textContent=(id?'Edit ':'New ')+c.title;
 f.innerHTML=c.fields.map(([n,label,type,def])=>{
  const v=row[n]??'';
  if(type==='textarea')return `<div class="field"><label>${esc(label)}</label><textarea name="${n}">${esc(v)}</textarea></div>`;
  if(type==='check'){const on=(row[n]===undefined||row[n]===null)?(def!==undefined?def:false):row[n];return `<label class="switch"><input type="checkbox" name="${n}" ${on?'checked':''}> ${esc(label)}</label>`}
  if(type==='image')return imageFieldHtml(n,label,v);
  if(type==='media')return mediaFieldHtml(n,label,v,def||{});
  if(type==='datetime')return `<div class="field"><label>${esc(label)}</label><input name="${n}" type="datetime-local" value="${esc(localDateTimeValue(v))}"></div>`;
  if(type==='date')return `<div class="field"><label>${esc(label)}</label><input name="${n}" type="date" value="${esc(String(v||'').slice(0,10))}"></div>`;
  if(type==='number')return `<div class="field"><label>${esc(label)}</label><input name="${n}" type="number" step="1" value="${esc(v)}"></div>`;
  const inputType=n==='date'?'date':'text';
  return `<div class="field"><label>${esc(label)}</label><input name="${n}" type="${inputType}" value="${esc(v)}"></div>`;
 }).join('')+'<button class="btn red" type="submit">Save Changes</button>';
 m.classList.add('open');
 bindImageFields(f);
 bindMediaFields(f);
 f.onsubmit=async e=>{
  e.preventDefault();
  if(+f.dataset.busy>0){toast('Please wait for the upload to finish, then press Save again.','error');return}
  const data={};
  for(const [n,,type] of c.fields){
   const x=f.elements[n];if(!x)continue;
   if(type==='datetime'){const iso=isoFromLocalDateTime(x.value);if(iso)data[n]=iso;else if(!id){toast('Please choose a date and time','error');return}}
   else if(type==='number'){data[n]=x.value===''?null:Number(x.value)}
   else if(type==='date'){data[n]=x.value||null}
   else if(type==='image'){data[n]=x.value.trim()||null}
   else if(type==='media'){data[n]=x.value.trim()||null}
   else data[n]=x.type==='checkbox'?x.checked:x.value;
  }
  try{await api(c.resource,id?'PATCH':'POST',id?{id,data}:{data});m.classList.remove('open');toast(id?'Changes saved':'Created successfully');await loadContent(page)}
  catch(err){
   const msg=String(err.message||'');
   if(page==='events'&&/column|schema cache/i.test(msg))toast('One-time setup needed: run supabase/programs_graphics_migration.sql in Supabase (SQL Editor), then try again.','error');
   else if(page==='sermons'&&/type date|invalid input syntax/i.test(msg))toast('Please choose a valid date, or leave the date empty.','error');
   else if(page==='sermons'&&/audio_url|audio_seconds|schema cache|does not exist/i.test(msg))toast('Setup needed: the sermons table has no audio columns yet. In Supabase > SQL Editor run sql/audio_columns.sql, then press Save again (your uploaded file is kept).','error');
   else toast(msg,'error');
  }
 };
}
async function loadHero(){
 try{
  const d=await api('settings'),s=(d.items||[])[0]||{};
  ['hero_eyebrow','hero_title','hero_body','hero_interval_seconds'].forEach(n=>{const x=$('#heroForm').elements[n];if(x)x.value=s[n]??''});
  ['about_label','about_heading','about_body','about_quote','about_image_url'].forEach(n=>{const x=$('#aboutForm').elements[n];if(x)x.value=s[n]??''});
  {const ax=$('#aboutForm').elements.about_image_url;if(ax)ax.dispatchEvent(new Event('input'))}
 }catch(e){toast(e.message,'error')}
}
function localDateTimeValue(iso){if(!iso)return '';try{const d=new Date(iso);if(Number.isNaN(d.getTime()))return '';const pad=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`}catch(_){return ''}}
function isoFromLocalDateTime(v){if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()}
async function saveSettings(form){
 const data={};[...form.elements].forEach(x=>{if(x.name)data[x.name]=x.type==='checkbox'?x.checked:(x.type==='number'?(x.value===''?null:Number(x.value)):x.value)});
 if(data.launch_date!==undefined)data.launch_date=isoFromLocalDateTime(data.launch_date);
 if(data.library_url&&!/^https?:\/\//i.test(data.library_url.trim())){toast('The library link must start with https://','error');return}
 try{await api('settings','POST',{data});toast('Saved successfully')}catch(e){const m=String(e.message||'');toast(/welcome_/i.test(m)?'One-time setup needed: run supabase/welcome_page_migration.sql in Supabase (SQL Editor), then save again.':/library_|column|schema cache/i.test(m)?'One-time setup needed: run supabase/library_link_migration.sql in Supabase (SQL Editor), then save again.':m,'error')}
}
async function loadLive(){
 try{
  const d=await api('live_status'),s=(d.items||[])[0]||{},f=$('#liveForm');
  ['title','description','stream_url','embed_url','youtube_channel_id'].forEach(n=>{if(f.elements[n])f.elements[n].value=s[n]??''});if(f.elements.auto_enabled)f.elements.auto_enabled.checked=!!s.auto_enabled;
  f.elements.is_live.checked=!!s.is_live;window.TCCLive&&TCCLive.refreshAdminPreview&&TCCLive.refreshAdminPreview();$('#liveStatus').textContent=s.is_live?'LIVE NOW':'OFFLINE';$('#liveBadge').classList.toggle('live',!!s.is_live);
 }catch(e){$('#liveStatus').textContent='ERROR';toast(e.message,'error')}
}
async function loadGallery(){
 const el=$('#galleryGrid');el.innerHTML='<div class="loading">Loading media…</div>';
 try{
  const d=await api('gallery'),rows=d.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No media yet. Upload or add your first photo or video.</div>';return}
  el.innerHTML=rows.map(r=>{const isVideo=r.media_type==='video';const thumb=isVideo?`<video src="${esc(r.url)}" muted loop playsinline></video>`:`<img src="${esc(r.url)}" alt="${esc(r.caption||'')}">`;return `<article class="media">${thumb}<div class="media-body"><div class="media-title">${esc(r.caption||'Untitled')}${isVideo?'<span class="media-tag">Video</span>':''}</div><div class="media-meta">${esc(r.category||'Gallery')}</div><button class="btn danger" data-gdel="${esc(r.id)}">Delete</button></div></article>`}).join('');
  $$('[data-gdel]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this media record?'))return;try{await api('gallery','DELETE',{id:b.dataset.gdel});toast('Photo removed');await loadGallery()}catch(e){toast(e.message,'error')}});
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}
async function upload(file){
 if(!file)return;
 const isVideo=file.type.startsWith('video/');
 const maxBytes=isVideo?8*1024*1024:5*1024*1024;
 if(file.size>maxBytes){toast(`${isVideo?'Video':'Image'} must be ${Math.round(maxBytes/(1024*1024))}MB or smaller. For a longer clip, use "Add by URL" instead.`,'error');return}
 const category=prompt('Category: type Hero for a homepage background, or Gallery','Hero')||'Gallery';
 const reader=new FileReader();
 reader.onload=async()=>{
  try{
   const token=await TCCAdmin.token(),parts=String(reader.result).split(',');
   const r=await fetch('/api/upload',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({contentType:file.type,dataBase64:parts[1],caption:file.name,category})});
   let d={};try{d=await r.json()}catch(_){}
   if(!r.ok)throw Error(d.error||`Upload failed (${r.status})`);
   toast(`${isVideo?'Video':'Photo'} uploaded successfully`);await loadGallery();
  }catch(e){toast(e.message,'error')}
 };reader.readAsDataURL(file);
}
async function addMediaByUrl(){
 const url=prompt('Paste the direct image or video URL (e.g. ending in .jpg, .mp4, .webm):');
 if(!url)return;
 const isVideo=/\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(url);
 const category=prompt('Category: type Hero for a homepage background, or Gallery','Hero')||'Gallery';
 const caption=prompt('Optional caption:','')||'';
 try{
  await api('gallery','POST',{data:{url,caption,category,media_type:isVideo?'video':'image',is_active:true,display_order:0}});
  toast(`${isVideo?'Video':'Photo'} added successfully`);await loadGallery();
 }catch(e){toast(e.message,'error')}
}
async function loadGivingAccounts(){
 const el=$('#table-givingAccounts'); if(!el)return; el.innerHTML='<div class="loading">Loading…</div>';
 try{
  const d=await api('giving_accounts'); const rows=d.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No offering accounts yet. Click “Add Account” to publish one.</div>';return}
  el.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Label</th><th>Bank</th><th>Account Name</th><th>Account Number</th><th>Currency</th><th>Active</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.label||'Offering')}</td><td>${esc(r.bank_name||'—')}</td><td>${esc(r.account_name||'—')}</td><td>${esc(r.account_number||'—')}</td><td>${esc(r.currency||'—')}</td><td>${r.is_active?'Yes':'No'}</td><td><button class="btn" data-ga-edit="${esc(r.id)}">Edit</button> <button class="btn danger" data-ga-del="${esc(r.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-ga-edit]').forEach(b=>b.onclick=()=>openGivingAccountEditor(rows.find(r=>r.id===b.dataset.gaEdit)));
  $$('[data-ga-del]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this offering account? It will disappear from the public Give page.'))return;try{await api('giving_accounts','DELETE',{id:b.dataset.gaDel});toast('Offering account deleted');await loadGivingAccounts()}catch(e){toast(e.message,'error')}});
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}
function openGivingAccountEditor(row={}){
 const m=$('#modal'),f=$('#editor'); if(!m||!f)return;
 $('#modalTitle').textContent=row.id?'Edit Offering Account':'Add Offering Account';
 const fields=[['label','Display label','text'],['bank_name','Bank name','text'],['account_name','Account name','text'],['account_number','Account number','text'],['sort_code','Sort code / branch code','text'],['currency','Currency','text'],['instructions','Instructions','textarea'],['display_order','Display order','number']];
 f.innerHTML=fields.map(([n,l,t])=>t==='textarea'?`<div class="field"><label>${l}</label><textarea name="${n}">${esc(row[n]??'')}</textarea></div>`:`<div class="field"><label>${l}</label><input name="${n}" type="${t}" value="${esc(row[n]??(n==='currency'?'NGN':n==='display_order'?'0':''))}" ${n==='bank_name'||n==='account_name'||n==='account_number'?'required':''}></div>`).join('')+`<label class="switch"><input type="checkbox" name="is_active" ${(!row.id || row.is_active !== false)?'checked':''}> Publish this account on the public Give page</label><button class="btn red" type="submit">Save Account</button>`;
 m.classList.add('open');
 f.onsubmit=async e=>{e.preventDefault();const data={};fields.forEach(([n])=>{const x=f.elements[n];if(x)data[n]=x.type==='number'?Number(x.value||0):x.value});data.is_active=f.elements.is_active.checked;try{await api('giving_accounts',row.id?'PATCH':'POST',row.id?{id:row.id,data}:{data});m.classList.remove('open');toast(row.id?'Account updated':'Account published');await loadGivingAccounts()}catch(err){toast(err.message,'error')}};
}

async function privatePage(p){
 const el=$(`#table-${p}`);el.innerHTML='<div class="loading">Loading…</div>';
 try{
  const d=await api(resourceMap[p]),rows=d.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No records yet.</div>';return}
  const keys=Object.keys(rows[0]).slice(0,7);
  el.innerHTML=`<div class="table-wrap"><table><thead><tr>${keys.map(k=>`<th>${esc(k.replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+keys.map(k=>`<td>${esc(r[k])}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}
async function dashboard(){
 for(const [id,r] of [['cnews','news'],['cevents','events'],['cprayers','prayer_requests'],['cmessages','visitors']]){
  try{$('#'+id).textContent=(await api(r)).items?.length??0}catch(_){$('#'+id).textContent='—'}
 }
}
async function analytics(){
 for(const [id,r] of [['cvisitors','visitors'],['csubs','subscribers'],['cgiving','giving_records'],['cgallery','gallery'],['ccommunity','community_posts']]){
  try{$('#'+id).textContent=(await api(r)).items?.length??0}catch(_){$('#'+id).textContent='—'}
 }
}
async function loadSettings(){
 try{
  const d=await api('settings'),s=(d.items||[])[0]||{};
  ['church_name','email','phone','location','map_url','logo_url'].forEach(n=>{const x=$('#settingsForm').elements[n];if(x)x.value=s[n]??''});
  const lib=$('#libraryForm'); if(lib){lib.elements.library_enabled.checked=s.library_enabled!==false;lib.elements.library_url.value=s.library_url||'https://cyberbishop.org';lib.elements.library_title.value=s.library_title||'';lib.elements.library_text.value=s.library_text||'';lib.elements.library_button.value=s.library_button||''}
  const wf=$('#welcomeForm'); if(wf){const E=wf.elements;E.welcome_enabled.checked=s.welcome_enabled!==false;E.welcome_photo_url.value=s.welcome_photo_url||'';E.welcome_photo_mode.value=s.welcome_photo_mode||'cutout';E.welcome_title.value=s.welcome_title||'';E.welcome_love.value=s.welcome_love||'';E.welcome_button.value=s.welcome_button||'';E.welcome_hours.value=s.welcome_hours||24}
  ['#aboutForm','#welcomeForm'].forEach(sel=>{const f=$(sel);if(f)f.querySelectorAll('[data-imgfield]').forEach(b=>{const x=f.elements[b.dataset.imgfield];if(x)x.dispatchEvent(new Event('input'))})});
  const lf=$('#launchForm'); if(lf){lf.elements.launch_enabled.checked=!!s.launch_enabled;lf.elements.launch_date.value=localDateTimeValue(s.launch_date);lf.elements.launch_timezone.value=s.launch_timezone||'Africa/Lagos';lf.elements.launch_title.value=s.launch_title||'THE ORIGIN IS NEAR';lf.elements.launch_subtitle.value=s.launch_subtitle||'Christ at the centre. Everything else follows.';lf.elements.launch_complete_title.value=s.launch_complete_title||'WE ARE LIVE';lf.elements.launch_complete_body.value=s.launch_complete_body||'Welcome to The Christocentric Church.';}
  ['facebook_url','instagram_url','youtube_url','spotify_url'].forEach(n=>{const x=$('#socialForm').elements[n];if(x)x.value=s[n]??''});
 }catch(e){toast(e.message,'error')}
}
async function rolesApi(type,method='GET',body=null){
 const token=await TCCAdmin.token();
 if(!token) throw Error('Your admin session has expired. Please sign in again.');
 const opt={method,headers:{Authorization:`Bearer ${token}`}};
 if(body){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body)}
 const r=await fetch(`/api/roles?type=${encodeURIComponent(type)}`,opt);
 let d={};try{d=await r.json()}catch(_){}
 if(!r.ok)throw Error(d.error||`Request failed (${r.status})`);
 return d;
}
const fmtDate=iso=>{if(!iso)return'—';try{return new Date(iso).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}catch(_){return'—'}};
let allDepartments=[],allMembersCache=[];

async function loadDeptHeads(){
 const el=$('#table-deptHeads');
 try{
  const d=await rolesApi('department-heads');const rows=d.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No department heads assigned yet.</div>';return}
  el.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.display_name||'—')}</td><td>${esc(r.email||'—')}</td><td>${esc(r.department_name||'—')}</td><td><button class="btn danger" data-removehead="${esc(r.id)}">Remove Head Status</button></td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-removehead]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Remove department head status from this member?'))return;
   try{await rolesApi('remove-head','POST',{profile_id:b.dataset.removehead});toast('Head status removed');await loadRoles()}catch(e){toast(e.message,'error')}
  });
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}

async function loadAllInvites(){
 const el=$('#table-allInvites');
 try{
  const inv=await rolesApi('invites');const rows=inv.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No invite links generated yet.</div>';return}
  el.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Department</th><th>For</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.department_name||'—')}</td><td>${esc(r.applicant_name||r.applicant_email||'—')}</td><td>${esc(r.status)}</td><td>${fmtDate(r.created_at)}</td><td>${r.status==='pending'?`<button class="btn" data-copyinv="${esc(r.token)}">Copy Link</button> <button class="btn danger" data-revokeinv="${esc(r.id)}">Revoke</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-copyinv]').forEach(b=>b.onclick=async()=>{
   const url=`${location.origin}/community.html?invite=${b.dataset.copyinv}`;
   try{await navigator.clipboard.writeText(url);toast('Invite link copied')}catch(_){prompt('Copy this invite link:',url)}
  });
  $$('[data-revokeinv]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Revoke this invite link?'))return;
   try{await rolesApi('revoke-invite','POST',{id:b.dataset.revokeinv});toast('Invite revoked');await loadAllInvites()}catch(e){toast(e.message,'error')}
  });
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}

function renderAllMembers(rows,filter=''){
 const el=$('#table-allMembers');
 const q=filter.trim().toLowerCase();
 const filtered=q?rows.filter(r=>[r.display_name,r.email,r.department_name,r.role].some(v=>String(v??'').toLowerCase().includes(q))):rows;
 if(!filtered.length){el.innerHTML='<div class="empty">'+(rows.length?'No members match your search.':'No members yet.')+'</div>';return}
 const deptOptions=allDepartments.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('');
 el.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Actions</th></tr></thead><tbody>${filtered.map(r=>`<tr>
  <td>${esc(r.display_name||'—')}</td><td>${esc(r.email||'—')}</td>
  <td>${r.role==='department_head'?'Department Head':'Member'}</td>
  <td>${esc(r.department_name||'—')}</td>
  <td>${r.is_suspended?'Suspended':'Active'}</td>
  <td style="white-space:nowrap">
   ${r.role!=='department_head'?`<select data-makehead="${esc(r.id)}" style="background:#080808;color:#eee;border:1px solid #292929;border-radius:6px;padding:6px"><option value="">Make head of…</option>${deptOptions}</select>`:''}
   ${r.is_suspended?`<button class="btn" data-unsuspend="${esc(r.id)}">Reinstate</button>`:`<button class="btn danger" data-suspend="${esc(r.id)}">Suspend</button>`}
  </td>
 </tr>`).join('')}</tbody></table></div>`;
 $$('[data-makehead]').forEach(s=>s.onchange=async()=>{
  if(!s.value)return;
  try{await rolesApi('assign-head','POST',{profile_id:s.dataset.makehead,department_id:s.value});toast('Assigned as department head');await loadRoles()}catch(e){toast(e.message,'error');s.value=''}
 });
 $$('[data-suspend]').forEach(b=>b.onclick=async()=>{
  if(!confirm('Suspend this member? They will be blocked from signing in to the community platform.'))return;
  try{await rolesApi('suspend','POST',{profile_id:b.dataset.suspend});toast('Member suspended');await loadRoles()}catch(e){toast(e.message,'error')}
 });
 $$('[data-unsuspend]').forEach(b=>b.onclick=async()=>{
  try{await rolesApi('unsuspend','POST',{profile_id:b.dataset.unsuspend});toast('Member reinstated');await loadRoles()}catch(e){toast(e.message,'error')}
 });
}

async function loadAllMembers(){
 const el=$('#table-allMembers');
 try{
  const d=await rolesApi('all-members');allMembersCache=d.items||[];
  renderAllMembers(allMembersCache);
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}

async function loadRoles(){
 try{
  if(!allDepartments.length){const d=await api('departments');allDepartments=d.items||[];
   $('#roleInviteDept').innerHTML=allDepartments.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('');
  }
 }catch(e){/* department list best-effort */}
 loadDeptHeads();loadAllInvites();loadAllMembers();loadActiveMeetings();
 const search=$('[data-search="allMembers"]');
 if(search)search.oninput=()=>renderAllMembers(allMembersCache,search.value);
}

async function meetingsApi(type,method='GET',body=null){
 const token=await TCCAdmin.token();
 if(!token) throw Error('Your admin session has expired. Please sign in again.');
 const opt={method,headers:{Authorization:`Bearer ${token}`}};
 if(body){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body)}
 const r=await fetch(`/api/meetings?type=${encodeURIComponent(type)}`,opt);
 let d={};try{d=await r.json()}catch(_){}
 if(!r.ok)throw Error(d.error||`Request failed (${r.status})`);
 return d;
}

async function loadActiveMeetings(){
 const el=$('#table-activeMeetings');
 try{
  const d=await meetingsApi('active');const rows=d.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No live meetings right now.</div>';return}
  el.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Title</th><th>Department</th><th>Started</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.title)}</td><td>${esc(r.department_name)}</td><td>${fmtDate(r.started_at)}</td><td><button class="btn" data-joinmeet="${esc(r.id)}">Join</button> <button class="btn danger" data-endmeet="${esc(r.id)}">End</button></td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-joinmeet]').forEach(b=>b.onclick=async()=>{
   try{const d=await meetingsApi('join','POST',{meeting_id:b.dataset.joinmeet});window.open(d.join_url,'_blank','noopener')}catch(e){toast(e.message,'error')}
  });
  $$('[data-endmeet]').forEach(b=>b.onclick=async()=>{
   if(!confirm('End this meeting for everyone?'))return;
   try{await meetingsApi('end','POST',{meeting_id:b.dataset.endmeet});toast('Meeting ended');await loadActiveMeetings()}catch(e){toast(e.message,'error')}
  });
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}

function bindMeetingForm(){
 $('#meetingForm')?.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button'),msg=$('#meetingMsg');
  btn.disabled=true;msg.textContent='Starting meeting…';
  try{
   const d=await meetingsApi('start','POST',{title:f.title.value,department_id:f.department_id.value});
   msg.textContent=`Meeting started: ${d.meeting.title}`;
   window.open(d.join_url,'_blank','noopener');
   f.title.value='';await loadActiveMeetings();
  }catch(err){msg.textContent=err.message}finally{btn.disabled=false}
 });
}

function load(p){
 if(configs[p])loadContent(p);else if(p==='dashboard')dashboard();else if(p==='analytics')analytics();else if(p==='hero')loadHero();else if(p==='live')loadLive();else if(p==='push')loadPush();else if(p==='gallery')loadGallery();else if(p==='roles')loadRoles();else if(p==='giving')loadGiving();else if(['prayers','messages','subscribers'].includes(p))privatePage(p);else if(p==='settings')loadSettings();else if(p==='admins')$('#adminInfo').textContent=TCCAdmin.user?`Signed in as ${TCCAdmin.user.email}`:'Not signed in';
}
async function loadGiving(){
 loadGivingAccounts();
 const el=$('#table-giving'); if(!el)return; el.innerHTML='<div class="loading">Loading…</div>';
 try{
  const d=await api('giving_records'),rows=d.items||[];
  if(!rows.length){el.innerHTML='<div class="empty">No giving records yet.</div>';return}
  const keys=['donor_name','amount','currency','reference','status','created_at'];
  el.innerHTML=`<div class="table-wrap"><table><thead><tr>${keys.map(k=>`<th>${esc(k.replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+keys.map(k=>`<td>${esc(r[k])}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
 }catch(e){el.innerHTML=`<div class="errorbox">${esc(e.message)}</div>`}
}

function bind(){
 $$('[data-p]').forEach(b=>b.onclick=()=>go(b.dataset.p));
 $$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
 $$('[data-create]').forEach(b=>b.onclick=()=>openEditor(b.dataset.create,null,{}));
 $$('[data-search]').forEach(i=>i.oninput=()=>table(cache[i.dataset.search]||[],i.dataset.search,i.value));
 $('#closeModal')?.addEventListener('click',()=>$('#modal').classList.remove('open'));
 $('#modal')?.addEventListener('click',e=>{if(e.target.id==='modal')$('#modal').classList.remove('open')});
 $('#viewSite')?.addEventListener('click',()=>location.href='/');
 $('#logout')?.addEventListener('click',async()=>{await TCCAdmin.logout();location.reload()});
 $('#menu')?.addEventListener('click',()=>{$('#side').classList.add('open');$('#scrim').classList.add('open')});
 $('#scrim')?.addEventListener('click',()=>{$('#side').classList.remove('open');$('#scrim').classList.remove('open')});
 $('#heroForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#aboutForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#settingsForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#libraryForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#welcomeForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#welcomePreview')?.addEventListener('click',()=>window.open('/?welcome=1','_blank'));
 $('#launchForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#socialForm')?.addEventListener('submit',e=>{e.preventDefault();saveSettings(e.target)});
 $('#autoCheck')?.addEventListener('click',async()=>{
  const box=$('#autoCheckResult'),f=$('#liveForm'),b=$('#autoCheck');box.style.display='block';box.textContent='Checking YouTube…';b.disabled=true;
  try{
   const token=await TCCAdmin.token();
   const r=await fetch('/api/live-status?check=1&channel='+encodeURIComponent(f.elements.youtube_channel_id.value.trim()),{headers:{Authorization:`Bearer ${token}`},cache:'no-store'});
   const d=await r.json();
   if(!r.ok)box.textContent=d.error||'Could not run the test';
   else if(!d.ok)box.textContent='\u26a0 '+d.message;
   else box.textContent='\u2713 Connected to \u201c'+d.channelTitle+'\u201d. '+(d.live?'It is LIVE right now: \u201c'+d.live.title+'\u201d'+(d.live.embeddable?'.':' (but YouTube has embedding switched off for it, so visitors will get a button that opens YouTube).'):'Not live at the moment'+(d.last?'. Last broadcast: \u201c'+d.last.title+'\u201d.':'.'));
  }catch(e){box.textContent=e.message}
  finally{b.disabled=false}
 });
 $('#liveForm')?.addEventListener('submit',async e=>{e.preventDefault();const data={};[...e.currentTarget.elements].forEach(x=>{if(x.name)data[x.name]=x.type==='checkbox'?x.checked:x.value});try{await api('live_status','POST',{data});toast('Live settings saved');await loadLive()}catch(x){const m=String(x.message||'');toast(/auto_enabled|youtube_channel_id|column|schema cache/i.test(m)?'One-time setup needed: run supabase/live_auto_youtube_migration.sql in Supabase (SQL Editor), then save again.':m,'error')}});
 $('#roleInviteForm')?.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button'),msg=$('#roleInviteMsg');
  if(!f.department_id.value){msg.textContent='Choose a department first.';return}
  btn.disabled=true;msg.textContent='Generating…';
  try{
   const d=await rolesApi('create-invite','POST',{department_id:f.department_id.value,applicant_name:f.applicant_name.value,applicant_email:f.applicant_email.value});
   msg.innerHTML=`Link ready: <b>${esc(d.invite_url)}</b>`;
   try{await navigator.clipboard.writeText(d.invite_url);toast('Invite link created & copied')}catch(_){toast('Invite link created')}
   f.applicant_name.value='';f.applicant_email.value='';await loadAllInvites();
  }catch(err){msg.textContent=err.message}finally{btn.disabled=false}
 });
 $('#newGivingAccount')?.addEventListener('click',()=>openGivingAccountEditor({}));
 bindMeetingForm();
 $('#uploadBtn')?.addEventListener('click',()=>$('#fileInput').click());
 $('#fileInput')?.addEventListener('change',e=>{if(e.target.files[0])upload(e.target.files[0]);e.target.value=''});
 $('#addMediaUrlBtn')?.addEventListener('click',addMediaByUrl);
}
async function boot(){
 enhanceStaticImageFields();
 try{
  const u=await TCCAdmin.init();if(!u){showLogin();return}
  $('#app').classList.remove('hidden');bind();go(location.hash.slice(1)||'dashboard');
 }catch(e){console.error(e);showLogin(e.message)}
}
boot();
})();
