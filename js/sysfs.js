/* 青魚電腦 — 系統虛擬資料夾
   C:\Program Files   列出所有應用程式：開啟、解除安裝、隱藏
   C:\App 資料        各應用程式的資料（便利貼、行事曆…），用記事本編輯 JSON
   C:\系統            系統設定檔（桌布、主題…），儲存後立即生效
   這些資料夾不存進檔案系統：內容永遠由目前的設定與應用程式資料即時產生。 */
(function(){
'use strict';
const OS=window.OS,{uid}=OS.U,FS=OS.FS,S=OS.S,D=OS.D;
const V=FS.V={};
const clone=x=>x===undefined?x:JSON.parse(JSON.stringify(x));
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const CORE=['explorer','settings']; // 這兩個程式不能隱藏，否則找不到路把它們叫回來
OS.CORE_APPS=CORE;
/* 關鍵系統程式：可以在 Program Files 刪除，但缺少時電腦無法開機，會進入 WinRE 藍色修復畫面（winre.js） */
OS.CRIT_APPS=['explorer','settings','terminal','taskmgr'];
/* C:\系統32：模擬系統保護的核心檔案。這些只是展示用的假檔案（沒有內容可編輯），
   但一樣受保護：刪除後電腦會重新啟動並進入 WinRE 藍色修復畫面，和刪除關鍵系統程式一樣。
   id 本身就是檔名，同時用來記在 S.removedFiles 裡（決定開機時這台電腦是否正常）。 */
OS.CRIT_FILES=[
 {id:'qenekrnl.sys',desc:'Qene 作業系統核心，負責處理程序與記憶體管理'},
 {id:'ntqdll.dll',desc:'系統呼叫介面，幾乎所有程式啟動時都需要它'},
 {id:'qnhal.dll',desc:'硬體抽象層，銜接作業系統與硬體裝置'},
 {id:'bootmgr.qne',desc:'開機管理程式，負責找到並啟動 QeneOS'},
 {id:'qnlogon.exe',desc:'登入與鎖定畫面背後的系統處理程序'}
];
/* 每個內建程式的用途（設定 → 應用程式 會顯示） */
OS.APPINFO={
 explorer:'檔案總管：管理檔案與資料夾、桌面、資源回收筒和 Program Files。系統的主要外殼',
 settings:'設定：調整外觀、網路、聲音、電源、更新與恢復出廠設置。系統的控制中心',
 store:'Qene 商店：下載與安裝新的應用程式',
 browser:'青魚瀏覽器：上網瀏覽網頁',
 notepad:'記事本：編輯純文字，也用來修改 C:\\系統 的設定檔',
 writer:'青魚文書：文書處理器（.qdoc）',
 slides:'青魚簡報：製作與播放簡報（.qslide）',
 paint:'小畫家：畫圖與編輯圖片',
 calc:'計算機：一般與科學計算',
 calendar:'行事曆：記錄行程',
 terminal:'終端機：用文字指令操作系統',
 taskmgr:'工作管理員：檢視並結束執行中的程式、查看效能',
 photos:'相片：瀏覽圖片',
 media:'媒體播放器：播放音樂與影片',
 camera:'相機：拍照與錄影',
 games:'青魚遊戲：內建小遊戲',
 toolbox:'青魚工具箱：計算、轉換與編碼小工具',
 devapp:'程式開發室：用 HTML + JavaScript 自己寫 App',
 kiwe:'Kiwe 安全管家：模擬防毒軟體，掃描與清除病毒'
};

/* ================= 欄位驗證 ================= */
const bool=()=>({d:'true 或 false',ok:v=>typeof v==='boolean'});
const num=(a,b,int)=>({d:`${a} 到 ${b} 之間的${int?'整數':'數字'}`,ok:v=>typeof v==='number'&&isFinite(v)&&v>=a&&v<=b&&(!int||Number.isInteger(v))});
const oneOf=(...l)=>({d:'其中一個：'+l.map(x=>JSON.stringify(x)).join('、'),ok:v=>l.includes(v)});
const hex=()=>({d:'#rrggbb 色碼，例如 "#14a094"',ok:v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v)});
const text=(re,d)=>({d,ok:v=>typeof v==='string'&&re.test(v)});
const apps=()=>({d:'程式代號的清單，例如 ["explorer","browser"]',ok:v=>Array.isArray(v)&&v.length<=80&&v.every(x=>typeof x==='string'&&!!OS.apps[x])});
const tz=()=>({d:'時區名稱（例如 "Asia/Taipei"），空字串代表跟隨系統',ok:v=>{if(typeof v!=='string')return false;if(v==='')return true;try{new Intl.DateTimeFormat('en-US',{timeZone:v});return true}catch(e){return false}}});

const realDate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');if(!m)return false;const d=new Date(+m[1],+m[2]-1,+m[3]);return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]};
const getp=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setp=(o,p,v)=>{const a=p.split('.');const l=a.pop();let c=o;a.forEach(k=>{c=c[k]});c[l]=v};

/* ================= 系統設定檔 ================= */
const WN=()=>OS.WALLS.length;
const SYS=[
 {name:'桌布.json',fields:{wall:num(0,WN()-1,true),useCustom:bool(),wallFit:oneOf('fill','fit','stretch','tile','center'),scales:bool()},
  check:v=>('useCustom' in v?v.useCustom:S.useCustom)&&!S.custom?'「useCustom」要設成 true，必須先在「設定 → 背景」選一張自訂圖片。':''},
 {name:'主題.json',fields:{dark:bool(),accent:hex(),fs:oneOf(14,16,18,20),abold:bool(),acon:bool(),anomo:bool()}},
 {name:'顯示.json',fields:{bright:num(.3,1),nightOn:bool(),night:num(0,1),phone:bool(),island:bool()}},
 {name:'工作列.json',fields:{tbAlign:oneOf('center','left'),tbSearch:bool(),tbTaskView:bool(),tbPinned:apps(),startPinned:apps(),startRecent:bool()}},
 {name:'桌面圖示.json',fields:{showDeskIcons:bool(),iconSize:oneOf('s','m','l'),autoArrange:bool(),align:bool(),sortBy:oneOf('name','size','type','date'),'deskSys.pc':bool(),'deskSys.bin':bool(),'deskSys.user':bool()}},
 {name:'音效.json',fields:{vol:num(0,100,true),muted:bool(),sounds:bool(),notif:bool(),banner:bool(),nsound:bool(),focus:bool()}},
 {name:'時間.json',fields:{h24:bool(),showSec:bool(),weekStart:oneOf(0,1),tz:tz()}},
 {name:'滑鼠.json',fields:{'mouse.cur':oneOf('default','classic','fish','dot'),'mouse.size':num(1,3),'mouse.color':oneOf('white','black','accent','yellow','red'),'mouse.trail':bool(),'mouse.trailLen':num(4,30,true),'mouse.ripple':bool(),'mouse.locate':bool(),'mouse.hideTyping':bool(),'mouse.shake':bool(),'mouse.dbl':num(200,900,true),'mouse.soft':oneOf('auto','on','off')}},
 {name:'電源.json',fields:{idle:oneOf(0,1,5,10,15,30),saver:bool()}},
 {name:'網路.json',fields:{wifi:bool(),airplane:bool(),net:{d:'其中一個：'+OS.NETS.map(x=>JSON.stringify(x)).join('、'),ok:v=>OS.NETS.includes(v)},bt:bool(),btDev:bool()}},
 {name:'使用者.json',fields:{name:{d:'1 到 20 個字的名稱（不能全是空白、不能換行）',ok:v=>typeof v==='string'&&/^[^\r\n]{1,20}$/.test(v)&&v.trim()!==''},pcName:text(/^[A-Za-z0-9-]{1,15}$/,'1 到 15 個英文字母、數字或連字號 (-)'),avatar:num(0,7,true)}},
 {name:'啟動項目.json',fields:{startup:apps()}},
 {name:'登入.json',fields:{passOn:bool(),hint:text(/^.{0,40}$/s,'0 到 40 個字，留空代表沒有提示')},
  check:v=>('passOn' in v?v.passOn:S.passOn)&&!S.pass?'目前沒有設定密碼，不能把「passOn」設成 true。請先在「設定 → 帳戶」建立密碼。':''},
 {name:'軟體更新.json',fields:{autoUpd:bool()}},
];
/* 把設定值整理成巢狀物件（mouse.cur → {mouse:{cur}}） */
const toJson=(fields)=>{
 const o={};
 Object.keys(fields).forEach(p=>{
  const a=p.split('.');let c=o;
  a.slice(0,-1).forEach(k=>{c=c[k]=c[k]||{}});
  c[a[a.length-1]]=clone(getp(S,p));
 });
 return JSON.stringify(o,null,2);
};
/* 檢查使用者寫的 JSON，回傳 {vals} 或 {err} */
function validateSys(def,obj){
 if(!isObj(obj))return {err:'最外層必須是 { } 物件。'};
 const vals={};
 const walk=(o,pre)=>{
  for(const k of Object.keys(o)){
   const p=pre+k,v=o[k];
   if(def.fields[p]){
    if(!def.fields[p].ok(v))return `「${p}」的值不正確，必須是 ${def.fields[p].d}。`;
    vals[p]=v;
   }else if(Object.keys(def.fields).some(f=>f.startsWith(p+'.'))){
    if(!isObj(v))return `「${p}」必須是 { } 物件。`;
    const e=walk(v,p+'.');if(e)return e;
   }else return `不認得的設定項目「${p}」。這個檔案可以設定：${Object.keys(def.fields).join('、')}`;
  }
  return '';
 };
 const e=walk(obj,'');if(e)return {err:e};
 if(def.check){const e2=def.check(vals);if(e2)return {err:e2}}
 return {vals};
}
/* 套用到系統，立即生效 */
function applySys(vals){
 const keys=new Set(Object.keys(vals).map(p=>p.split('.')[0]));
 Object.keys(vals).forEach(p=>setp(S,p,vals[p]));
 if(keys.has('wall')&&!('useCustom' in vals))S.useCustom=false; // 指定了桌布編號，就改用內建桌布
 if(keys.has('mouse')){OS.mouse.normalize();OS.mouse.apply()}
 OS.save();
 OS.applyAll();
 if(['vol','muted'].some(k=>keys.has(k))){OS.trayRender&&OS.trayRender();OS.emit('vol')}
 if(['wifi','airplane','net','bt','btDev'].some(k=>keys.has(k))){OS.trayRender&&OS.trayRender();OS.emit('net')}
 if(['tz','h24','showSec','weekStart'].some(k=>keys.has(k))){OS.clockRender();OS.lockClock&&OS.lockClock()}
 if(keys.has('idle'))OS.idleBump&&OS.idleBump();
 OS.tbRender();OS.desk.render();
 OS.emit('apps');OS.emit('wall');
}
function resetSys(def){
 const vals={};
 Object.keys(def.fields).forEach(p=>{const d=getp(D,p);if(d!==undefined)vals[p]=clone(d)});
 if('wall' in vals)vals.useCustom=false;
 applySys(vals);
}

/* ================= App 資料 ================= */
const arrOf=(max,item)=>v=>{
 if(!Array.isArray(v))return '最外層必須是 [ ] 清單。';
 if(v.length>max)return `最多只能有 ${max} 筆。`;
 for(let i=0;i<v.length;i++){const e=item(v[i],i);if(e)return `第 ${i+1} 筆：${e}`}
 return '';
};
const ids=(v)=>{const seen=new Set();for(const x of v){if(seen.has(x.id))return '「id」重複了：'+x.id;seen.add(x.id)}return ''};
const fixIds=v=>v.forEach(x=>{if(typeof x.id!=='string'||!x.id)x.id=uid()});
const AD=[
 {app:'stickies',files:[{name:'便利貼.json',key:'stickies',
  check:v=>arrOf(200,x=>!isObj(x)?'必須是 { } 物件。':typeof x.text!=='string'?'「text」必須是文字。':x.text.length>20000?'「text」太長。':!Number.isInteger(x.c??0)||(x.c??0)<0||(x.c??0)>5?'「c」（顏色）必須是 0 到 5 的整數。':'')(v)||(fixIds(v),ids(v)),
  norm:v=>v.forEach(x=>{x.c=x.c??0;if(typeof x.x!=='number')x.x=null;if(typeof x.y!=='number')x.y=null})}]},
 {app:'calendar',files:[{name:'行程.json',key:'events',
  check:v=>arrOf(3000,x=>!isObj(x)?'必須是 { } 物件。':typeof x.title!=='string'||!x.title.trim()?'「title」必須是文字，而且不能空白。':!realDate(x.date)?'「date」必須是存在的日期，格式是 "2026-12-25"。':!(x.time===''||x.time==null||/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time))?'「time」格式必須是 "09:30"，沒有時間就填 ""。':'')(v)||(fixIds(v),ids(v)),
  norm:v=>v.forEach(x=>{if(x.time==null)x.time=''})}]},
 {app:'clock',files:[
  {name:'鬧鐘.json',key:'alarms',
   check:v=>arrOf(100,x=>!isObj(x)?'必須是 { } 物件。':!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time||'')?'「time」格式必須是 "07:30"。':x.label!=null&&typeof x.label!=='string'?'「label」必須是文字。':x.days!=null&&!(Array.isArray(x.days)&&x.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6))?'「days」必須是 0（星期日）到 6 的整數清單。':x.on!=null&&typeof x.on!=='boolean'?'「on」必須是 true 或 false。':'')(v)||(fixIds(v),ids(v)),
   norm:v=>{v.forEach(x=>{x.label=x.label||'';x.days=x.days||[];if(x.on==null)x.on=true});v.sort((a,b)=>a.time.localeCompare(b.time))}},
  {name:'世界時鐘.json',key:'clocks',
   check:v=>arrOf(30,x=>tz().ok(x)&&x!==''?'':'必須是時區名稱，例如 "Asia/Tokyo"。')(v)||(new Set(v).size!==v.length?'時區不能重複。':'')}]},
 {app:'browser',files:[
  {name:'書籤.json',key:'bm',check:arrOf(500,x=>!isObj(x)?'必須是 { } 物件。':typeof x.t!=='string'||typeof x.u!=='string'||!x.u?'要有文字的 "t"（名稱）和 "u"（網址）。':'')},
  {name:'瀏覽紀錄.json',key:'hist',check:arrOf(150,x=>!isObj(x)?'必須是 { } 物件。':typeof x.u!=='string'||!x.u?'要有文字的 "u"（網址）。':x.t!=null&&typeof x.t!=='string'?'「t」必須是文字。':x.ts!=null&&typeof x.ts!=='number'?'「ts」必須是數字。':'')}]},
 {app:'phone',files:[
  {name:'訊息.json',key:'msgs',
   check:v=>{
    if(!isObj(v))return '最外層必須是 { } 物件（聯絡人代號 → 訊息清單）。';
    for(const k of Object.keys(v)){const e=arrOf(500,x=>!isObj(x)?'必須是 { } 物件。':typeof x.t!=='string'?'「t」必須是文字。':typeof x.ts!=='number'?'「ts」必須是數字。':'')(v[k]);if(e)return `「${k}」：${e}`}
    return '';
   }},
  {name:'通話紀錄.json',key:'calls',check:arrOf(50,x=>!isObj(x)?'必須是 { } 物件。':typeof x.id!=='string'?'「id」必須是文字。':typeof x.ts!=='number'?'「ts」必須是數字。':'')}]},
 {app:'aquarium',files:[{name:'魚缸.json',key:'fed',wrap:'fed',
  check:v=>!isObj(v)||!Number.isInteger(v.fed)||v.fed<0||v.fed>1e9?'必須是 { "fed": 次數 }，次數是 0 以上的整數。':''}]},
];
/* 資料變了以後，重新開啟受影響的視窗，讓畫面跟上 */
async function reopen(app){
 const W=OS.WM;if(!W)return;
 const ws=W.byApp(app);if(!ws.length)return;
 const geo=ws.map(w=>({x:w.x,y:w.y}));
 const open=S.stickyOpen.slice();
 await Promise.all(ws.map(w=>W.close(w,true)));
 if(app==='stickies'){
  S.stickyOpen=open.filter(id=>S.stickies.some(n=>n.id===id));OS.save();
  S.stickyOpen.slice().forEach((id,i)=>OS.open('stickies',{id,x:geo[i%geo.length].x,y:geo[i%geo.length].y}));
  return;
 }
 geo.forEach(g=>OS.open(app,{x:g.x,y:g.y}));
}
const readAd=f=>JSON.stringify(f.wrap?{[f.wrap]:S[f.key]}:S[f.key],null,2);
function writeAd(f,app,obj){
 const e=f.check(obj);if(e)return e;
 let val=f.wrap?obj[f.wrap]:obj;
 if(f.norm)f.norm(val);
 S[f.key]=val;
 OS.save();OS.emit('appdata',app);
 if(app!=='browser')reopen(app);
 return '';
}
function resetAd(f,app){
 S[f.key]=clone(D[f.key]);
 OS.save();OS.emit('appdata',app);
 if(app!=='browser')reopen(app);
}

