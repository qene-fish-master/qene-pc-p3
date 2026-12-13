/* 青魚電腦 — 虛擬檔案系統（資料存在瀏覽器 IndexedDB） */
(function(){
'use strict';
const OS=window.OS,{uid,cmp}=OS.U;
const DB={db:null,mem:false,m:{kv:new Map(),blobs:new Map()}};
DB.open=()=>new Promise(res=>{
 try{
  const q=indexedDB.open('qene-pc',1);
  q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');if(!d.objectStoreNames.contains('blobs'))d.createObjectStore('blobs')};
  q.onsuccess=()=>{DB.db=q.result;DB.db.onversionchange=()=>{try{DB.db.close()}catch(e){}DB.db=null;DB.mem=true};res()};
  q.onerror=q.onblocked=()=>{DB.mem=true;res()};
 }catch(e){DB.mem=true;res()}
});
DB.get=(store,key)=>new Promise(res=>{
 if(!DB.db)return res(DB.m[store].has(key)?DB.m[store].get(key):null);
 try{const t=DB.db.transaction(store,'readonly'),r=t.objectStore(store).get(key);t.oncomplete=()=>res(r.result===undefined?null:r.result);t.onerror=t.onabort=()=>res(null)}catch(e){res(null)}
});
DB.put=(store,key,val)=>new Promise(res=>{
 if(!DB.db){DB.m[store].set(key,val);return res(true)}
 try{const t=DB.db.transaction(store,'readwrite');t.objectStore(store).put(val,key);t.oncomplete=()=>res(true);t.onerror=t.onabort=()=>res(false)}catch(e){res(false)}
});
DB.del=(store,key)=>new Promise(res=>{
 if(!DB.db){DB.m[store].delete(key);return res(true)}
 try{const t=DB.db.transaction(store,'readwrite');t.objectStore(store).delete(key);t.oncomplete=()=>res(true);t.onerror=t.onabort=()=>res(false)}catch(e){res(false)}
});
DB.clear=store=>new Promise(res=>{
 if(!DB.db){DB.m[store].clear();return res(true)}
 try{const t=DB.db.transaction(store,'readwrite');t.objectStore(store).clear();t.oncomplete=()=>res(true);t.onerror=t.onabort=()=>res(false)}catch(e){res(false)}
});
OS.DB=DB;

const FS=OS.FS={nodes:{},ready:false,bc:new Map(),urls:new Map()};
const nodes=()=>FS.nodes;
const BAD=/[\\/:*?"<>|]/;
const EXT={
 text:'txt md json csv log js css html htm xml ini cfg yml yaml ts py c cpp h java sh bat tsv rtf'.split(' '),
 image:'png jpg jpeg gif webp bmp svg ico avif'.split(' '),
 video:'mp4 webm mov mkv ogv m4v'.split(' '),
 doc:['qdoc'],
 slide:['qslide'],
 audio:'mp3 wav ogg m4a flac aac oga opus'.split(' ')
};
FS.DN={desktop:'桌面',documents:'文件',pictures:'圖片',downloads:'下載',music:'音樂',videos:'影片',bin:'資源回收筒',users:'使用者',root:'本機 (C:)'};
const ALIAS={'資源回收筒':'資源回收筒'};
/* 使用者資料夾（可以改名、搬移、刪除；被刪掉時系統會自動重建） */
FS.LIB=['desktop','documents','pictures','downloads','music','videos'];
FS.ORIG={desktop:'Desktop',documents:'Documents',pictures:'Pictures',downloads:'Downloads',music:'Music',videos:'Videos'};
FS.ext=name=>{const i=String(name).lastIndexOf('.');return i>0?name.slice(i+1).toLowerCase():''};
FS.kindOf=(name,mime)=>{
 const e=FS.ext(name);
 if(e==='lnk')return 'app';
 for(const k in EXT)if(EXT[k].includes(e))return k;
 mime=mime||'';
 if(mime.startsWith('image/'))return 'image';
 if(mime.startsWith('video/'))return 'video';
 if(mime.startsWith('audio/'))return 'audio';
 if(mime.startsWith('text/'))return 'text';
 return 'other';
};
FS.KIND={dir:'檔案資料夾',doc:'青魚文件',slide:'青魚簡報',text:'文字文件',image:'影像檔案',video:'影片檔案',audio:'音訊檔案',app:'捷徑',other:'檔案'};
FS.typeName=n=>{
 if(n.type==='dir'){if(n.sys==='root')return '本機磁碟';return (n.v||(n.sys&&FS.LIB.includes(n.sys)))?'系統資料夾':'檔案資料夾'}
 if(n.bk)return '備份項目（按「還原」復原）';
 if(n.v==='pf')return (n.user?'我寫的程式':n.store?'應用程式（Qene 商店）':'應用程式（系統內建）')+(n.hid?'・已隱藏':'');
 if(n.v==='s32')return '受保護的系統檔案';
 if(n.v)return '設定檔 (JSON)';
 const e=FS.ext(n.name).toUpperCase();
 if(n.kind==='app')return '捷徑';
 return e?(e+' 檔案'):(FS.KIND[n.kind]||'檔案');
};
FS.get=id=>nodes()[id]||null;
FS.isDir=n=>!!n&&n.type==='dir';
FS.locked=n=>!n||!!n.v||(!!n.sys&&!FS.LIB.includes(n.sys));
FS.byteLen=s=>{try{return new TextEncoder().encode(s).length}catch(e){return s.length}};
FS.shown=n=>{if(!n)return '';if(n.type==='file'&&n.kind==='app')return n.name.replace(/\.lnk$/i,'');return FS.dname(n)};
FS.dname=n=>{if(!n)return '';if(n.sys&&FS.DN[n.sys]&&!n.ren)return FS.DN[n.sys];return n.name};
const idx=()=>{
 if(FS._ix)return FS._ix;const m=new Map();
 for(const id in nodes()){const n=nodes()[id];if(!m.has(n.p))m.set(n.p,[]);m.get(n.p).push(n)}
 return FS._ix=m;
};
FS.kids=id=>(idx().get(id)||[]).filter(n=>!n.hide);
FS.allKids=id=>idx().get(id)||[];
FS.find1=(pid,name)=>{const l=name.toLowerCase();return (idx().get(pid)||[]).find(n=>n.name.toLowerCase()===l)||null};
FS.isIn=(n,anc)=>{let c=n,g=0;while(c&&g++<64){if(c.id===anc)return true;c=nodes()[c.p]}return false};
FS.inBin=n=>FS.isIn(n,'bin')&&n.id!=='bin';
FS.path=id=>{
 const a=[];let n=nodes()[id],g=0;
 while(n&&g++<64){a.unshift(n.id==='root'?'C:':n.name);n=nodes()[n.p]}
 const s=a.join('\\');return a.length===1?s+'\\':s;
};
FS.dpath=id=>{ // 顯示用路徑
 const a=[];let n=nodes()[id],g=0;
 while(n&&g++<64){a.unshift(n.id==='root'?'本機 (C:)':FS.dname(n));n=nodes()[n.p]}return a.join(' › ');
};
FS.chain=id=>{const a=[];let n=nodes()[id],g=0;while(n&&g++<64){a.unshift(n);n=nodes()[n.p]}return a};
FS.sizeOf=id=>{
 const n=nodes()[id];if(!n)return 0;if(n.type!=='dir')return n.size||0;
 let t=0;(idx().get(id)||[]).forEach(k=>{t+=FS.sizeOf(k.id)});return t;
};
FS.countIn=id=>{let f=0,d=0;(idx().get(id)||[]).forEach(k=>{if(k.type==='dir'){d++;const c=FS.countIn(k.id);f+=c.f;d+=c.d}else f++});return {f,d}};
/* 名稱檢查 */
FS.checkName=(name,pid,ignore)=>{
 if(typeof name!=='string')return '名稱無效。';
 const t=name.trim();
 if(!t)return '檔案名稱不能是空白。';
 if(t.length>120)return '檔案名稱太長。';
 if(BAD.test(t))return '檔案名稱不可包含下列任何字元：\\ / : * ? " < > |';
 if(/^\.+$/.test(t)||/\.$/.test(t))return '檔案名稱不可以句點結尾。';
 const ex=FS.find1(pid,t);
 if(ex&&ex.id!==ignore)return '此位置已經有相同名稱的檔案或資料夾。';
 return '';
};
FS.unique=(pid,name,style)=>{
 name=name.trim();if(!FS.find1(pid,name))return name;
 const i=name.lastIndexOf('.'),hasExt=i>0&&i<name.length-1,base=hasExt?name.slice(0,i):name,ext=hasExt?name.slice(i):'';
 if(style==='copy'){const c=base+' - 複本'+ext;if(!FS.find1(pid,c))return c;for(let k=2;k<9999;k++){const c2=base+' - 複本 ('+k+')'+ext;if(!FS.find1(pid,c2))return c2}}
 for(let k=2;k<9999;k++){const c=base+' ('+k+')'+ext;if(!FS.find1(pid,c))return c}
 return name+uid();
};
let saveT=0;
FS.changed=()=>{FS._ix=null;clearTimeout(saveT);saveT=setTimeout(FS.saveNow,250);OS.emit('fs');FS.schedCheck()};
FS.saveNow=async()=>{
 clearTimeout(saveT);if(OS.R.wiping)return;
 const out={};for(const id in FS.nodes){const n=FS.nodes[id];if(!n.v)out[id]=n} // 虛擬資料夾（Program Files / App 資料 / 系統）不存檔
 const ok=await DB.put('kv','fs',{v:1,nodes:out});
 if(!ok)OS.emit('quota');
};
addEventListener('pagehide',()=>{if(saveT)FS.saveNow()});
/* 建立 */
FS.create=o=>{
 const pid=o.parent,par=nodes()[pid];
 if(!par||par.type!=='dir')throw new Error('找不到目的資料夾。');
 if(par.v)throw new Error('這個資料夾由系統管理，無法新增檔案或資料夾。');
 let name=(o.name||'').trim();
 if(o.unique)name=FS.unique(pid,name||'新增項目');
 const err=FS.checkName(name,pid);if(err)throw new Error(err);
 const n={id:o.id||uid(),name,type:o.type||'file',p:pid,c:o.ts||Date.now(),m:o.ts||Date.now()};
 if(nodes()[n.id])n.id=uid();
 if(n.type==='file'){
  n.kind=o.kind||FS.kindOf(name,o.mime);
  if(o.app)n.app=o.app;
  if(o.blob){n.size=o.blob.size;n.mime=o.blob.type||o.mime||'';FS.bc.set(n.id,o.blob);DB.put('blobs',n.id,o.blob).then(ok=>{if(!ok)OS.emit('quota')})}
  else{n.text=o.text||'';n.size=FS.byteLen(n.text)}
 }
 if(o.sys)n.sys=o.sys;if(o.hide)n.hide=true;
 nodes()[n.id]=n;FS.changed();return n;
};
FS.mkdir=(pid,name,unique)=>FS.create({parent:pid,name,type:'dir',unique});
FS.ensureDir=(pid,name)=>FS.find1(pid,name)||FS.mkdir(pid,name);
FS.writeText=(id,text)=>{const n=nodes()[id];if(!n||n.type!=='file')return false;
 if(n.v)return FS.V?FS.V.write(n,text):'這個檔案由系統管理，無法修改。'; // 回傳 true 或錯誤訊息
 n.text=text;n.size=FS.byteLen(text);n.m=Date.now();delete n.mime;FS.bc.delete(id);FS.urlFree(id);DB.del('blobs',id);FS.changed();return true};
FS.setBlob=(id,blob)=>{const n=nodes()[id];if(!n||n.type!=='file'||n.v)return false;delete n.text;n.size=blob.size;n.mime=blob.type||'';n.m=Date.now();FS.bc.set(id,blob);FS.urlFree(id);DB.put('blobs',id,blob);FS.changed();return true};
FS.readText=async id=>{
 const n=nodes()[id];if(!n)return null;
 if(typeof n.text==='string')return n.text;
 const b=await FS.getBlob(id);if(!b)return '';
 try{return await b.text()}catch(e){return ''}
};
FS.getBlob=async id=>{
 const n=nodes()[id];if(!n||n.type!=='file')return null;
 if(FS.bc.has(id))return FS.bc.get(id);
 if(typeof n.text==='string')return new Blob([n.text],{type:'text/plain'});
 const b=await DB.get('blobs',id);if(b)FS.bc.set(id,b);return b;
};
FS.url=async id=>{
 if(FS.urls.has(id))return FS.urls.get(id);
 const b=await FS.getBlob(id);if(!b)return '';
 if(FS.urls.has(id))return FS.urls.get(id);
 const u=URL.createObjectURL(b);FS.urls.set(id,u);return u;
};
FS.urlFree=id=>{const u=FS.urls.get(id);if(u){try{URL.revokeObjectURL(u)}catch(e){}FS.urls.delete(id)}};
/* 重新命名 */
FS.rename=(id,name)=>{
 const n=nodes()[id];if(!n)return '找不到項目。';if(FS.locked(n))return '這是由系統管理的項目，無法重新命名。';
 name=String(name).trim();
 if(name===n.name)return '';
 const err=FS.checkName(name,n.p,id);if(err)return err;
 n.name=name;if(n.sys)n.ren=1;n.m=Date.now();FS.changed();return '';
};
/* 移動 / 複製 */
FS.canMove=(n,dest)=>{
 const d=nodes()[dest];
 if(!n||!d||d.type!=='dir')return false;
 if(FS.locked(n)||d.v)return false;
 if(n.type==='dir'&&FS.isIn(d,n.id))return false;
 if(dest==='bin')return false;
 return true;
};
FS.move=(ids,dest)=>{
 const out=[];
 FS.batchStart();
 ids.forEach(id=>{
  const n=nodes()[id];if(!n||!FS.canMove(n,dest))return;
  if(n.p===dest)return;
  const wasBin=FS.inBin(n)&&n.del;
  n.name=FS.unique(dest,n.name);n.p=dest;n.m=Date.now();if(wasBin)delete n.del;
  FS._ix=null;out.push(n);
 });
 FS.batchEnd(out.length>0);return out;
};
FS.copy=(ids,dest)=>{
 const out=[];const d=nodes()[dest];if(!d||d.type!=='dir'||dest==='bin'||d.v)return out;
 FS.batchStart();
 const dup=(n,pid,top)=>{
  const nn=Object.assign({},n);delete nn.sys;delete nn.ren;delete nn.del;delete nn.hide;delete nn.v;delete nn.vd;delete nn.hid;delete nn.store;
  nn.id=uid();nn.p=pid;nn.c=nn.m=Date.now();
  nn.name=top?FS.unique(pid,n.name,'copy'):n.name;
  if(n.type==='file'){
   if(typeof n.text!=='string'){
    const b=FS.bc.get(n.id);
    if(b){FS.bc.set(nn.id,b);DB.put('blobs',nn.id,b)}
    else DB.get('blobs',n.id).then(bb=>{if(bb){FS.bc.set(nn.id,bb);DB.put('blobs',nn.id,bb)}});
   }
  }
  nodes()[nn.id]=nn;FS._ix=null;
  if(n.type==='dir')FS.allKids(n.id).slice().forEach(k=>dup(k,nn.id,false));
  return nn;
 };
 ids.forEach(id=>{
  const n=nodes()[id];if(!n||n.sys||(n.v&&n.type==='dir'))return;
  if(n.type==='dir'&&FS.isIn(d,n.id))return; // 不能複製到自己裡面
  out.push(dup(n,dest,true));
 });
 FS.batchEnd(out.length>0);return out;
};
let bdepth=0,bdirty=false;
FS.batchStart=()=>{bdepth++};
FS.batchEnd=ch=>{if(ch)bdirty=true;if(--bdepth<=0){bdepth=0;if(bdirty){bdirty=false;FS.changed()}}};
/* 資源回收筒 */
FS.trash=ids=>{
 const out=[];FS.batchStart();
 ids.forEach(id=>{
  const n=nodes()[id];if(!n||FS.locked(n)||FS.inBin(n))return;
  const o=n.p,on=n.name,sys=n.sys&&FS.LIB.includes(n.sys)?n.sys:null,ren=!!n.ren;
  if(sys)FS.detachSys(n); // 系統資料夾進資源回收筒時換一個新 id，原本的位置交給系統重建
  n.name=FS.unique('bin',n.name);n.p='bin';n.del={o,n:on,t:Date.now()};
  if(sys){n.del.sys=sys;n.del.ren=ren}
  FS._ix=null;out.push(n);
 });
 FS.batchEnd(out.length>0);return out;
};
/* 把節點換成新 id（孩子跟著改） */
const rekey=n=>{
 const old=n.id,nid=uid();
 for(const id in nodes()){if(nodes()[id].p===old)nodes()[id].p=nid}
 delete nodes()[old];n.id=nid;nodes()[nid]=n;FS._ix=null;return n;
};
FS.detachSys=n=>{
 const key=n.sys;rekey(n);
 if(key&&!n.ren)n.name=FS.DN[key]||n.name;
 delete n.sys;delete n.ren;return n;
};
/* 從資源回收筒還原系統資料夾：位置已被重建 → 內容併回去；沒有重建 → 拿回原本的 id */
function restoreSys(n){
 FS.normalizeSlots();
 const key=n.del.sys,ren=n.del.ren,nm=n.del.n,slot=nodes()[key];
 let dest=nodes()[n.del.o];if(!dest||dest.type!=='dir'||FS.inBin(dest)||dest.id==='bin')dest=nodes().home||nodes().root;
 if(slot&&slot.type==='dir'&&!FS.inBin(slot)){
  FS.allKids(n.id).slice().forEach(k=>{k.name=FS.unique(slot.id,k.name);k.p=slot.id});
  delete nodes()[n.id];FS._ix=null;return slot;
 }
 for(const id in nodes()){if(nodes()[id].p===n.id)nodes()[id].p=key}
 delete nodes()[n.id];n.id=key;nodes()[key]=n;
 n.sys=key;if(ren)n.ren=1;else delete n.ren;
 const base=ren?nm:FS.ORIG[key];
 n.name=FS.unique(dest.id,base);n.p=dest.id;delete n.del;n.m=Date.now();
 OS.S.sysSkip=(OS.S.sysSkip||[]).filter(x=>x!==key);
 FS._ix=null;return n;
}
FS.restore=ids=>{
 const out=[];FS.batchStart();
 ids.forEach(id=>{
  const n=nodes()[id];if(!n||n.p!=='bin')return;
  if(n.bk){if(FS.V&&FS.V.restoreBk(n)){delete nodes()[n.id];FS._ix=null}return}
  if(n.del&&n.del.sys&&FS.LIB.includes(n.del.sys)){const r=restoreSys(n);if(r)out.push(r);return}
  let dest=n.del&&nodes()[n.del.o];
  if(!dest||dest.type!=='dir'||FS.inBin(dest)||dest.id==='bin')dest=nodes().home||nodes().root;
  const nm=n.del&&n.del.n||n.name;
  n.name=FS.unique(dest.id,nm);n.p=dest.id;delete n.del;n.m=Date.now();
  FS._ix=null;out.push(n);
 });
 FS.batchEnd(out.length>0);return out;
};
FS.purge=ids=>{
 let c=0;FS.batchStart();
 const rm=id=>{
  const n=nodes()[id];if(!n)return;
  FS.allKids(id).slice().forEach(k=>rm(k.id));
  if(n.type==='file'){FS.bc.delete(id);FS.urlFree(id);DB.del('blobs',id)}
  delete nodes()[id];FS._ix=null;c++;
 };
 ids.forEach(id=>{const n=nodes()[id];if(!n||FS.locked(n))return;rm(id)});
 FS.batchEnd(c>0);return c;
};
FS.emptyBin=()=>{const ids=FS.allKids('bin').map(n=>n.id);return FS.purge(ids)};
/* 搜尋與路徑解析 */
FS.search=(q,rootId,limit)=>{
 q=(q||'').trim().toLowerCase();const out=[];if(!q)return out;limit=limit||200;
 const walk=id=>{
  for(const k of FS.kids(id)){
   if(out.length>=limit)return;
   if(k.name.toLowerCase().includes(q)||(FS.dname(k)||'').toLowerCase().includes(q))out.push(k);
   if(k.type==='dir'&&k.id!=='bin')walk(k.id);
  }
 };
 walk(rootId||'root');return out;
};
FS.parse=(str,cwd)=>{
 let s=String(str==null?'':str).trim();
 if(s.length>1&&/^(["']).*\1$/.test(s))s=s.slice(1,-1);
 s=s.replace(/\//g,'\\');
 let cur=nodes()[cwd||'home']||nodes().root;
 if(!s)return cur;
 if(/^[a-zA-Z]:/.test(s)){if(s[0].toLowerCase()!=='c')return null;cur=nodes().root;s=s.slice(2)}
 else if(s[0]==='\\'){cur=nodes().root}
 else if(s[0]==='~'){cur=nodes().home;s=s.slice(1)}
 const parts=s.split('\\').filter(Boolean);
 for(const p of parts){
  if(p==='.')continue;
  if(p==='..'){cur=nodes()[cur.p]||cur;continue}
  if(cur.type!=='dir')return null;
  let nx=FS.find1(cur.id,p);
  if(!nx){
   const l=p.toLowerCase();
   nx=FS.allKids(cur.id).find(k=>FS.dname(k).toLowerCase()===l)||null;
  }
  if(!nx&&cur.id==='root'&&(p.toLowerCase()==='$recycle.bin'||p===ALIAS['資源回收筒']||p==='資源回收筒'))nx=nodes().bin;
  if(!nx)return null;cur=nx;
 }
 return cur;
};
FS.stats=()=>{
 const o={total:0,text:0,image:0,video:0,audio:0,other:0,files:0};
 for(const id in nodes()){const n=nodes()[id];if(n.type!=='file'||n.v)continue;o.files++;const s=n.size||0;o.total+=s;
  if(n.kind==='text')o.text+=s;else if(n.kind==='image')o.image+=s;else if(n.kind==='video')o.video+=s;else if(n.kind==='audio')o.audio+=s;else o.other+=s}
 return o;
};
/* 匯入真實電腦的檔案 */
const cleanName=raw=>{
 let s=String(raw||'檔案').replace(new RegExp(BAD.source,'g'),'_').replace(/[.\s]+$/,'').trim()||'檔案';
 if(s.length>120){const i=s.lastIndexOf('.'),ext=i>0&&s.length-i<=10?s.slice(i):'';s=s.slice(0,120-ext.length)+ext}
 return s;
};
FS.importFiles=async(files,pid)=>{
 let ok=0,fail=0;const out=[];
 for(const f of files){
  try{
   const kind=FS.kindOf(f.name,f.type);
   const name=FS.unique(pid,cleanName(f.name));
   if(kind==='text'&&f.size<2e6){out.push(FS.create({parent:pid,name,text:await f.text(),kind:'text'}))}
   else out.push(FS.create({parent:pid,name,blob:f.slice(0,f.size,f.type||'application/octet-stream'),kind,mime:f.type}));
   ok++;
  }catch(e){fail++}
 }
 return {ok,fail,nodes:out};
};
/* 下載到真實電腦 */
FS.download=async id=>{
 const n=nodes()[id];if(!n||n.type!=='file')return false;
 const b=await FS.getBlob(id);if(!b)return false;
 const a=document.createElement('a');const u=URL.createObjectURL(b);a.href=u;a.download=n.name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(u),4000);return true;
};
/* ---- 初始化 ---- */
FS.seedTree=libToo=>{
 const N=FS.nodes;
 const mk=(id,name,p,sys,extra)=>{if(N[id])return;N[id]=Object.assign({id,name,type:'dir',p,c:Date.now(),m:Date.now(),sys},extra||{})};
 if(!N.root)N.root={id:'root',name:'C:',type:'dir',p:null,c:Date.now(),m:Date.now(),sys:'root'};
 mk('users','Users','root','users');mk('home','Fish','users','home');
 mk('bin','$Recycle.Bin','root','bin',{hide:true});
 if(libToo!==false)FS.LIB.forEach(id=>mk(id,FS.ORIG[id],'home',id));
 FS._ix=null;
};
/* ---- 系統資料夾保護：被刪掉或改壞時，自動重建缺少的資料夾，避免程式找不到而當機 ---- */
FS.slotOk=id=>{const n=nodes()[id];return !!n&&n.type==='dir'&&!FS.inBin(n)&&n.sys===id};
FS.missingLib=()=>FS.LIB.filter(id=>!FS.slotOk(id));
/* 修正壞掉的位置：被檔案佔走、跟著上層進了資源回收筒、遺失標記 */
FS.normalizeSlots=()=>{
 FS.LIB.forEach(id=>{
  const n=nodes()[id];if(!n)return;
  if(n.type!=='dir'){rekey(n);delete n.sys;delete n.ren}
  else if(FS.inBin(n))FS.detachSys(n);
  else if(n.sys!==id)n.sys=id;
 });
};
/* 回傳這次重建的資料夾 id；opt.force=連使用者選擇「不重建」的也一起重建 */
FS.checkSystem=opt=>{
 opt=opt||{};const S=OS.S;
 FS.normalizeSlots();
 if(opt.force)S.sysSkip=[];
 S.sysSkip=(S.sysSkip||[]).filter(id=>FS.LIB.includes(id)&&!FS.slotOk(id));
 const miss=FS.missingLib().filter(id=>!S.sysSkip.includes(id));
 if(!miss.length)return [];
 const home=nodes().home?'home':'root',now=Date.now();
 miss.forEach(id=>{nodes()[id]={id,name:FS.ORIG[id],type:'dir',p:home,c:now,m:now,sys:id}});
 FS._ix=null;return miss;
};
let chkT=0;
FS.schedCheck=()=>{
 if(!FS.ready||chkT)return;
 chkT=setTimeout(()=>{
  chkT=0;
  const r=FS.checkSystem();
  if(r.length){FS.changed();if(OS.sysRebuilt)OS.sysRebuilt(r)}
 },0);
};
FS.WELCOME_PREV=`歡迎使用青魚電腦！

這是一台用網頁做成的模擬電腦（QeneOS），不是真正的 Windows、macOS 或 Linux。
你的檔案、設定都只存在這個瀏覽器裡，不會上傳到任何地方。
清除瀏覽器網站資料，或換一個瀏覽器，就看不到原本的檔案；重要檔案請先下載備份。

【小提示】
• 雙擊桌面圖示或按「開始」按鈕可以開啟程式。
• 在桌面或資料夾按滑鼠右鍵，可以新增資料夾與文字文件。
• 把真實電腦上的檔案拖進「檔案總管」或桌面，就能匯入；右鍵選「下載到實際電腦」可以匯出。
• Ctrl+Shift+Esc 開啟工作管理員，Ctrl+Alt+L 鎖定電腦，Alt+Tab 切換視窗。
• 刪除的檔案會先進資源回收筒，可以還原。

════════════════════════
青魚電腦使用指南
════════════════════════

【一、開始之前】
• 建議使用 Chrome 或 Edge。部署到 https 之後，可以安裝成 PWA 並離線使用。
• 第一次開機會出現安裝畫面與首次設定，照著畫面設定名稱與基本選項即可。
• 在手機或小螢幕上使用時，到「設定 → 顯示」勾選「手機模式」，視窗會自動全螢幕、工作列也會精簡。

【二、認識畫面】
• 桌面：整個背景就是桌面，可以放資料夾、檔案與程式捷徑。
• 開始按鈕（魚的標誌）：在工作列，點它或按 Ctrl+Esc 開啟開始功能表，打字就能搜尋程式。
• 工作列：顯示已釘選與正在執行的程式，點一下開啟或切換；中鍵關閉視窗，右鍵釘選或取消釘選。
• 右下角：網路、音量、電池與時間，點開有快速設定、通知與行事曆。

【三、桌面與視窗】
• 桌面空白處按右鍵：新增資料夾或文字文件、調整檢視與排序、重新整理、進入顯示設定與個人化。
• 點選圖示後 Enter 開啟，Alt+Enter 看內容；Ctrl+A 全選；Ctrl+C / X / V 複製、剪下、貼上；按住 Ctrl 拖曳是複製。
• 視窗：拖曳標題列移動、拖曳邊緣縮放；拖到畫面左右邊緣可以靠左或靠右貼齊；標題列按右鍵或 Alt+空白鍵開啟視窗選單。
• 虛擬桌面：Ctrl+Alt+←／→ 在桌面之間切換。

【四、快捷鍵總表】
• Ctrl+Esc：開啟或關閉開始功能表
• Ctrl+Shift+Esc：開啟工作管理員
• Ctrl+Alt+L：鎖定電腦
• Ctrl+Alt+←／→：切換虛擬桌面
• Alt+Tab：切換視窗
• Alt+F4：關閉目前視窗
• Alt+空白鍵：開啟視窗選單
• Ctrl+F（設定內）：搜尋設定

【五、內建程式】
• 檔案總管：管理檔案與資料夾，含資源回收筒。Alt+←／→／↑ 返回、往前、上一層；F5 重新整理；Ctrl+L 編輯位址；Backspace 返回。
• 記事本：純文字編輯器，支援尋找與取代、自動換行、字級調整；Ctrl+滾輪可縮放文字。
• 青魚文書：文書處理器，原生格式 .qdoc，可匯出成網頁、純文字，或列印成 PDF；支援表格、尋找與取代、頁面大小、行距與專注模式。
• 青魚簡報：簡報編輯器，原生格式 .qslide，有版面配置、主題、文字與圖形、圖片、講者備註與全螢幕播放，可匯出網頁簡報或列印成 PDF。
• 計算機：標準與科學模式，可切換角度制，有歷程記錄，可直接用鍵盤輸入。
• 行事曆：月曆檢視，可新增、編輯、刪除事件並設定提醒時間。
• 小畫家：鉛筆、筆刷、橡皮擦、直線、矩形、橢圓、油漆桶、滴管與文字，可存成圖片檔。
• 終端機：輸入 help 看完整說明。常用：dir、cd、type、mkdir、touch、copy、move、ren、del、echo 文字 > 檔案、start、calc 3*(4+5)。Tab 自動完成，Ctrl+C 中斷。
• 工作管理員：查看執行中的視窗、結束工作、檢視效能、管理啟動應用程式。
• 相片：瀏覽圖片，滾輪縮放，也能瀏覽相機拍下的照片。
• 媒體播放器：播放音樂與影片，支援播放清單、隨機、重複、速度與全螢幕。
• 相機：使用網路攝影機拍照與錄影，第一次使用時瀏覽器會詢問權限。
• 青魚瀏覽器：分頁、書籤與首頁。Ctrl+T 新分頁、Ctrl+R 重新載入、Ctrl+L 到網址列、Ctrl+D 加入書籤。
• 青魚遊戲：內建九款小遊戲，離線也能玩。
• Qene 商店：安裝或解除安裝額外程式，包含時鐘、魚缸、手機連結、便利貼、錄音機。

【六、設定】
從開始功能表開啟。系統（顯示、音效、通知、電源與睡眠、儲存空間、關於）、藍牙與裝置、網路、個人化（背景、色彩、工作列、開始、桌面圖示）、應用程式、帳戶與時間，以及軟體更新。
• 顯示：亮度、夜間光、深色模式、文字大小、手機模式、全螢幕。
• 電源與睡眠：自動鎖定時間、節電模式、鎖定、睡眠、重新啟動、關機。

【七、常見問題】
• 檔案不見了？資料存在瀏覽器裡，請確認使用同一個瀏覽器與網址，且沒有清除網站資料。
• 忘記登入密碼？在登入畫面點「我忘記密碼了」，輸入重設碼 00000，就會移除登入密碼。
• 相機或錄音機不能用？請在瀏覽器網址列旁的權限設定，允許這個網站使用相機與麥克風。
• 想把檔案帶走？在檔案總管選取檔案後下載；青魚文書也能匯出成網頁或純文字。
• 想讓電腦回到剛安裝的樣子？設定 → 電源與睡眠 → 恢復出廠設置（會刪除所有資料，無法復原）。

祝你使用愉快！ 🐟
`;
FS.WELCOME=`歡迎使用青魚電腦！

這是一台用網頁做成的模擬電腦（QeneOS），不是真正的 Windows、macOS 或 Linux。
你的檔案、設定都只存在這個瀏覽器裡，不會上傳到任何地方。
清除瀏覽器網站資料，或換一個瀏覽器，就看不到原本的檔案；重要檔案請先下載備份。

【小提示】
• 雙擊桌面圖示或按「開始」按鈕可以開啟程式。
• 在桌面或資料夾按滑鼠右鍵，可以新增資料夾與文字文件。
• 把真實電腦上的檔案拖進「檔案總管」或桌面，就能匯入；右鍵選「下載到實際電腦」可以匯出。
• Ctrl+Shift+Esc 開啟工作管理員，Ctrl+Alt+L 鎖定電腦，Alt+Tab 切換視窗。
• 刪除的檔案會先進資源回收筒，可以還原。

════════════════════════
青魚電腦使用指南
════════════════════════

【一、開始之前】
• 建議使用 Chrome 或 Edge。部署到 https 之後，可以安裝成 PWA 並離線使用。
• 第一次開機會出現安裝畫面與首次設定，照著畫面設定名稱與基本選項即可。
• 在手機或小螢幕上使用時，到「設定 → 顯示」勾選「手機模式」，視窗會自動全螢幕、工作列也會精簡。

【二、認識畫面】
• 桌面：整個背景就是桌面，可以放資料夾、檔案與程式捷徑。
• 開始按鈕（魚的標誌）：在工作列，點它或按 Ctrl+Esc 開啟開始功能表，打字就能搜尋程式。
• 工作列：顯示已釘選與正在執行的程式，點一下開啟或切換；中鍵關閉視窗，右鍵釘選或取消釘選。
• 右下角：網路、音量、電池與時間，點開有快速設定、通知與行事曆。

【三、桌面與視窗】
• 桌面空白處按右鍵：新增資料夾或文字文件、調整檢視與排序、重新整理、進入顯示設定與個人化。
• 點選圖示後 Enter 開啟，Alt+Enter 看內容；Ctrl+A 全選；Ctrl+C / X / V 複製、剪下、貼上；按住 Ctrl 拖曳是複製。
• 視窗：拖曳標題列移動、拖曳邊緣縮放；拖到畫面左右邊緣可以靠左或靠右貼齊；標題列按右鍵或 Alt+空白鍵開啟視窗選單。
• 虛擬桌面：Ctrl+Alt+←／→ 在桌面之間切換。

【四、快捷鍵總表】
• Ctrl+Esc：開啟或關閉開始功能表
• Ctrl+Shift+Esc：開啟工作管理員
• Ctrl+Alt+L：鎖定電腦
• Ctrl+Alt+←／→：切換虛擬桌面
• Alt+Tab：切換視窗
• Alt+F4：關閉目前視窗
• Alt+空白鍵：開啟視窗選單
• Ctrl+F（設定內）：搜尋設定

【五、內建程式】
• 檔案總管：管理檔案與資料夾，含資源回收筒。Alt+←／→／↑ 返回、往前、上一層；F5 重新整理；Ctrl+L 編輯位址；Backspace 返回。
• 記事本：純文字編輯器，支援尋找與取代、自動換行、字級調整；Ctrl+滾輪可縮放文字。
• 青魚文書：文書處理器，原生格式 .qdoc，可匯出成網頁、純文字，或列印成 PDF；支援表格、尋找與取代、頁面大小、行距與專注模式。
• 青魚簡報：簡報編輯器，原生格式 .qslide，有版面配置、主題、文字與圖形、圖片、講者備註與全螢幕播放，可匯出網頁簡報或列印成 PDF。
• 計算機：標準與科學模式，可切換角度制，有歷程記錄，可直接用鍵盤輸入。
• 行事曆：月曆檢視，可新增、編輯、刪除事件並設定提醒時間。
• 小畫家：鉛筆、筆刷、橡皮擦、直線、矩形、橢圓、油漆桶、滴管與文字，可存成圖片檔。
• 終端機：輸入 help 看完整說明。常用：dir、cd、type、mkdir、touch、copy、move、ren、del、echo 文字 > 檔案、start、calc 3*(4+5)。Tab 自動完成，Ctrl+C 中斷。
• 工作管理員：查看執行中的視窗、結束工作、檢視效能、管理啟動應用程式。
• 相片：瀏覽圖片，滾輪縮放，也能瀏覽相機拍下的照片。
• 媒體播放器：播放音樂與影片，支援播放清單、隨機、重複、速度與全螢幕。
• 相機：使用網路攝影機拍照與錄影，第一次使用時瀏覽器會詢問權限。
• 青魚瀏覽器：分頁、書籤與首頁。Ctrl+T 新分頁、Ctrl+R 重新載入、Ctrl+L 到網址列、Ctrl+D 加入書籤。
• 青魚遊戲：內建九款小遊戲，離線也能玩。
• Qene 商店：安裝或解除安裝額外程式，包含時鐘、魚缸、手機連結、便利貼、錄音機。

【六、設定】
從開始功能表開啟。系統（顯示、音效、通知、電源與睡眠、儲存空間、關於）、藍牙與裝置、網路、個人化（背景、色彩、工作列、開始、桌面圖示）、應用程式、帳戶與時間，以及軟體更新。
• 顯示：亮度、夜間光、深色模式、文字大小、手機模式、全螢幕。
• 電源與睡眠：自動鎖定時間、節電模式、鎖定、睡眠、重新啟動、關機。

【七、常見問題】
• 檔案不見了？資料存在瀏覽器裡，請確認使用同一個瀏覽器與網址，且沒有清除網站資料。
• 忘記登入密碼？在登入畫面點「我忘記密碼了」，輸入重設碼 00000，就會移除登入密碼。
• 相機或錄音機不能用？請在瀏覽器網址列旁的權限設定，允許這個網站使用相機與麥克風。
• 想把檔案帶走？在檔案總管選取檔案後下載；青魚文書也能匯出成網頁或純文字。
• 想讓電腦回到剛安裝的樣子？設定 → 電源與睡眠 → 恢復出廠設置（會刪除所有資料，無法復原）。

祝你使用愉快！ 🐟

════════════════════════
刪除與還原（系統資料夾說明）
• 桌面、下載、文件、圖片、音樂、影片可以改名、搬移、刪除。刪除時不會再跳出確認視窗：資料夾和裡面的檔案會先進資源回收筒，系統會自動重新建立一個空的資料夾，避免程式找不到位置而出錯，並通知你；通知裡可以選「不要重建」。想把資料夾找回來，到資源回收筒按「還原」，內容會併回去。被選擇不重建的資料夾，之後可在「設定 → 儲存空間」重建。
• C:\Program Files 列出所有程式：可以開啟、隱藏、解除安裝，也可以刪除。
• C:\App 資料 是各程式的資料（便利貼、行事曆…），C:\系統 是系統設定檔（桌布、主題…）。用記事本編輯 JSON，按儲存就立即生效；格式有誤時不會套用。
• 在這三個資料夾裡刪除東西，設定或資料會變回預設值，程式會從系統移除；全部先備份到資源回收筒。按「還原」會顯示進度與執行時間，全部跑完就復原了。
• 檔案總管與設定要留著才能還原，所以不能刪；本機磁碟、使用者、家目錄也不能刪。
`;
FS.WELCOME_OLD=`歡迎使用青魚電腦！

這是一台用網頁做成的模擬電腦（QeneOS），不是真正的 Windows、macOS 或 Linux。
你的檔案、設定都只存在這個瀏覽器裡，不會上傳到任何地方。

【小提示】
• 雙擊桌面圖示或按「開始」按鈕可以開啟程式。
• 在桌面或資料夾按滑鼠右鍵，可以新增資料夾與文字文件。
• 把真實電腦上的檔案拖進「檔案總管」或桌面，就能匯入；右鍵選「下載到實際電腦」可以匯出。
• Ctrl+Shift+Esc 開啟工作管理員，Ctrl+Alt+L 鎖定電腦，Alt+Tab 切換視窗。
• 刪除的檔案會先進資源回收筒，可以還原。

祝你使用愉快！ 🐟
`;
FS.seedFiles=()=>{
 const W=FS.WELCOME;
 FS.create({parent:'documents',name:'歡迎使用青魚電腦.txt',text:W});
 FS.create({parent:'desktop',name:'青魚瀏覽器.lnk',kind:'app',app:'browser',text:''});
 FS.create({parent:'desktop',name:'青魚文書.lnk',kind:'app',app:'writer',text:''});
 FS.create({parent:'desktop',name:'青魚遊戲.lnk',kind:'app',app:'games',text:''});
 const mg=OS.S.mig;
 if(mg&&mg.note){FS.create({parent:'documents',name:'青魚筆記（來自舊版手機）.txt',text:mg.note,unique:true});OS.S.mig=null;OS.save()}
};
FS.makeImage=(w,h,wallIdx,label)=>new Promise(res=>{
 try{
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  const cols=[['#0e5a66','#06242b'],['#25b8a8','#073a47'],['#e8794f','#2f2459'],['#4f9fa6','#1b4656']][wallIdx%4];
  const gr=g.createLinearGradient(0,0,w*.3,h);gr.addColorStop(0,cols[0]);gr.addColorStop(1,cols[1]);g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(255,255,255,.10)';g.lineWidth=2;
  for(let y=0;y<=h+44;y+=22)for(let x=(y/22%2)*22;x<=w+44;x+=44){g.beginPath();g.arc(x,y,22,Math.PI,0);g.stroke()}
  const p=new Path2D('M2.5 16C7.5 7 18 6 24 12l6-5v18l-6-5C18 26 7.5 25 2.5 16z'),s=h/32*.8;
  g.save();g.translate(w/2-16*s,h/2-16*s-10);g.scale(s,s);g.fillStyle='rgba(255,255,255,.92)';g.fill(p);g.fillStyle='#06242b';g.beginPath();g.arc(9.5,14,1.6,0,7);g.fill();g.restore();
  g.fillStyle='rgba(255,255,255,.9)';g.font='600 '+Math.round(h/12)+'px sans-serif';g.textAlign='center';g.fillText(label,w/2,h-h/9);
  c.toBlob(b=>res(b),'image/png');
 }catch(e){res(null)}
});
FS.makeWav=()=>{
 const sr=16000,dur=16,n=sr*dur,pcm=new Float32Array(n);
 const pent=[261.63,293.66,329.63,392,440,523.25,587.33];
 const seq=[0,2,4,2,3,1,0,2,4,5,4,3,2,1,0,-1];
 const step=.5;
 for(let k=0;k<seq.length*2;k++){
  const idxn=seq[k%seq.length];const f=idxn<0?196:pent[idxn];
  const t0=Math.floor(k*step*sr),len=Math.floor(step*1.6*sr);
  for(let i=0;i<len&&t0+i<n;i++){
   const t=i/sr,env=Math.exp(-t*3.2)*Math.min(1,i/200);
   const v=(Math.sin(2*Math.PI*f*t)*.7+Math.sin(4*Math.PI*f*t)*.2+Math.sin(6*Math.PI*f*t)*.08)*env*.45;
   pcm[t0+i]+=v;
  }
  if(k%4===0){const bf=pent[0]/2,bl=Math.floor(2*sr);for(let i=0;i<bl&&t0+i<n;i++){const t=i/sr;pcm[t0+i]+=Math.sin(2*Math.PI*bf*t)*Math.exp(-t*1.1)*.25}}
 }
 const buf=new ArrayBuffer(44+n*2),v=new DataView(buf);
 const ws=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 ws(0,'RIFF');v.setUint32(4,36+n*2,true);ws(8,'WAVE');ws(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ws(36,'data');v.setUint32(40,n*2,true);
 for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,pcm[i]))*32767),true);
 return new Blob([buf],{type:'audio/wav'});
};
FS.seedMedia=async()=>{
 try{
  const labels=['深海','潮光','夕鱗'];
  for(let i=0;i<3;i++){const b=await FS.makeImage(1280,720,i,'青魚 · '+labels[i]);if(b)FS.create({parent:'pictures',name:'青魚 '+labels[i]+'.png',blob:b,kind:'image'})}
  FS.create({parent:'music',name:'青魚小夜曲.wav',blob:FS.makeWav(),kind:'audio'});
 }catch(e){}
};
async function legacyMedia(){
 if(OS.S.legacy)return;
 OS.S.legacy=true;OS.save();
 try{
  if(!indexedDB.databases)return;
  const dbs=await indexedDB.databases();
  if(!dbs.some(d=>d.name==='qene-media'))return;
  const db=await new Promise(r=>{const q=indexedDB.open('qene-media');q.onsuccess=()=>r(q.result);q.onerror=q.onblocked=()=>r(null)});
  if(!db)return;
  if(!db.objectStoreNames.contains('m')){db.close();return}
  const all=await new Promise(r=>{try{const t=db.transaction('m','readonly'),q=t.objectStore('m').getAll();t.oncomplete=()=>r(q.result||[]);t.onerror=t.onabort=()=>r([])}catch(e){r([])}});
  db.close();
  for(const it of all){
   if(!it||!it.blob)continue;
   try{FS.create({parent:'pictures',name:FS.unique('pictures',it.name||'相簿項目'),blob:it.blob,kind:it.type==='video'?'video':'image',ts:it.ts})}catch(e){}
  }
 }catch(e){}
}
FS.init=async()=>{
 await DB.open();
 let t=await DB.get('kv','fs');
 let fresh=false;
 if(t&&t.nodes&&typeof t.nodes==='object'&&t.nodes.root){FS.nodes=t.nodes;for(const id in FS.nodes){if(FS.nodes[id]&&FS.nodes[id].v)delete FS.nodes[id]}}
 else{FS.nodes={};fresh=true}
 FS.seedTree(fresh);
 for(const id in FS.nodes){const n=FS.nodes[id];if(n.p&&!FS.nodes[n.p]&&id!=='root'){n.p='home'}} // 修復遺失的父層
 if(!fresh){const rb=FS.checkSystem();if(rb.length)OS.R.sysBoot=rb} // 資料被改壞：缺少的系統資料夾自動重建，進桌面後再告知
 if(FS.V)FS.V.sync(true);
 if(fresh){FS.seedFiles();await FS.seedMedia()}
 await legacyMedia();
 FS._ix=null;FS.ready=true;
 if(!fresh){const wn=Object.values(FS.nodes).find(n=>n.p==='documents'&&n.name==='歡迎使用青魚電腦.txt'&&(n.text===FS.WELCOME_OLD||n.text===FS.WELCOME_PREV));if(wn){try{FS.writeText(wn.id,FS.WELCOME)}catch(e){}}}
 if(!OS.S.deskWriter){OS.S.deskWriter=true;
  if(!Object.values(FS.nodes).some(n=>n.p==='desktop'&&n.kind==='app'&&n.app==='writer')){try{FS.create({parent:'desktop',name:'青魚文書.lnk',kind:'app',app:'writer',text:'',unique:true})}catch(e){}}
  OS.save()}
 if(!OS.S.toolboxInit){OS.S.toolboxInit=true;if(!OS.S.startPinned.includes('toolbox'))OS.S.startPinned.push('toolbox');OS.save()}
 await FS.saveNow();
 if(DB.mem)OS.R.memOnly=true;
};
})();
