/* 青魚電腦 — 程式開發室：讓使用者自己寫 App（HTML + JavaScript），安裝後和一般程式一樣用 */
(function(){
'use strict';
const OS=window.OS,{$,esc,uid}=OS.U,S=OS.S;
if(!Array.isArray(S.userApps))S.userApps=[];
if(!S.udata||typeof S.udata!=='object')S.udata={};
const ICON='<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>';
const UICON='<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>';

/* 放進每個自製程式裡的小工具：qene.notify / qene.save / qene.load */
const SDK=`<script>window.qene={
 notify:function(t,b){parent.postMessage({qene:'notify',t:String(t),b:String(b||'')},'*')},
 save:function(d){parent.postMessage({qene:'save',d:JSON.stringify(d)},'*')},
 load:function(cb){var h=function(e){if(e.data&&e.data.qene==='data'){removeEventListener('message',h);var v=null;try{v=JSON.parse(e.data.d)}catch(x){}cb(v)}};addEventListener('message',h);parent.postMessage({qene:'load'},'*')}
};<\/script>`;
const wrap=code=>/<html[\s>]/i.test(code)?code.replace(/<head[^>]*>/i,m=>m+SDK):`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${SDK}<style>body{font-family:system-ui,sans-serif;margin:16px}</style></head><body>${code}</body></html>`;

const TEMPLATES={
 '計數器（會記住數字）':`<h2>計數器</h2>
<p style="font-size:40px;margin:8px 0" id="n">0</p>
<button id="b" style="font-size:18px;padding:8px 18px">+1</button>
<button id="r" style="font-size:18px;padding:8px 18px">歸零</button>
<script>
var n=0,el=document.getElementById('n');
qene.load(function(v){if(v&&typeof v.n==='number'){n=v.n;el.textContent=n}});
b.onclick=function(){n++;el.textContent=n;qene.save({n:n});if(n%10===0)qene.notify('計數器','已經按了 '+n+' 次！')};
r.onclick=function(){n=0;el.textContent=n;qene.save({n:n})};
<\/script>`,
 '待辦清單':`<h2>待辦清單</h2>
<input id="t" placeholder="要做什麼？" style="padding:6px;width:60%"> <button id="a" style="padding:6px 12px">新增</button>
<ul id="l"></ul>
<script>
var items=[];
function draw(){l.innerHTML='';items.forEach(function(x,i){var li=document.createElement('li');li.textContent=x;li.style.cursor='pointer';li.title='點一下刪除';li.onclick=function(){items.splice(i,1);qene.save(items);draw()};l.appendChild(li)})}
qene.load(function(v){if(Array.isArray(v)){items=v;draw()}});
a.onclick=function(){if(t.value.trim()){items.push(t.value.trim());t.value='';qene.save(items);draw()}};
<\/script>`,
 '空白':`<h2>Hello！</h2>
<p>在左邊寫 HTML 和 JavaScript，按「執行」就會在右邊看到結果。</p>
<script>
// qene.notify('標題','內容')  傳送通知
// qene.save(資料)  儲存（重開還在）；qene.load(function(資料){...})  讀回來
<\/script>`
};

function reg(u){
 OS.register({id:u.id,name:u.name,store:true,user:true,desc:'我自己寫的程式',kw:'自製 我寫的 '+u.name,
  g:`linear-gradient(145deg,${u.color},color-mix(in srgb,${u.color} 55%,#000))`,s:UICON,w:520,h:600,minW:280,minH:240,
  create(win){
   const f=document.createElement('iframe');f.className='gmf';f.title=u.name;
   f.setAttribute('sandbox','allow-scripts allow-forms allow-modals allow-pointer-lock');
   const cur=()=>S.userApps.find(x=>x.id===u.id)||u;
   f.srcdoc=wrap(cur().code);win.body.appendChild(f);
   attach(win,f,u.id);
   return {focusEl:()=>f,onFocus(){try{f.contentWindow.focus()}catch(e){}}};
  }});
}
/* iframe ↔ 系統：通知、儲存、讀取（每個程式各自一份資料，上限 200 KB） */
function attach(win,f,id){
 const h=e=>{
  if(e.source!==f.contentWindow)return;const d=e.data;if(!d||typeof d!=='object')return;
  if(d.qene==='notify'&&typeof d.t==='string')OS.notify({app:id,title:d.t.slice(0,60),body:String(d.b||'').slice(0,120)});
  else if(d.qene==='save'&&typeof d.d==='string'&&d.d.length<=200000&&id){S.udata[id]=d.d;OS.save()}
  else if(d.qene==='load')f.contentWindow.postMessage({qene:'data',d:(id&&S.udata[id])||'null'},'*');
 };
 addEventListener('message',h);win.cleanup(()=>removeEventListener('message',h));
}
S.userApps.forEach(u=>{try{reg(u)}catch(e){console.error(e)}});

function install(u){
 const i=S.userApps.findIndex(x=>x.id===u.id);
 if(i<0)S.userApps.push(u);else S.userApps[i]=u;
 if(!S.inst.includes(u.id))S.inst.push(u.id);
 S.removed=S.removed.filter(x=>x!==u.id);
 reg(u);OS.save();OS.tbRender();OS.emit('apps');
}
async function remove(u,win){
 await Promise.all(OS.WM.byApp(u.id).map(w=>OS.WM.close(w,true)));
 S.userApps=S.userApps.filter(x=>x.id!==u.id);delete S.udata[u.id];
 ['inst','startPinned','tbPinned','startup','hiddenApps'].forEach(k=>{S[k]=S[k].filter(x=>x!==u.id)});
 OS.FS.allKids('desktop').filter(n=>n.kind==='app'&&n.app===u.id).forEach(n=>OS.FS.purge([n.id]));
 delete OS.apps[u.id];OS.save();OS.tbRender();OS.emit('apps');
}

OS.userApp={install,remove};
OS.register({id:'devapp',name:'程式開發室',kw:'dev developer code program 開發 寫程式 自己寫 app 程式 編寫 自製',
 g:'linear-gradient(145deg,#8f7cf0,#3b2e9e)',s:ICON,w:920,h:600,minW:520,minH:380,single:true,
 create(win){
  const root=document.createElement('div');root.className='dv';win.body.appendChild(root);
  let cur={id:null,name:'我的第一個程式',color:'#14a094',code:TEMPLATES['計數器（會記住數字）']},dirty=false;
  root.innerHTML=`<div class="dvb">
   <select class="inp dvsel" aria-label="我的程式"></select>
   <input class="inp dvn" maxlength="20" placeholder="程式名稱" aria-label="程式名稱">
   <input class="dvc" type="color" aria-label="圖示顏色" title="圖示顏色">
   <select class="inp dvtp" aria-label="範本"><option value="">套用範本…</option>${Object.keys(TEMPLATES).map(k=>`<option>${esc(k)}</option>`).join('')}</select>
   <button type="button" class="btn" data-a="run">▶ 執行</button>
   <button type="button" class="btn pri" data-a="save">儲存並安裝</button>
   <button type="button" class="btn dng" data-a="del">移除</button></div>
   <div class="dvm"><textarea class="dvt" spellcheck="false" aria-label="程式碼" wrap="off"></textarea><iframe class="dvp" title="預覽" sandbox="allow-scripts allow-forms allow-modals"></iframe></div>
   <div class="dvh">提示：用 <code>qene.save(資料)</code> / <code>qene.load(fn)</code> 儲存資料，<code>qene.notify(標題, 內容)</code> 發通知。安裝後會出現在「開始」和 Program Files。</div>`;
  const sel=$('.dvsel',root),nm=$('.dvn',root),cl=$('.dvc',root),ta=$('.dvt',root),pv=$('.dvp',root);
  attach(win,pv,null);
  function fill(){
   sel.innerHTML=`<option value="">＋ 新程式</option>`+S.userApps.map(u=>`<option value="${u.id}"${u.id===cur.id?' selected':''}>${esc(u.name)}</option>`).join('');
   nm.value=cur.name;cl.value=cur.color;ta.value=cur.code;
   win.setTitle((cur.id?cur.name:'新程式')+' - 程式開發室');
  }
  const run=()=>{pv.srcdoc=wrap(ta.value)};
  fill();run();
  sel.onchange=()=>{const u=S.userApps.find(x=>x.id===sel.value);cur=u?Object.assign({},u):{id:null,name:'新程式',color:'#14a094',code:TEMPLATES['空白']};fill();run()};
  $('.dvtp',root).onchange=e=>{const t=TEMPLATES[e.target.value];if(t){ta.value=t;run()}e.target.value=''};
  ta.addEventListener('keydown',e=>{
   if(e.key==='Tab'){e.preventDefault();const s=ta.selectionStart;ta.setRangeText('  ',s,ta.selectionEnd,'end')}
   else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}
   else if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();save()}
  });
  function save(){
   const name=nm.value.trim();
   if(!name){win.alert('請先幫程式取一個名字。',{title:'程式開發室'});return}
   if(!ta.value.trim()){win.alert('程式碼是空的。',{title:'程式開發室'});return}
   const u={id:cur.id||'u_'+uid(),name,color:cl.value,code:ta.value};
   install(u);cur=Object.assign({},u);fill();run();
   OS.toast('已安裝「'+name+'」，可以在開始選單找到它');
  }
  root.addEventListener('click',async e=>{
   const b=e.target.closest('[data-a]');if(!b)return;
   if(b.dataset.a==='run')run();
   else if(b.dataset.a==='save')save();
   else if(b.dataset.a==='del'){
    const u=S.userApps.find(x=>x.id===cur.id);
    if(!u){OS.toast('這個程式還沒有安裝');return}
    if(!await win.confirm(`要移除「${u.name}」嗎？程式碼和它儲存的資料都會刪除。`,{title:'移除程式',ok:'移除',danger:true}))return;
    await remove(u);cur={id:null,name:'新程式',color:'#14a094',code:TEMPLATES['空白']};fill();run();OS.toast('已移除');
   }
  });
  return {focusEl:()=>ta};
 }});
})();