/* ================= 虛擬節點 ================= */
function sync(quiet){
 const N=FS.nodes;if(!N||!N.root)return;
 for(const id in N)if(N[id].v)delete N[id];
 const now=Date.now(),born=S.instDate||now;
 const dir=(id,name,p,v)=>{N[id]={id,name,type:'dir',p,c:born,m:now,v}};
 dir('v-pf','Program Files','root','pf');
 dir('v-ad','App 資料','root','ad');
 dir('v-sys','系統','root','sys');
 dir('v-s32','系統32','root','s32');
 /* Program Files：每個應用程式一個項目（含已隱藏的） */
 OS.allInstalledApps().sort((a,b)=>OS.U.cmp(a.name,b.name)).forEach(a=>{
  N['v-pf:'+a.id]={id:'v-pf:'+a.id,name:a.name+'.lnk',type:'file',kind:'app',app:a.id,text:'',size:0,p:'v-pf',c:born,m:now,v:'pf',hid:OS.appHidden(a.id),store:!!a.store,user:!!a.user};
 });
 /* 系統32：關鍵系統檔案，刪掉的（S.removedFiles）就不會出現在這裡，和 Program Files 的關鍵程式一樣 */
 (OS.CRIT_FILES||[]).filter(f=>!(S.removedFiles||[]).includes(f.id)).forEach(f=>{
  const txt='這是系統保護的檔案：'+(f.desc||'')+'\n\n刪除這個檔案會讓電腦無法正常開機。';
  N['v-s32:'+f.id]={id:'v-s32:'+f.id,name:f.id,type:'file',kind:'crit',crit:f.id,text:txt,size:FS.byteLen(txt),p:'v-s32',c:born,m:now,v:'s32'};
 });
 /* 會即時反映目前資料的 JSON 檔 */
 const file=(id,name,p,v,def)=>{
  const n={id,name,type:'file',kind:'text',p,c:born,m:now,v,vd:def};
  Object.defineProperty(n,'text',{get:def.read,set(){},enumerable:true,configurable:true});
  Object.defineProperty(n,'size',{get:()=>FS.byteLen(def.read()),set(){},enumerable:true,configurable:true});
  N[id]=n;
 };
 AD.forEach(g=>{
  if(!OS.apps[g.app]||!OS.appInstalled(g.app))return;
  const did='v-ad:'+g.app;dir(did,OS.apps[g.app].name,'v-ad','ad');
  g.files.forEach(f=>file(did+':'+f.key,f.name,did,'ad',{
   kind:'ad',label:OS.apps[g.app].name,read:()=>readAd(f),
   write:o=>writeAd(f,g.app,o),reset:()=>resetAd(f,g.app)}));
 });
 SYS.forEach((def,i)=>file('v-sys:'+i,def.name,'v-sys','sys',{
  kind:'sys',label:def.name,read:()=>toJson(def.fields),
  write:o=>{const r=validateSys(def,o);if(r.err)return r.err;applySys(r.vals);return ''},
  reset:()=>resetSys(def)}));
 FS._ix=null;
 if(!quiet)OS.emit('fs');
}
V.sync=sync;
/* 使用者在記事本按儲存：驗證 → 套用。成功回傳 true，失敗回傳錯誤訊息（記事本會顯示，內容不會被改） */
V.write=(n,txt)=>{
 const def=n.vd;if(!def)return '這個檔案由系統管理，無法修改。';
 let obj;
 try{obj=JSON.parse(txt)}
 catch(e){return '這個檔案不是正確的 JSON 格式，所以沒有儲存。\n\n'+e.message+'\n\n提示：文字要用 "雙引號"，項目之間要加逗號，最後一項後面不能有逗號。'}
 const err=def.write(obj);
 if(err)return '設定內容有誤，所以沒有儲存。\n\n'+err;
 n.m=Date.now();
 return true;
};
V.reset=async n=>{
 const def=n&&n.vd;if(!def)return false;
 const sys=def.kind==='sys';
 const ok=await OS.confirm(sys?`要把「${n.name}」的設定還原成預設值嗎？變更會立即生效。`:`要清除「${def.label}」的資料並還原成預設值嗎？這個動作無法復原。`,{title:sys?'還原預設值':'清除資料',ok:sys?'還原':'清除',danger:!sys});
 if(!ok)return false;
 def.reset();OS.toast(sys?'已還原預設值':'已清除資料');return true;
};

