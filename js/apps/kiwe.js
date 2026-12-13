/* 青魚電腦 — Kiwe 安全管家（模擬防毒軟體）
   病毒＝帶有「病毒特徵」的檔案（全是無害的文字標記，不會真的做壞事）。掃到就擦掉或隔離。 */
(function(){
'use strict';
const OS=window.OS,{$,$$,esc,uid}=OS.U,FS=OS.FS,S=OS.S;
const DEF={rt:true,action:'erase',sched:false,schedMin:30,dbVer:1,lastScan:0,lastRt:0,lastSched:0,log:[],quarantine:[],trust:[],erased:0,scans:0,dbUpdated:0};
S.kiwe=Object.assign({},DEF,S.kiwe||{});const K=()=>S.kiwe;
const ICON='<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>';
const TEST_SIG='KIWE-TEST-VIRUS';
const IC={home:'<path d="M4 11l8-7 8 7v9H4z"/>',scan:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',quar:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',prot:ICON,tools:'<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2-.5-.5-2z"/>',log:'<path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h4"/>',bug:'<path d="M9 8a3 3 0 0 1 6 0v1H9zM7 12H4M20 12h-3M7 17l-3 2M17 17l3 2M7 9L4 7M17 9l3-2"/><rect x="7" y="9" width="10" height="10" rx="5"/>',clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',db:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',bolt:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',trash:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',power:'<path d="M12 3v9M6.5 6.5a8 8 0 1 0 11 0"/>',heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',skull:'<path d="M12 4c-4 0-7 2.7-7 6.5 0 2.2 1 3.7 2.5 4.6V18h9v-2.9c1.5-.9 2.5-2.4 2.5-4.6C19 6.7 16 4 12 4z"/><circle cx="9.5" cy="11" r="1.2"/><circle cx="14.5" cy="11" r="1.2"/>',wrench:'<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2-.5-.5-2z"/>'};
const svg=(k,sz)=>`<svg class="kwi" width="${sz||18}" height="${sz||18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]||k}</svg>`;

/* 病毒庫：版本越新，認得的病毒越多（按「更新病毒庫」升級） */
const DB=[
 {v:1,sigs:[[TEST_SIG,'Kiwe.TestVirus','測試病毒'],['EICAR-STANDARD-ANTIVIRUS-TEST-FILE','EICAR.Test','標準防毒測試檔'],['[[MALWARE]]','Generic.Malware','通用惡意程式'],['Trojan.QeneLocker','Trojan.QeneLocker','木馬程式']]},
 {v:2,sigs:[['Worm.Fishy','Worm.Fishy','蠕蟲'],['Adware.PopUp','Adware.PopUp','廣告程式']]},
 {v:3,sigs:[['Ransom.Wobble','Ransom.Wobble','勒索軟體'],['Spy.KeyFin','Spy.KeyFin','鍵盤側錄程式']]},
 {v:4,sigs:[['Miner.CoinFish','Miner.CoinFish','挖礦程式'],['Backdoor.ReelIn','Backdoor.ReelIn','後門程式']]},
 {v:5,sigs:[['Virus.BlueFish.Mother','BlueFish.Mother','病毒母體（會重新長出副本）'],['Virus.BlueFish','Virus.BlueFish','藍屏病毒（會自動啟動）']]}];
const MAXV=DB.length;
const sigs=()=>DB.filter(d=>d.v<=K().dbVer).flatMap(d=>d.sigs);
const APP_PAT=[[/document\.cookie/,'讀取 Cookie'],[/\beval\s*\(/,'動態執行程式碼 eval'],[/new\s+Function\s*\(/,'動態建立函式'],[/(fetch|XMLHttpRequest)[^;]{0,40}https?:\/\//,'連線到外部網站'],[/window\.open\s*\(/,'彈出視窗'],[/top\.location|parent\.location/,'轉址']];
const DOUBLE=/\.(txt|doc|docx|pdf|jpg|jpeg|png|mp3|mp4)\.(exe|scr|bat|cmd|vbs)$/i;

function detect(n){
 if(K().trust.includes(n.id))return null;
 const t=typeof n.text==='string'?n.text:'';
 if(t){for(const [s,name,kind] of sigs())if(t.includes(s))return {name,kind,level:'高'}}
 if(DOUBLE.test(n.name))return {name:'Disguised.Exe',kind:'偽裝成文件的執行檔',level:'中'};
 return null;
}
function detectApp(u){
 if(K().trust.includes(u.id))return null;
 for(const [s,name,kind] of sigs())if(u.code.includes(s))return {name,kind,level:'高'};
 const hit=APP_PAT.filter(([re])=>re.test(u.code)).map(x=>x[1]);
 if(hit.length>=2)return {name:'Suspicious.App',kind:'可疑行為：'+hit.join('、'),level:'中'};
 return null;
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const pathOf=n=>FS.path(n.id);
function log(msg,type){K().log.unshift({t:Date.now(),m:msg,k:type||'info'});K().log.length=Math.min(K().log.length,100);OS.save()}

/* 處理一個威脅：擦掉 / 隔離 / 信任 */
function handle(th,mode){
 if(th.app){
  const u=S.userApps.find(x=>x.id===th.id);if(!u)return;
  if(mode==='trust'){K().trust.push(u.id)}
  else{if(mode==='quarantine')K().quarantine.push({id:uid(),app:true,name:u.name,sig:th.name,t:Date.now(),code:u.code,color:u.color,uid:u.id});OS.userApp.remove(u);K().erased++}
 }else{
  const n=FS.get(th.id);if(!n)return;
  if(mode==='trust'){K().trust.push(n.id)}
  else{
   if(mode==='quarantine')K().quarantine.push({id:uid(),name:n.name,path:pathOf(n),parent:n.p,sig:th.name,t:Date.now(),text:typeof n.text==='string'?n.text:''});
   FS.purge([n.id]);K().erased++;
  }
 }
 log((mode==='trust'?'已信任：':mode==='quarantine'?'已隔離：':'已擦掉：')+th.file+'（'+th.name+'）',mode==='trust'?'info':'ok');
 OS.save();
}

/* ---- 掃描 ---- */
let busy=false;
async function scan(kind,onProg){
 if(busy)return null;busy=true;
 try{
  const t0=Date.now();
  let files=Object.values(FS.nodes).filter(n=>n.type==='file'&&!n.v&&!FS.inBin(n));
  if(kind==='quick'){const roots=['desktop','downloads','documents'];files=files.filter(n=>roots.some(r=>FS.isIn(n,r)))}
  const apps=S.userApps.slice();
  const total=files.length+apps.length||1;
  const target=kind==='full'?4500:kind==='quick'?2200:700;
  const step=Math.max(1,Math.min(30,target/total));
  const threats=[];let i=0;
  for(const n of files){
   i++;const d=detect(n);if(d)threats.push(Object.assign({id:n.id,file:n.name,path:pathOf(n)},d));
   if(i%4===0||d){onProg&&onProg(i,total,n.name,threats.length);await wait(step*4)}
  }
  for(const u of apps){
   i++;const d=detectApp(u);if(d)threats.push(Object.assign({id:u.id,app:true,file:u.name+'（自製程式）',path:'程式開發室'},d));
   onProg&&onProg(i,total,u.name,threats.length);await wait(step*2);
  }
  onProg&&onProg(total,total,'',threats.length);
  K().scans++;K().lastScan=Date.now();
  return {threats,total,ms:Date.now()-t0,kind};
 }finally{busy=false}
}
function autoHandle(threats){
 const a=K().action;if(a==='ask')return 0;
 threats.forEach(t=>handle(t,a));return threats.length;
}

/* ---- 即時防護：檔案一建立或修改就檢查 ---- */
let rtT=0;
OS.on('fs',()=>{
 if(!K().rt||busy||(OS.virus&&OS.virus.kiweBroken()))return;clearTimeout(rtT);
 rtT=setTimeout(()=>{
  if(!FS.ready||!K().rt)return;
  const since=K().lastRt||0;K().lastRt=Date.now();
  const hits=[];
  Object.values(FS.nodes).forEach(n=>{
   if(n.type!=='file'||n.v||FS.inBin(n)||(n.m||0)<=since)return;
   const d=detect(n);if(d)hits.push(Object.assign({id:n.id,file:n.name,path:pathOf(n)},d));
  });
  if(!hits.length)return;
  if(K().action==='ask'){
   OS.notify({app:'kiwe',title:'Kiwe 安全管家：發現病毒',body:hits.map(h=>h.file+'（'+h.name+'）').join('、').slice(0,100)+'。請開啟安全管家處理。'});
   pending=hits;OS.emit('kiwe');return;
  }
  hits.forEach(h=>handle(h,K().action));
  OS.sfx&&OS.sfx('error');
  OS.notify({app:'kiwe',title:'Kiwe 安全管家：已攔截病毒',body:hits.map(h=>h.file+'（'+h.name+'）').join('、').slice(0,100)+(K().action==='erase'?' 已擦掉':' 已隔離')});
  OS.emit('kiwe');
 },500);
});
let pending=[];
/* ---- 排程自動掃描 ---- */
OS.on('tick',()=>{
 const k=K();if(!k.sched||busy||OS.R.state!=='desktop'||(OS.virus&&OS.virus.kiweBroken()))return;
 if(Date.now()-(k.lastSched||0)<k.schedMin*60000)return;
 k.lastSched=Date.now();
 scan('quick').then(r=>{if(!r)return;const n=autoHandle(r.threats);if(r.threats.length&&K().action==='ask')pending=r.threats;
  log('排程快速掃描：'+(r.threats.length?'發現 '+r.threats.length+' 個威脅':'沒有發現威脅'),r.threats.length?'warn':'ok');
  if(r.threats.length)OS.notify({app:'kiwe',title:'Kiwe 安全管家',body:n?`排程掃描已處理 ${n} 個病毒`:`排程掃描發現 ${r.threats.length} 個威脅，請開啟安全管家處理`});OS.emit('kiwe')});
});

OS.register({id:'kiwe',name:'Kiwe 安全管家',kw:'kiwe antivirus virus security 殺毒 防毒 病毒 安全 管家 掃描 木馬 防護',
 g:'linear-gradient(145deg,#52d98a,#0c7a47)',s:ICON,w:820,h:600,minW:520,minH:420,single:true,
 create(win){
  const root=document.createElement('div');root.className='kw';win.body.appendChild(root);
  let tab='home',st={running:false,p:0,total:0,cur:'',found:0,result:null,kind:'',ms:0};
  const TABS=[['home','總覽'],['scan','病毒掃描'],['quar','隔離區'],['prot','防護設定'],['tools','工具箱'],['log','紀錄'],['danger','危險區域']];
  const ago=t=>{if(!t)return '尚未掃描';const m=Math.round((Date.now()-t)/60000);return m<1?'剛剛':m<60?m+' 分鐘前':m<1440?Math.round(m/60)+' 小時前':Math.round(m/1440)+' 天前'};
  const fmtT=t=>new Date(t).toLocaleString('zh-TW',{hour12:false});
  const score=()=>{let s=100;if(!K().rt)s-=30;if(!K().lastScan||Date.now()-K().lastScan>7*864e5)s-=20;if(K().dbVer<MAXV)s-=15;if(pending.length)s-=25;if(FS.allKids('bin').length>30)s-=5;return Math.max(0,s)};
  const safe=()=>score()>=80&&!pending.length;
  let bvLater=false,coreBusy=false,coreTried=false;
  const BROKEN='<section class="kwm" style="padding:28px"><h2>Kiwe 安全管家發生錯誤</h2><p class="kwt">核心元件遭到破壞（錯誤碼 0xBF15），病毒庫更新與掃描功能已停止運作。系統先前已嘗試重新安裝核心元件，但安裝失敗。</p><div class="kwb"><button type="button" class="btn" data-a="bvretry">重試</button></div></section>';
  const BVASK=()=>`<section class="kwm"><div class="kwh bad"><div class="kws">!</div><div><h2>偵測到 BlueFish 病毒破壞了系統</h2><p>病毒庫已過期，認不得它。要馬上升級病毒庫並全盤查殺嗎？</p></div></div><div class="kwb"><button type="button" class="btn pri" data-a="bvgo">立即升級並查殺</button><button type="button" class="btn" data-a="bvlater">稍後</button></div></section>`;
  /* 核心元件被破壞後，自動嘗試重新安裝核心元件，跑到一半被病毒擋下來 */
  async function playCoreInstall(){
   if(coreBusy)return;coreBusy=true;coreTried=true;
   root.innerHTML='<section class="kwm" style="padding:28px"><h2>Kiwe 安全管家發生錯誤</h2><p class="kwt">核心元件遭到破壞（錯誤碼 0xBF15）。</p><div class="kwbar"><i></i></div><p class="kwt small">準備安裝核心元件…</p></section>';
   const bar=$('.kwbar i',root),txt=$('.kwt.small',root);
   for(let p=0;p<=100;p+=5){
    if(!root.isConnected){coreBusy=false;return} // 視窗已關閉
    if(bar)bar.style.width=p+'%';
    if(txt)txt.textContent=p<15?'準備安裝核心元件…':p<70?'正在嘗試安裝核心元件…':p<95?'正在驗證核心元件簽章…':'安裝失敗';
    await wait(85);
   }
   coreBusy=false;
   if(OS.virus&&OS.virus.kiweBroken()){
    log('嘗試安裝核心元件失敗（0xBF15），防護功能持續停止運作','warn');
    OS.sfx&&OS.sfx('error');
    OS.toast('安裝失敗：找不到核心元件（0xBF15）');
   }
   render();
  }
  function render(){
   if(OS.virus&&OS.virus.kiweBroken()){
    if(coreBusy)return;
    if(!coreTried){playCoreInstall();return}
    root.innerHTML=BROKEN;return;
   }
   coreTried=false; // 病毒已清除，下次又壞掉時重新播一次安裝流程
   if(OS.virus&&OS.virus.safeHard()&&K().dbVer<MAXV&&!bvLater&&!st.running){root.innerHTML=BVASK();return}
   const T=`<nav class="kwn"><div class="kwbrand"><span class="kwlogo">${svg('prot',20)}</span><div><b>Kiwe</b><small>安全管家</small></div></div>${TABS.map(([k,l])=>`<button type="button" data-t="${k}" class="${tab===k?'on':''}${k==='danger'?' dz':''}">${svg(k==='danger'?'skull':k,17)}<span>${l}</span>${k==='quar'&&K().quarantine.length?`<i>${K().quarantine.length}</i>`:''}${k==='scan'&&pending.length?`<i class="r">${pending.length}</i>`:''}</button>`).join('')}<div class="kwfoot ${safe()?'ok':'bad'}"><i></i>${safe()?'防護中':'需要注意'}</div></nav>`;
   root.innerHTML=T+`<section class="kwm">${P[tab]()}</section>`;
  }
  const bar=()=>`<div class="kwbar"><i style="width:${st.total?Math.round(st.p/st.total*100):0}%"></i></div>`;
  const threatRows=list=>list.map((t,i)=>`<div class="kwr t"><div><b>${esc(t.file)}</b><span class="kwlv ${t.level==='高'?'hi':'md'}">風險 ${t.level}</span><small>${esc(t.name)}・${esc(t.kind)}<br>${esc(t.path)}</small></div><div class="kwb"><button type="button" class="btn dng" data-a="erase" data-i="${i}">擦掉</button><button type="button" class="btn" data-a="quar" data-i="${i}">隔離</button><button type="button" class="btn" data-a="trust" data-i="${i}">信任</button></div></div>`).join('');
  const P={
   home:()=>{const ok=safe(),sc=score(),k=K();return `<div class="kwh ${ok?'ok':'bad'}"><div class="kwring" style="--p:${sc}"><div><b>${sc}</b><small>安全分數</small></div></div><div class="kwht"><h2>${ok?'你的電腦很安全':pending.length?'發現 '+pending.length+' 個威脅':'建議處理幾件事'}</h2><p>上次掃描：${ago(k.lastScan)}</p><div class="kwchips"><span class="kwchip">即時防護 ${k.rt?'開':'關'}</span><span class="kwchip">病毒庫 v${k.dbVer}</span>${pending.length?`<span class="kwchip">${pending.length} 個威脅待處理</span>`:''}</div></div><button type="button" class="btn pri" data-a="goscan">${pending.length?'立即處理':'快速掃描'}</button></div>
    <div class="kwg"><div class="kwc"><span class="kwci">${svg('bug')}</span><b>${k.erased}</b><small>已擦掉的病毒</small></div><div class="kwc"><span class="kwci b">${svg('scan')}</span><b>${k.scans}</b><small>掃描次數</small></div><div class="kwc"><span class="kwci ${k.dbVer<MAXV?'y':''}">${svg('db')}</span><b>v${k.dbVer}</b><small>病毒庫${k.dbVer<MAXV?'（可更新）':'（最新）'}</small></div><div class="kwc"><span class="kwci ${k.rt?'':'r'}">${svg('bolt')}</span><b>${k.rt?'開':'關'}</b><small>即時防護</small></div></div>
    <div class="kwl">${!k.rt?'<div class="kwtip">⚠ 即時防護已關閉 <button type="button" class="btn" data-a="rton">開啟</button></div>':''}${k.dbVer<MAXV?'<div class="kwtip">⚠ 病毒庫不是最新 <button type="button" class="btn" data-a="upd">立即更新</button></div>':''}${!k.lastScan?'<div class="kwtip">還沒有掃描過，建議做一次快速掃描。</div>':''}</div>`},
   scan:()=>{
    if(st.running){const pc=st.total?Math.round(st.p/st.total*100):0;return `<h2>正在${st.kind==='full'?'全盤':st.kind==='quick'?'快速':'自訂'}掃描…</h2><div class="kwscan"><div class="kwrad"><div class="kwsweep"></div><b>${pc}%</b></div><div class="kwsi">${bar()}<p class="kwt">${st.p} / ${st.total}　發現威脅：<b>${st.found}</b></p><p class="kwt small">${esc(st.cur)}</p></div></div>`}
    if(st.result){const r=st.result,left=pending,bad=r.threats.length;return `<div class="kwres ${bad?'bad':'ok'}"><div class="kws">${bad?'!':'✔'}</div><div><h2>${bad?'掃描完成：發現 '+bad+' 個威脅':'掃描完成：沒有發現威脅'}</h2><p>共檢查 ${r.total} 個項目，用時 ${(r.ms/1000).toFixed(1)} 秒。${bad&&!left.length?'已依設定自動'+(K().action==='erase'?'擦掉':'隔離')+'。':''}</p></div></div>${left.length?`<div class="kwl">${threatRows(left)}</div><div class="kwb"><button type="button" class="btn dng" data-a="eraseall">全部擦掉</button><button type="button" class="btn" data-a="quarall">全部隔離</button></div>`:''}<div class="kwb"><button type="button" class="btn pri" data-a="quick">再掃一次</button></div>`}
    return `<h2>病毒掃描</h2>${pending.length?`<p class="kwt">有 ${pending.length} 個威脅等待處理：</p><div class="kwl">${threatRows(pending)}</div>`:''}<div class="kwg2"><button type="button" class="kwcard" data-a="quick"><span class="kwci">${svg('bolt',20)}</span><div><b>快速掃描</b><small>桌面、下載、文件與自製程式</small></div></button><button type="button" class="kwcard" data-a="full"><span class="kwci b">${svg('scan',20)}</span><div><b>全盤掃描</b><small>檢查所有檔案，需要比較久</small></div></button></div>`;
   },
   quar:()=>`<h2>隔離區</h2><p class="kwt">被隔離的檔案已經無法執行，你可以還原或永久刪除。</p>${K().quarantine.length?`<div class="kwl">${K().quarantine.map((q,i)=>`<div class="kwr"><div><b>${esc(q.name)}${q.app?'（自製程式）':''}</b><small>${esc(q.sig)}・${fmtT(q.t)}${q.path?'<br>'+esc(q.path):''}</small></div><div class="kwb"><button type="button" class="btn" data-a="qrest" data-i="${i}">還原</button><button type="button" class="btn dng" data-a="qdel" data-i="${i}">永久刪除</button></div></div>`).join('')}</div><div class="kwb"><button type="button" class="btn dng" data-a="qclear">全部永久刪除</button></div>`:`<div class="kwempty"><span class="kwci">${svg('quar',26)}</span><p>隔離區是空的</p></div>`}${K().trust.length?`<h3>信任清單（${K().trust.length}）</h3><div class="kwb"><button type="button" class="btn" data-a="trustclr">清除信任清單</button></div>`:''}`,
   prot:()=>`<h2>防護設定</h2><div class="kwl">
    <label class="kwo"><span><b>即時防護</b><small>檔案一建立或修改就立刻檢查</small></span><input type="checkbox" data-o="rt" ${K().rt?'checked':''}></label>
    <label class="kwo"><span><b>發現病毒時</b><small>自動處理的方式</small></span><select class="inp" data-o="action"><option value="erase"${K().action==='erase'?' selected':''}>自動擦掉</option><option value="quarantine"${K().action==='quarantine'?' selected':''}>自動隔離</option><option value="ask"${K().action==='ask'?' selected':''}>讓我決定</option></select></label>
    <label class="kwo"><span><b>排程快速掃描</b><small>電腦開著時定期自動掃描</small></span><input type="checkbox" data-o="sched" ${K().sched?'checked':''}></label>
    <label class="kwo"><span><b>掃描間隔</b><small>分鐘</small></span><select class="inp" data-o="schedMin">${[5,15,30,60,180].map(m=>`<option${K().schedMin===m?' selected':''}>${m}</option>`).join('')}</select></label>
    <div class="kwo"><span><b>病毒庫 v${K().dbVer}</b><small>已知 ${sigs().length} 種病毒特徵${K().dbUpdated?'・上次更新 '+ago(K().dbUpdated):''}</small></span><button type="button" class="btn ${K().dbVer<MAXV?'pri':''}" data-a="upd" ${K().dbVer>=MAXV?'disabled':''}>${K().dbVer>=MAXV?'已是最新':'更新病毒庫'}</button></div></div>`,
   tools:()=>`<h2>工具箱</h2><div class="kwg2">
    <button type="button" class="kwcard" data-a="mktest"><span class="kwci">${svg('bug',20)}</span><div><b>建立測試病毒</b><small>在「下載」放一個無害的測試檔，看看安全管家會不會抓到它</small></div></button>
    <button type="button" class="kwcard" data-a="clean"><span class="kwci y">${svg('trash',20)}</span><div><b>清理垃圾</b><small>清空資源回收筒（${FS.allKids('bin').length} 個項目）</small></div></button>
    <button type="button" class="kwcard" data-a="startup"><span class="kwci b">${svg('power',20)}</span><div><b>開機啟動項檢查</b><small>目前有 ${S.startup.length} 個程式會自動啟動</small></div></button>
    <button type="button" class="kwcard" data-a="health"><span class="kwci">${svg('heart',20)}</span><div><b>系統體檢</b><small>檢查防護狀態並給分數</small></div></button></div><div class="kwtt"></div>`,
   danger:()=>`<h2>危險區域</h2><div class="kwwarn"><span class="kwci r">${svg('skull',20)}</span><div><b>這裡的東西會讓電腦出事</b><small>病毒都是無害的遊戲道具，只存在這個模擬系統裡，但會讓電腦藍屏、重新啟動，甚至被擋在復原環境。放出之前先存好重要的內容。</small></div></div><div class="kwg2">${OS.virus&&OS.virus.active()?`<div class="kwstage" style="grid-column:1/-1;margin:0"><span class="kwci r">${svg('bug',20)}</span><div><b>BlueFish 正在你的電腦裡長大</b><small>感染階段 ${OS.virus.stats().stage} / 3${OS.virus.stats().stage>=2?'・它長出了會重新生出副本的「母體」，只清副本沒有用':''}${OS.virus.stats().stage>=3?'・它會一直把即時防護關掉':''}</small></div><div class="kwpips">${[1,2,3].map(i=>`<i class="${i<=OS.virus.stats().stage?'on':''}"></i>`).join('')}</div></div>`:''}<button type="button" class="kwcard dng" data-a="mkbv" data-h="0"><span class="kwci r">${svg('skull',20)}</span><div><b>BlueFish 藍屏病毒挑戰</b><small>${OS.virus&&OS.virus.active()?'挑戰進行中：把它找出來消滅！（已消滅 '+OS.virus.stats().kills+' 次）':'放出一隻會自動啟動、讓電腦藍屏的遊戲病毒'+(OS.virus&&OS.virus.stats().kills?'（已消滅 '+OS.virus.stats().kills+' 次）':'')}</small></div></button><button type="button" class="kwcard dng" data-a="mkbv" data-h="1"><span class="kwci r">${svg('skull',20)}</span><div><b>BlueFish 致命版 ☠</b><small>修復工具會故障、檔案突然被篡改、重新開機被擋死，要進安全模式才救得回來</small></div></button>${OS.virus&&OS.virus.stats().tampered&&!OS.virus.active()?'<button type="button" class="kwcard" data-a="bvfix"><span class="kwci">'+svg('wrench',20)+'</span><div><b>修復被篡改的檔案</b><small>病毒已消滅，可以把 '+OS.virus.stats().tampered+' 個被亂碼化的檔案還原</small></div></button>':''}</div>`,
   log:()=>`<h2>紀錄</h2>${K().log.length?`<div class="kwl">${K().log.map(l=>`<div class="kwr kwlg"><i class="kwdot ${l.k||''}"></i><div style="flex:1"><b>${esc(l.m)}</b><small>${fmtT(l.t)}</small></div></div>`).join('')}</div><div class="kwb"><button type="button" class="btn" data-a="logclr">清除紀錄</button></div>`:`<div class="kwempty"><span class="kwci">${svg('log',26)}</span><p>還沒有紀錄</p></div>`}`
  };
  async function run(kind,force){
   if(busy)return;
   tab='scan';st={running:true,p:0,total:1,cur:'',found:0,result:null,kind};render();
   const r=await scan(kind,(p,t,c,f)=>{st.p=p;st.total=t;st.cur=c;st.found=f;if(tab==='scan'&&st.running){const b=$('.kwbar i',root);if(b){b.style.width=Math.round(p/t*100)+'%';const rb=$('.kwrad b',root);if(rb)rb.textContent=Math.round(p/t*100)+'%';$('.kwt',root).innerHTML=`${p} / ${t}　發現威脅：<b>${f}</b>`;$('.kwt.small',root).textContent=c}}});
   st.running=false;
   if(r){st.result=r;st.ms=r.ms;
    if(force&&r.threats.length){r.threats.forEach(t=>handle(t,'erase'));pending=[]}
    else if(r.threats.length){if(K().action==='ask')pending=r.threats;else{autoHandle(r.threats);pending=[]}}
    else pending=[];
    log((kind==='full'?'全盤':'快速')+'掃描：'+(r.threats.length?'發現 '+r.threats.length+' 個威脅':'沒有發現威脅'),r.threats.length?'warn':'ok');
    if(r.threats.length)OS.sfx&&OS.sfx('error');
   }
   render();
  }
  async function update(){
   if(K().dbVer>=MAXV)return;
   const o=document.createElement('div');o.className='kwov';o.innerHTML='<div><b>正在更新病毒庫…</b><div class="kwbar"><i></i></div><p class="kwt">連線到 Kiwe 伺服器</p></div>';root.appendChild(o);
   const b=$('i',o),t=$('.kwt',o);
   for(let p=0;p<=100;p+=5){b.style.width=p+'%';t.textContent=p<40?'連線到 Kiwe 伺服器…':p<85?'下載病毒特徵…':'安裝更新…';await wait(120)}
   K().dbVer=MAXV;K().dbUpdated=Date.now();log('病毒庫更新到 v'+MAXV,'ok');o.remove();OS.toast('病毒庫已更新到 v'+MAXV);render();
  }
  root.addEventListener('click',async e=>{
   const tb=e.target.closest('[data-t]');if(tb){tab=tb.dataset.t;render();return}
   const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,i=+b.dataset.i;
   if(a==='bvretry'){playCoreInstall();return}
   if(a==='bvlater'){bvLater=true;render();return}
   if(a==='bvgo'){bvLater=true;tab='scan';await update();await run('full',true);return}
   if(a==='goscan'){if(pending.length){tab='scan';render()}else run('quick')}
   else if(a==='quick')run('quick');else if(a==='full')run('full');
   else if(a==='erase'||a==='quar'||a==='trust'){const t=pending[i];if(t){handle(t,a==='erase'?'erase':a==='quar'?'quarantine':'trust');pending.splice(i,1);render()}}
   else if(a==='eraseall'||a==='quarall'){pending.slice().forEach(t=>handle(t,a==='eraseall'?'erase':'quarantine'));pending=[];render()}
   else if(a==='qrest'){const q=K().quarantine[i];if(!q)return;
    if(q.app){const u={id:q.uid,name:q.name,color:q.color,code:q.code};OS.userApp.install(u);K().trust.push(q.uid)}
    else{const par=FS.get(q.parent)&&!FS.get(q.parent).v&&FS.get(q.parent).type==='dir'?q.parent:'documents';
     try{const n=FS.create({parent:FS.get(par)?par:'home',name:q.name,text:q.text,unique:true});K().trust.push(n.id)}catch(err){OS.toast('無法還原：'+err.message);return}}
    K().quarantine.splice(i,1);OS.save();OS.toast('已還原（並加入信任清單）');render()}
   else if(a==='qdel'){K().quarantine.splice(i,1);K().erased++;OS.save();render()}
   else if(a==='qclear'){if(await win.confirm('要永久刪除隔離區所有項目嗎？',{title:'隔離區',ok:'全部刪除',danger:true})){K().erased+=K().quarantine.length;K().quarantine=[];OS.save();render()}}
   else if(a==='trustclr'){K().trust=[];OS.save();render()}
   else if(a==='rton'){K().rt=true;OS.save();render()}
   else if(a==='upd')update();
   else if(a==='mktest'){try{const n=FS.create({parent:'downloads',name:'測試病毒.txt',text:'這是 Kiwe 的無害測試檔。\n'+TEST_SIG+'\n',unique:true});
     OS.toast(K().rt?'已建立測試檔，即時防護會馬上處理它':'已建立測試檔到「下載」，請執行掃描')}catch(err){OS.toast('「下載」資料夾不存在，請先到「設定 → 儲存空間」重建')}}
   else if(a==='mkbv'){
    const hard=b.dataset.h==='1';
    if(OS.virus.active()){OS.toast('病毒還在電腦裡，繼續找吧');return}
    if(!await win.confirm(hard?'這會放出「BlueFish 致命版」（無害，只存在這個模擬系統）：\n\n• 它會隱藏自己，檔案總管看不到，只有 Kiwe 掃描找得到\n• 中毒後 Kiwe 安全管家和各種修復工具會自己故障\n• 15 秒後，所有檔案內容會突然被篡改（原始內容有備份），關鍵系統程式被刪掉並直接重新啟動（不藍屏）\n• 重新開機後，電腦會被擋死在復原環境，啟動修復、系統還原也都會失敗\n\n提示：從復原環境進安全模式（疑難排解 → 進階選項 → 啟動設定 → 4），Kiwe 會在那裡跳出來，升級後馬上查殺，系統就會恢復正常。':'這會放出「BlueFish」遊戲病毒（無害，只存在這個模擬系統）：\n\n• 開機後 15 秒內，電腦會藍屏並重新啟動\n• 它會隱藏自己（檔案總管看不到，要用 Kiwe 掃描），還會偷偷複製自己\n• 它會把病毒庫降級、關掉即時防護\n\n提示：安全模式不會載入它。建議先存好重要的內容。',{title:hard?'BlueFish 致命版':'BlueFish 藍屏病毒挑戰',ok:'放出病毒',danger:true}))return;
    if(OS.virus.plant(hard)){OS.toast('病毒已放出…祝你好運');render()}else OS.toast('找不到可以藏病毒的資料夾，請先到「設定 → 儲存空間」重建')}
   else if(a==='bvfix'){const n=OS.virus.restore();OS.toast('已修復 '+n+' 個被篡改的檔案');render()}
   else if(a==='clean'){const n=FS.allKids('bin').length;if(!n){OS.toast('資源回收筒已經是空的');return}FS.emptyBin();log('清理垃圾：'+n+' 個項目','ok');OS.toast('已清理 '+n+' 個項目');render()}
   else if(a==='startup'||a==='health'){
    const box=$('.kwtt',root);
    if(a==='health'){box.innerHTML=`<div class="kwtip">安全分數 <b>${score()}</b> / 100<br>${K().rt?'✔ 即時防護開啟':'✖ 即時防護關閉'}<br>${K().dbVer>=MAXV?'✔ 病毒庫最新':'✖ 病毒庫可更新'}<br>${K().lastScan&&Date.now()-K().lastScan<7*864e5?'✔ 一週內掃描過':'✖ 超過一週沒有掃描'}<br>${pending.length?'✖ 有 '+pending.length+' 個威脅待處理':'✔ 沒有待處理的威脅'}</div>`}
    else box.innerHTML=S.startup.length?`<div class="kwl">${S.startup.map(id=>`<div class="kwr"><div><b>${esc((OS.apps[id]||{name:id}).name)}</b><small>開機自動啟動</small></div><div class="kwb"><button type="button" class="btn" data-a="stoff" data-id="${id}">停用</button></div></div>`).join('')}</div>`:'<div class="kwtip">沒有程式會在開機時自動啟動。</div>';
   }
   else if(a==='stoff'){S.startup=S.startup.filter(x=>x!==b.dataset.id);OS.save();b.closest('.kwr').remove();OS.toast('已停用開機啟動')}
   else if(a==='logclr'){K().log=[];OS.save();render()}
  });
  root.addEventListener('change',e=>{
   const o=e.target.dataset.o;if(!o)return;
   const v=e.target.type==='checkbox'?e.target.checked:e.target.tagName==='SELECT'&&o==='schedMin'?+e.target.value:e.target.value;
   K()[o]=v;if(o==='rt')K().lastRt=Date.now();OS.save();render();
  });
  win.on('kiwe',()=>{if(!st.running)render()});
  render();
  return {};
 }});
})();