/* ================= 程式的隱藏／解除安裝 ================= */
OS.hideApp=(id,hide)=>{
 const a=OS.apps[id];if(!a)return false;
 if(hide&&CORE.includes(id)){OS.toast('「'+a.name+'」是核心程式，不能隱藏');return false}
 const set=new Set(S.hiddenApps);hide?set.add(id):set.delete(id);
 S.hiddenApps=[...set];OS.save();OS.tbRender();OS.emit('apps');
 return true;
};
OS.on('apps',()=>sync());
OS.on('appdata',()=>{});

/* ================= 系統資料夾被刪除 → 自動重建後告知 ================= */
OS.sysRebuilt=async(rebuilt,opt)=>{
 opt=opt||{};
 if(!rebuilt.length)return;
 if(OS.R.state!=='desktop'){OS.R.sysBoot=(OS.R.sysBoot||[]).concat(rebuilt);return}
 const names=rebuilt.map(id=>'「'+OS.U.esc(FS.dname(FS.get(id)))+'」').join('、');
 const perm=!!OS.R.sysPerm;OS.R.sysPerm=false;
 const body=opt.boot
  ?`<p class="dmsg">系統發現資料夾 ${names} 不見了（資料可能被刪除或損毀）。為了避免程式找不到位置而出錯，已經自動重新建立空的資料夾。</p><p class="dmsg">如果你不想要這些資料夾，可以選擇「不要重建」。</p>`
  :`<p class="dmsg">你刪除了系統資料夾 ${names}。為了避免程式找不到位置而出錯，系統已經自動重新建立空的資料夾。</p><p class="dmsg">${perm?'原本的內容已永久刪除。':'原本的內容在資源回收筒裡，還原時會自動併回新的資料夾。'}如果你不想要這些資料夾，可以選擇「不要重建」。</p>`;
 const r=await OS.dialog({title:'系統資料夾已重新建立',w:460,body,icon:OS.ico('info',16),
  buttons:[{id:'keep',label:'知道了',primary:true},{id:'skip',label:'不要重建'}],cancelId:'keep'});
 if(r!=='skip')return;
 const left=[];
 rebuilt.forEach(id=>{
  if(FS.slotOk(id)&&!FS.allKids(id).length){
   S.sysSkip=[...new Set([...(S.sysSkip||[]),id])];OS.save(); // 先記下來，刪除時才不會又被重建
   FS.purge([id]);
  }else left.push(id);
 });
 OS.toast(left.length?'有內容的資料夾已保留':'已移除。之後可在「設定 → 儲存空間」重建');
};
OS.hooks.start.push(()=>{
 const ids=OS.R.sysBoot;if(!ids||!ids.length)return;
 OS.R.sysBoot=null;
 setTimeout(()=>{if(OS.R.state==='desktop')OS.sysRebuilt(ids.filter(id=>FS.slotOk(id)),{boot:true})},1800);
});
/* 手動重建（設定 → 儲存空間、檔案總管） */
OS.rebuildSystemFolders=()=>{
 const r=FS.checkSystem({force:true});
 if(r.length){FS.changed();OS.toast('已重建：'+r.map(id=>FS.dname(FS.get(id))).join('、'))}
 else OS.toast('所有系統資料夾都正常');
 return r;
};

/* ================= 刪除 → 備份到資源回收筒；還原時跑進度 ================= */
const leaves=n=>n.type==='dir'?FS.allKids(n.id).flatMap(leaves):[n];
function itemOf(n){
 if(n.v==='pf')return {k:'app',app:n.app,name:n.name.replace(/\.lnk$/,'')};
 if(n.v==='s32')return {k:'sysfile',fid:n.crit,name:n.name};
 if(n.vd)return {k:'file',fid:n.id,text:n.vd.read(),name:n.name};
 return null;
}
V.del=async ids=>{
 const ns=ids.map(i=>FS.get(i)).filter(n=>n&&n.v);if(!ns.length)return 0;
 const items=[];ns.forEach(n=>leaves(n).forEach(l=>{const it=itemOf(l);if(it)items.push(it)}));
 if(!items.length){OS.toast('這裡沒有可以刪除的內容');return 0}
 const critApps=items.filter(it=>it.k==='app'&&OS.CRIT_APPS.includes(it.app)&&!S.removed.includes(it.app)).map(it=>it.name);
 const critFiles=items.filter(it=>it.k==='sysfile'&&!(S.removedFiles||[]).includes(it.fid)).map(it=>it.name);
 const crit=[...new Set([...critApps,...critFiles])];
 if(crit.length&&!await OS.confirm('「'+crit.join('」、「')+'」是關鍵系統項目。'+(OS.R.safe?'目前在安全模式，刪除後這次不會當機，但下次正常開機時會因為缺少它而進入復原環境（藍色修復畫面）。可以在這裡從資源回收筒還原，或在復原環境修復。':'刪除後電腦會重新啟動，而且缺少它就無法正常開機，必須進入復原環境（藍色修復畫面）才能修復。')+'\n\n確定要刪除嗎？',{title:'刪除關鍵系統項目',ok:'仍要刪除',danger:true}))return 0;
 const nm=ns.length===1?ns[0].name:ns.length+' 個項目';
 const id=uid();
 FS.nodes[id]={id,name:FS.unique('bin',nm),type:'file',kind:'backup',text:'',size:JSON.stringify(items).length,p:'bin',c:Date.now(),m:Date.now(),
  del:{o:'root',n:nm,t:Date.now()},bk:{items}};
 items.forEach(it=>{
  if(it.k==='app'){if(!S.removed.includes(it.app))S.removed.push(it.app)}
  else if(it.k==='sysfile'){S.removedFiles=S.removedFiles||[];if(!S.removedFiles.includes(it.fid))S.removedFiles.push(it.fid)}
  else{const n=FS.get(it.fid);if(n&&n.vd)n.vd.reset()}
 });
 OS.save();FS.changed();OS.tbRender();OS.emit('apps');OS.sfx('trash');
 if(crit.length&&OS.critBreak)setTimeout(()=>OS.critBreak(),700);
 return items.length;
};
function runItem(it){
 if(it.k==='app'){S.removed=S.removed.filter(x=>x!==it.app);return}
 if(it.k==='sysfile'){S.removedFiles=(S.removedFiles||[]).filter(x=>x!==it.fid);return}
 const n=FS.get(it.fid);if(!n||!n.vd)return;
 try{n.vd.write(JSON.parse(it.text))}catch(e){}
}
V.restoreBk=n=>{(n.bk.items||[]).forEach(runItem);OS.save();OS.tbRender();OS.emit('apps');return true};
/* 還原：顯示進度與執行時間，一個一個跑完 */
OS.runRestore=async ids=>{
 const ns=ids.map(i=>FS.get(i)).filter(n=>n&&n.p==='bin');if(!ns.length)return;
 const steps=[];
 ns.forEach(n=>{
  if(n.bk)n.bk.items.forEach(it=>steps.push({label:it.name,fn:()=>runItem(it)}));
  steps.push({label:n.name,fn:()=>{if(n.bk){delete FS.nodes[n.id];FS._ix=null}else FS.restore([n.id])},quiet:!!n.bk});
 });
 const real=steps.filter(s=>!s.quiet).length||1;
 const o=document.createElement('div');o.className='rsp';
 o.innerHTML='<div class="rspb" role="alertdialog" aria-label="還原"><b>正在還原…</b><div class="rspbar"><i></i></div><p class="rspt"></p><p class="rspe"></p><button type="button" class="btn pri" hidden>確定</button></div>';
 (document.getElementById('os')||document.body).appendChild(o);
 const bar=o.querySelector('i'),t=o.querySelector('.rspt'),e=o.querySelector('.rspe'),t0=Date.now();
 const tk=setInterval(()=>{e.textContent='已執行 '+((Date.now()-t0)/1000).toFixed(1)+' 秒'},100);
 let d=0;
 for(const s of steps){
  t.textContent=`${Math.min(d+1,real)} / ${real}　${s.label}`;
  await new Promise(r=>setTimeout(r,s.quiet?0:380));
  try{s.fn()}catch(err){console.error(err)}
  if(!s.quiet){d++;bar.style.width=(d/real*100)+'%'}
 }
 clearInterval(tk);OS.save();FS.changed();OS.tbRender();OS.emit('apps');
 const sec=((Date.now()-t0)/1000).toFixed(1);
 o.querySelector('b').textContent='還原完成';t.textContent=`已還原 ${real} 個項目`;e.textContent='總共用時 '+sec+' 秒';
 const bt=o.querySelector('button');bt.hidden=false;bt.focus();
 await new Promise(r=>bt.addEventListener('click',r,{once:true}));o.remove();
};

if(FS.ready)sync(true);
})();
