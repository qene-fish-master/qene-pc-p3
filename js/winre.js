/* 青魚電腦 — WinRE 風格的藍色修復畫面（復原環境）
   觸發時機：
   1. 開機時發現缺少關鍵系統程式（OS.CRIT_APPS，例如檔案總管、設定）
   2. 設定 → 電源與睡眠 → 進階啟動 → 立即重新啟動
   功能：選擇選項／疑難排解／進階選項／啟動設定／重設此電腦 */
(function(){
'use strict';
const OS=window.OS,{$,$$,esc,wait}=OS.U,S=OS.S;
const T=ms=>wait(OS.R.fast?4:ms);
const R=OS.R;
let el=null,cur=null,stack=[],busy=false,cmdBusy=false;

/* ---------- 缺少的關鍵程式／關鍵系統檔案 ---------- */
const missingApps=()=>OS.CRIT_APPS.filter(id=>OS.apps[id]&&S.removed.includes(id));
const missingFiles=()=>(OS.CRIT_FILES||[]).map(f=>f.id).filter(id=>(S.removedFiles||[]).includes(id));
const missing=()=>[...missingApps(),...missingFiles()]; // app id 和檔名共用一個清單（兩種 id 不會重複）
const nameOf=id=>OS.apps[id]?OS.apps[id].name:id; // 檔案的 id 本身就是檔名
const pathOf=id=>OS.apps[id]?'\\Program Files\\'+nameOf(id)+'.lnk':'\\Qene\\System32\\'+id;
function repairApps(){
 const miss=missing();
 if(missingApps().length)S.removed=S.removed.filter(id=>!OS.CRIT_APPS.includes(id));
 if(missingFiles().length)S.removedFiles=(S.removedFiles||[]).filter(id=>!(OS.CRIT_FILES||[]).some(f=>f.id===id));
 if(miss.length){OS.saveNow();OS.emit('apps')}
 return miss;
}
const needed=()=>(!R.safe&&missing().length>0)||!!R.winreReq;

/* ---------- 還原點與系統映像（只含系統與設定，不含個人檔案） ---------- */
const copy=o=>JSON.parse(JSON.stringify(o));
const SYS=['removed','removedFiles','ver','updLog'];
const snap=()=>copy(Object.fromEntries(SYS.map(k=>[k,S[k]||[]])));
/* 開機時系統完整且有變動，就自動記一個還原點（最多 5 個） */
function autoPoint(){
 if(missing().length)return;
 S.rp=S.rp||[];
 const d=snap();
 if(S.rp.length&&JSON.stringify(S.rp[0].d)===JSON.stringify(d))return;
 S.rp=[{t:Date.now(),d},...S.rp].slice(0,5);OS.save();
}
const IMG_SKIP=['rp','image','pass','passOn','hint','pend','oobe','custom'];
const imageData=()=>copy(Object.fromEntries(Object.entries(S).filter(([k])=>!IMG_SKIP.includes(k))));
function makeImage(){
 if(missing().length){go('msg',msgPage('系統映像','無法建立系統映像','目前缺少系統程式，請先修復再建立映像。'));return}
 S.image={t:Date.now(),d:imageData()};
 OS.saveNow();
 go('msg',msgPage('系統映像','系統映像已建立','之後可以用它把系統和設定還原到現在的狀態。個人檔案不包含在內。'));
}
async function applySaved(title,d){
 if(busy)return;
 await ramp(title,p=>p<50?'正在讀取備份…':'正在還原系統檔案與設定…',0,100);
 if(virusBlock()){busy=false;go('msg',{title,sub:'還原失敗',html:'<p>'+BLOCKMSG+'</p>',items:[{t:'返回',fn:back}]});return}
 Object.assign(S,copy(d));OS.saveNow();OS.emit('apps');
 busy=false;stack=[];cur=null;
 show('msg',{title,sub:'還原完成',html:'<p>個人檔案沒有變動。</p>',items:[{t:'重新啟動',fn:()=>reboot()}]});
}
const when=t=>new Date(t).toLocaleString('zh-TW');

/* ---------- 畫面骨架 ---------- */
function ensure(){
 if(el&&el.isConnected)return el;
 el=document.getElementById('winre');
 if(!el){el=document.createElement('div');el.id='winre';el.className='scr';$('#os').appendChild(el)}
 el.setAttribute('role','dialog');el.setAttribute('aria-label','復原環境');el.tabIndex=-1;
 el.innerHTML='<div class="wrw"><button type="button" class="wrback" hidden>‹ 返回</button><div class="wrb"></div></div>';
 el.addEventListener('click',e=>{
  if(e.target.closest('.wrback')){if(!busy)back();return}
  const b=e.target.closest('.wri');
  if(!b||b.disabled||busy||!cur)return;
  const it=(cur.o.items||[])[+b.dataset.i];
  if(it&&it.fn)it.fn();
 });
 el.addEventListener('keydown',onKey);
 return el;
}
function onKey(e){
 if(busy||!cur)return;
 const pg=cur.name;
 if(pg==='cmd'){if(e.key==='Escape'){e.preventDefault();if(!cmdBusy)back()}return}
 if(e.key==='Escape'){e.preventDefault();back();return}
 if(pg==='startup'){
  const m=/^F([1-9])$/.exec(e.key)||/^([1-9])$/.exec(e.key);
  if(m){e.preventDefault();applyStartup(+m[1]);return}
 }
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  const l=$$('.wri:not(:disabled)',el);if(!l.length)return;
  e.preventDefault();
  let i=l.indexOf(document.activeElement);
  i=e.key==='ArrowDown'?(i+1)%l.length:(i<=0?l.length-1:i-1);
  l[i].focus();
 }
}
/* 畫出一個頁面 o: {title, sub, html, items:[{t,d,n,fn,dis}]} */
function paintPage(o){
 const w=$('.wrb',el);
 w.innerHTML=`<h1>${esc(o.title)}</h1>${o.sub?`<p class="wrs">${esc(o.sub)}</p>`:''}${o.html||''}${o.items?`<div class="wrl" role="menu">${o.items.map((it,i)=>`<button type="button" class="wri" data-i="${i}" role="menuitem"${it.dis?' disabled':''}>${it.n?`<span class="wrn">${it.n}</span>`:''}<span class="wrt"><b>${esc(it.t)}</b>${it.d?`<small>${esc(it.d)}</small>`:''}</span></button>`).join('')}</div>`:''}`;
 const bk=$('.wrback',el);
 bk.hidden=!(stack.length||(cur&&cur.name==='startup'));
 el.scrollTop=0;
}
function focusFirst(){
 setTimeout(()=>{
  if(!el||!el.classList.contains('show'))return;
  const i=$('.wrci input',el);
  const f=i||$('.wri:not(:disabled)',el);
  if(f)f.focus();else el.focus();
 },30);
}
function show(name,arg){
 busy=false;
 const o=P[name](arg);
 cur={name,arg,o};
 paintPage(o);
 if(o.after)o.after();
 focusFirst();
}
function go(name,arg){if(cur)stack.push({name:cur.name,arg:cur.arg});show(name,arg)}
function back(){
 if(busy)return;
 const p=stack.pop();
 if(p)show(p.name,p.arg);
 else if(cur&&cur.name==='startup')home();
}
function home(){stack=[];show('options')}
/* 進度畫面（不算一個頁面，不會進入返回堆疊） */
function progress(title,msg,pct){
 busy=true;
 const w=$('.wrb',el);
 if(!$('.wrbar',w)){
  w.innerHTML=`<h1></h1><p class="wrs" role="status"></p><div class="wrbar"><i></i></div><p class="wrpct"></p>`;
  $('.wrback',el).hidden=true;
  el.focus();
 }
 $('h1',w).textContent=title;
 $('.wrs',w).textContent=msg||'';
 $('.wrbar',w).style.display=pct==null?'none':'';
 if(pct!=null)$('.wrbar i',w).style.width=pct+'%';
 $('.wrpct',w).textContent=pct==null?'':Math.floor(pct)+'%';
}
async function ramp(title,msgFor,from,to,tick){
 let p=from;progress(title,msgFor(p),p);
 while(p<to){
  p=Math.min(to,p+2+Math.floor(Math.random()*4));
  progress(title,msgFor(p),p);
  await T(tick||90);
 }
}
const msgPage=(title,sub,text,items)=>({title,sub,html:text?`<p>${esc(text)}</p>`:'',items:items||[{t:'返回',fn:back}]});

/* ---------- 離開復原環境 ---------- */
function reboot(msg){
 busy=false;stack=[];cur=null;
 OS.boot(msg||'正在重新啟動…');
}
function powerOff(){
 busy=false;stack=[];cur=null;
 R.safe=null;R.noAutoRestart=false;R.session=false;
 R.state='off';OS.showScr('off');
 setTimeout(()=>{const b=$('#offbtn');if(b)b.focus()},50);
}
async function tryContinue(){
 if(busy)return;
 progress('正在繼續','正在載入 QeneOS…',null);
 await T(1300);
 if(!needed()){reboot('');return}
 const miss=missing();
 home();
 go('msg',msgPage('無法啟動 QeneOS',null,'仍然缺少重要的系統程式：'+miss.map(nameOf).join('、')+'。請使用「啟動修復」或「重設此電腦」。'));
}

/* ---------- 各項功能 ---------- */
const virusBlock=()=>!!(OS.virus&&OS.virus.hardActive());
const BLOCKMSG='修復程序被不明程式（BlueFish）中斷，錯誤碼 0xBF15。這個問題無法在一般模式下修復，建議到「啟動設定」改用安全模式開機。';
/* 中毒時重設此電腦：跑到一半被病毒攔截，什麼都不會改 */
const resetBlocked=()=>!!(OS.virus&&OS.virus.active()&&!R.safe);
async function blockReset(title,wipe){
 const stop=38+Math.floor(Math.random()*27);
 await ramp(title,p=>p<14?'正在準備重設…':p<30?(wipe?'正在刪除個人檔案與設定…':'正在備份你的檔案…'):'正在複製系統檔案…',0,stop);
 if(OS.sfx)OS.sfx('error');
 busy=false;
 go('msg',{title,sub:'重設失敗：已被攔截',html:'<p>重設進行到 '+stop+'% 時，被不明程式（BlueFish）攔截，無法重設這台電腦。你的電腦沒有任何變更。</p><p>錯誤碼 0xBF15。請先到「啟動設定」改用安全模式開機，清除病毒後再重設。</p>',items:[{t:'返回',fn:back}]});
}
async function repair(){
 if(busy)return;
 const miss=missing();
 await ramp('自動修復',p=>p<12?'正在準備自動修復…':p<45?'正在診斷你的電腦…':p<75?'正在掃描系統檔案…':'正在修復遺失的系統程式…',0,100);
 if(virusBlock()){busy=false;go('msg',{title:'啟動修復',sub:'啟動修復無法修復你的電腦',html:'<p>'+BLOCKMSG+'</p>',items:[{t:'進階選項',fn:back}]});return}
 repairApps();
 busy=false;
 go('msg',miss.length
  ?{title:'啟動修復',sub:'啟動修復已修復你的電腦',html:`<p>已還原遺失的系統程式：${esc(miss.map(nameOf).join('、'))}。</p>`,items:[{t:'重新啟動',d:'重新啟動並進入 QeneOS',fn:()=>reboot()},{t:'進階選項',fn:back}]}
  :{title:'啟動修復',sub:'啟動修復找不到問題',html:'<p>這台電腦沒有遺失任何重要的系統程式。</p>',items:[{t:'繼續',d:'結束並繼續使用 QeneOS',fn:()=>tryContinue()},{t:'進階選項',fn:back}]});
}
async function uninstallUpdate(){
 if(busy)return;
 if(virusBlock()){go('msg',{title:'解除安裝更新',sub:'無法解除安裝更新',html:'<p>'+BLOCKMSG+'</p>',items:[{t:'返回',fn:back}]});return}
 const i=OS.VERS.indexOf(S.ver);
 if(i<=0||!(S.updLog&&S.updLog.length)){busy=false;go('msg',msgPage('解除安裝更新',null,'沒有可以解除安裝的更新。'));return}
 const prev=OS.VERS[i-1],was=S.ver;
 await ramp('解除安裝更新',p=>p<30?'正在準備解除安裝…':p<80?'正在移除 QeneOS '+was+' 的更新檔案…':'正在還原系統檔案…',0,100);
 S.ver=prev;S.updLog=S.updLog.slice(1);R.updNoted=0;if(OS.upd&&OS.upd.reset)OS.upd.reset();OS.saveNow();
 busy=false;
 go('msg',{title:'解除安裝更新',sub:'已解除安裝更新',html:`<p>QeneOS 已還原為 ${esc(prev)} 版。</p>`,items:[{t:'重新啟動',fn:()=>reboot()},{t:'返回',fn:back}]});
}
function refreshKeep(){
 if(busy)return;
 if(resetBlocked()){blockReset('保留我的檔案',false);return}
 S.pend={kind:'refresh',pct:0};OS.saveNow();
 reboot('');
}
function resetAll(){
 if(busy)return;
 if(resetBlocked()){blockReset('移除所有項目',true);return}
 S.pend={kind:'reset',pct:0};OS.saveNow();
 reboot('');
}

/* 啟動設定 */
const STARTUP=['啟用偵錯','啟用開機記錄','啟用低解析度影片','啟用安全模式','啟用含網路功能的安全模式','啟用含命令提示字元的安全模式','停用驅動程式簽章強制','停用早期啟動反惡意程式碼保護','發生系統錯誤時停用自動重新啟動'];
async function toStartupMenu(){
 if(busy)return;
 progress('正在重新啟動','正在進入啟動設定…',null);
 await T(1300);
 stack=[];cur=null;
 show('startup');
}
function applyStartup(n){
 if(busy||n<1||n>9)return;
 R.safe=null;R.noAutoRestart=false;
 if(n===4)R.safe='min';else if(n===5)R.safe='net';else if(n===6)R.safe='cmd';else if(n===9)R.noAutoRestart=true;
 R.startNote=STARTUP[n-1];
 if(n===2){
  try{
   const log=['Qene 開機記錄 (ntbtlog)','啟動時間：'+new Date().toLocaleString('zh-TW'),'',
    ...OS.CRIT_APPS.map(id=>'載入 \\Program Files\\'+nameOf(id)+'.lnk　'+(S.removed.includes(id)?'失敗（遺失）':'成功')),
    ...(OS.CRIT_FILES||[]).map(f=>'載入 \\Qene\\System32\\'+f.id+'　'+((S.removedFiles||[]).includes(f.id)?'失敗（遺失）':'成功')),
    '載入 Qene 商店、桌面與工作列　成功'].join('\n');
   OS.FS.create({parent:'root',name:'ntbtlog.txt',text:log,unique:true});
  }catch(e){console.error(e)}
 }
 busy=true;
 reboot('');
}

/* 命令提示字元 */
function cmdPage(){
 return {title:'命令提示字元',
  html:'<div class="wrc"><div class="wrco" role="log" aria-live="polite"></div><div class="wrci"><span>X:\\Qene\\System32&gt;</span><input type="text" spellcheck="false" autocomplete="off" aria-label="輸入指令"></div></div>',
  after(){
   const out=$('.wrco',el),inp=$('.wrci input',el);
   const hist=[];let hi=0;
   const print=t=>{out.appendChild(document.createTextNode(t+'\n'));out.scrollTop=out.scrollHeight;const c=$('.wrc',el);if(c)c.scrollTop=c.scrollHeight};
   print('QeneOS 復原環境 [版本 '+S.ver+']\n輸入 help 查看可用的指令，輸入 exit 離開。\n');
   async function run(line){
    const raw=line.trim(),c=raw.toLowerCase().replace(/\s+/g,' ');
    if(!c)return;
    if(c==='help'){print([
     '修復：sfc /scannow　chkdsk　bootrec /fixmbr|/fixboot|/scanos|/rebuildbcd　bcdedit　reagentc /info',
     '還原：restorepoints　restore 編號　image　image create　image restore',
     '檔案：dir [路徑]　tree [路徑]　type 檔案',
     '開機：safemode　fastboot on|off　shutdown /r　shutdown /s　exit',
     '磁碟：diskpart　list disk　list volume',
     '其他：cls　history　'+Object.keys(OS.baseCmds).join('　')
    ].join('\n')+'\n');return}
    {
     const [name,...args]=raw.split(/\s+/),n=name.toLowerCase();
     if(OS.baseCmds[n]){try{print(OS.baseCmds[n](args).join('\n')+'\n')}catch(e){print(e.message+'\n')}return}
    }
    if(c==='history'){print(hist.map((h,i)=>(i+1)+'  '+h).join('\n')+'\n');return}
    if(c==='bcdedit'){print('Qene 開機載入器\n  描述　　　　QeneOS '+S.ver+'\n  裝置　　　　partition=C:\n  快速開機　　'+(S.fastBoot?'Yes':'No')+'\n');return}
    if(c==='reagentc /info'){print('Qene RE 狀態：Enabled（模擬）\n');return}
    if(c==='diskpart'){print('Qene DiskPart（唯讀模擬）。可用 list disk、list volume。\n');return}
    if(c==='list disk'){print('磁碟 0　Qene SSD　連線　GPT\n');return}
    if(c==='list volume'){print('磁碟區 0　C　QeneOS　QFS　已使用 '+OS.U.fmtSize(OS.FS.stats().total)+'\n');return}
    if(c==='safemode'){R.safe='min';R.startNote=STARTUP[3];reboot('');return}
    if(c==='fastboot on'||c==='fastboot off'){S.fastBoot=c.endsWith('on');OS.saveNow();print('快速開機：'+(S.fastBoot?'開':'關')+'\n');return}
    if(c==='restorepoints'){print((S.rp||[]).map((x,i)=>(i+1)+'  '+when(x.t)+'  QeneOS '+x.d.ver).join('\n')||'沒有還原點。');print('');return}
    {
     const m=/^restore (\d+)$/.exec(c);
     if(m){const x=(S.rp||[])[m[1]-1];if(!x){print('沒有這個還原點，用 restorepoints 查看。\n');return}Object.assign(S,copy(x.d));OS.saveNow();OS.emit('apps');print('已還原到 '+when(x.t)+'。輸入 shutdown /r 重新啟動。\n');return}
    }
    if(c==='image'){print(S.image?'系統映像：'+when(S.image.t)+'\n':'沒有系統映像，輸入 image create 建立。\n');return}
    if(c==='image create'){if(missing().length){print('缺少系統程式，請先執行 sfc /scannow。\n');return}S.image={t:Date.now(),d:imageData()};OS.saveNow();print('系統映像已建立。\n');return}
    if(c==='image restore'){if(!S.image){print('沒有系統映像。\n');return}Object.assign(S,copy(S.image.d));OS.saveNow();OS.emit('apps');print('已從映像還原。輸入 shutdown /r 重新啟動。\n');return}
    {
     const m=/^(dir|tree|type)\s+(.+)$/i.exec(raw);
     if(m){
      const k=m[1].toLowerCase(),p=m[2].replace(/^"|"$/g,''),node=OS.FS.parse(p,'home');
      if(!node){print('系統找不到指定的路徑。\n');return}
      if(k==='type'){if(node.type!=='file'||node.kind!=='text'){print('這不是文字檔。\n');return}print(await OS.FS.readText(node.id)+'\n');return}
      if(node.type!=='dir'){print('這不是資料夾。\n');return}
      const o=[OS.FS.path(node.id)];
      const walk=(id,d)=>OS.FS.kids(id).forEach(x=>{o.push('  '.repeat(d)+(x.type==='dir'?'<DIR> ':'')+OS.FS.shown(x));if(k==='tree'&&x.type==='dir'&&d<4&&x.id!=='bin')walk(x.id,d+1)});
      walk(node.id,1);print(o.join('\n')+'\n');return;
     }
    }
    if(c==='ver'){print('QeneOS 版本 '+S.ver);return}
    if(c==='cls'){out.textContent='';return}
    if(c==='exit'){back();return}
    if(c==='dir'){
     let o=' C:\\Program Files 的目錄\n'+OS.CRIT_APPS.map(id=>'  '+(S.removed.includes(id)?'<遺失>  ':'         ')+nameOf(id)+'.lnk').join('\n')+'\n';
     if((OS.CRIT_FILES||[]).length)o+='\n C:\\Qene\\System32 的目錄\n'+OS.CRIT_FILES.map(f=>'  '+((S.removedFiles||[]).includes(f.id)?'<遺失>  ':'         ')+f.id).join('\n')+'\n';
     print(o);return}
    if(c==='sfc /scannow'){
     cmdBusy=true;inp.disabled=true;
     print('開始系統掃描。這個程序需要一些時間。');await T(600);
     print('開始系統掃描的驗證階段。');await T(900);
     if(virusBlock()){print('Qene 資源保護無法執行要求的作業（0xBF15）。\n請改用安全模式開機後再試。\n');cmdBusy=false;inp.disabled=false;inp.focus();return}
     const m=repairApps();
     print(m.length?'資源保護找到損毀的檔案，並且已經成功修復：'+m.map(nameOf).join('、')+'。\n':'資源保護找不到任何完整性違規。\n');
     cmdBusy=false;inp.disabled=false;inp.focus();return}
    if(/^bootrec \/(fixmbr|fixboot|rebuildbcd)$/.test(c)){cmdBusy=true;inp.disabled=true;await T(700);print('操作順利完成。\n');cmdBusy=false;inp.disabled=false;inp.focus();return}
    if(c==='bootrec /scanos'){print('正在掃描所有磁碟中的 QeneOS 安裝...\n已找到 1 個 QeneOS 安裝\n總共找到的安裝：1\n[1] C:\\Qene\n');return}
    if(c==='chkdsk'){cmdBusy=true;inp.disabled=true;print('檔案系統類型是 QFS。');await T(700);print('Qene 已掃描檔案系統，沒有發現問題，不需要採取進一步動作。\n');cmdBusy=false;inp.disabled=false;inp.focus();return}
    if(c==='shutdown /r'){reboot();return}
    if(c==='shutdown /s'){powerOff();return}
    print("'"+raw.split(' ')[0]+"' 不是內部或外部命令、可執行的程式或批次檔。\n輸入 help 查看可用的指令。\n");
   }
   inp.addEventListener('keydown',e=>{
    if(e.key==='Enter'){
     e.preventDefault();if(cmdBusy)return;
     const v=inp.value;inp.value='';print('X:\\Qene\\System32>'+v);
     if(v.trim()){hist.push(v);hi=hist.length}
     run(v).catch(err=>{console.error(err);cmdBusy=false;inp.disabled=false});
    }else if(e.key==='ArrowUp'&&hist.length){e.preventDefault();hi=Math.max(0,hi-1);inp.value=hist[hi]}
    else if(e.key==='ArrowDown'&&hist.length){e.preventDefault();hi=Math.min(hist.length,hi+1);inp.value=hist[hi]||''}
   });
  }};
}

/* ---------- 頁面 ---------- */
const P={
 info(){
  const miss=missing();
  return {title:'復原',sub:'你的電腦需要修復',
   html:`<p>缺少重要的系統程式或系統檔案，所以 QeneOS 無法啟動。</p><p>檔案：</p><ul class="wrf">${miss.map(id=>`<li>${esc(pathOf(id))}</li>`).join('')}</ul><p>錯誤碼：0xc0000225</p><p>你需要使用復原工具修復這台電腦。</p>`,
   items:[{t:'繼續',d:'按 Enter 進入復原選項',fn:()=>go('options')}]};
 },
 options(){
  return {title:'選擇選項',items:[
   {t:'繼續',d:'結束並繼續使用 QeneOS',fn:()=>tryContinue()},
   {t:'使用裝置',d:'使用 USB 磁碟機、網路連線或 QeneOS 復原 DVD',fn:()=>go('device')},
   {t:'疑難排解',d:'重設你的電腦或查看進階選項',fn:()=>go('trouble')},
   {t:'關閉電腦',fn:()=>powerOff()}]};
 },
 device(){
  const none=name=>()=>go('msg',msgPage('使用裝置','找不到可開機的裝置','「'+name+'」上沒有可開機的系統。請確認裝置已連接，並且含有 QeneOS 安裝或復原媒體。'));
  return {title:'使用裝置',sub:'選擇要使用的裝置',items:[
   {t:'Qene SSD（內建磁碟）',d:'QeneOS',fn:()=>tryContinue()},
   {t:'USB 磁碟機',d:'未偵測到',fn:none('USB 磁碟機')},
   {t:'DVD 光碟機',d:'未偵測到',fn:none('DVD 光碟機')},
   {t:'網路開機 (PXE)',d:'IPv4 網路',fn:none('網路開機 (PXE)')}]};
 },
 trouble(){
  return {title:'疑難排解',items:[
   {t:'重設此電腦',d:'讓你選擇保留或移除個人檔案，然後重新安裝 QeneOS',fn:()=>go('reset')},
   {t:'進階選項',fn:()=>go('adv')}]};
 },
 reset(){
  return {title:'重設此電腦',sub:'選擇一個選項',items:[
   {t:'保留我的檔案',d:'移除商店安裝的應用程式，還原內建程式，但保留個人檔案與設定',fn:()=>go('keep')},
   {t:'移除所有項目',d:'移除所有個人檔案、應用程式及設定',fn:()=>go('wipe')}]};
 },
 keep(){
  return {title:'保留我的檔案',sub:'準備好重設這台電腦了嗎？',html:'<p>重設會：</p><ul class="wrf"><li>保留你的個人檔案與設定</li><li>還原所有內建應用程式（包括被刪除的系統程式）</li><li>移除從 Qene 商店安裝的應用程式</li></ul>',items:[{t:'重設',fn:()=>refreshKeep()},{t:'取消',fn:()=>home()}]};
 },
 wipe(){
  return {title:'移除所有項目',sub:'準備好重設這台電腦了嗎？',html:'<p>重設會：</p><ul class="wrf"><li>刪除所有個人檔案、應用程式與設定</li><li>重新安裝 QeneOS</li></ul><p><b>這個動作無法復原。</b></p>',items:[{t:'重設',fn:()=>resetAll()},{t:'取消',fn:()=>home()}]};
 },
 adv(){
  return {title:'進階選項',items:[
   {t:'啟動修復',d:'修復阻止 QeneOS 載入的問題',fn:()=>repair()},
   {t:'啟動設定',d:'變更 QeneOS 啟動行為',fn:()=>go('startupIntro')},
   {t:'命令提示字元',d:'使用命令提示字元進行進階疑難排解',fn:()=>go('cmd')},
   {t:'解除安裝更新',d:'從 QeneOS 移除最近安裝的更新',fn:()=>go('uninst')},
   {t:'系統還原',d:'使用電腦上記錄的還原點來還原 QeneOS',fn:()=>go('restore')},
   {t:'系統映像修復',d:'使用你先前建立的系統映像檔來還原 QeneOS',fn:()=>go('image')},
   {t:'UEFI 韌體設定',d:'變更電腦 UEFI 韌體中的設定',fn:()=>go('uefi')}]};
 },
 uninst(){
  const i=OS.VERS.indexOf(S.ver),ok=i>0&&S.updLog&&S.updLog.length;
  return {title:'解除安裝更新',sub:ok?'目前版本：QeneOS '+S.ver:'',
   html:ok?`<p>要解除安裝最近安裝的更新嗎？QeneOS 會還原為 ${esc(OS.VERS[i-1])} 版。</p>`:'<p>沒有可以解除安裝的更新。要先到「設定 → 軟體更新」安裝過更新，這裡才能解除。</p>',
   items:ok?[{t:'解除安裝更新',fn:()=>uninstallUpdate()},{t:'取消',fn:()=>back()}]:[{t:'返回',fn:()=>back()}]};
 },
 restore(){
  const l=S.rp||[];
  return {title:'系統還原',sub:l.length?'選擇要還原的時間點（個人檔案不受影響）':'目前還沒有還原點。正常開機一次就會自動建立。',
   items:[...l.map(x=>({t:when(x.t),d:'QeneOS '+x.d.ver,fn:()=>applySaved('系統還原',x.d)})),{t:'返回',fn:back}]};
 },
 image(){
  const m=S.image;
  return {title:'系統映像修復',sub:m?'找到系統映像：'+when(m.t):'目前沒有系統映像。',
   items:[...(m?[{t:'用這個映像還原',d:'還原系統與設定，保留個人檔案和密碼',fn:()=>applySaved('系統映像修復',m.d)}]:[]),{t:'建立系統映像',d:'把目前的系統與設定存起來',fn:()=>makeImage()},{t:'返回',fn:back}]};
 },
 uefi(){
  return {title:'UEFI 韌體設定',
   html:'<div class="wrt2"><div><span>韌體</span><b>QeneFish UEFI 2.1</b></div><div><span>安全開機</span><b>已啟用</b></div><div><span>開機順序</span><b>1. Qene SSD　2. USB 磁碟機　3. 網路 (PXE)</b></div></div>',
   items:[{t:'快速開機：'+(S.fastBoot?'開':'關'),d:'縮短開機動畫時間，點一下切換',fn:()=>{S.fastBoot=!S.fastBoot;OS.saveNow();show('uefi')}},{t:'結束並重新啟動',fn:()=>reboot()},{t:'返回',fn:()=>back()}]};
 },
 startupIntro(){
  return {title:'啟動設定',sub:'重新啟動以變更 QeneOS 啟動選項，例如：',
   html:`<ul class="wrf">${STARTUP.map(x=>`<li>${x}</li>`).join('')}</ul>`,
   items:[{t:'重新啟動',d:'重新啟動後，按數字鍵 1–9 或 F1–F9 選擇',fn:()=>toStartupMenu()}]};
 },
 startup(){
  return {title:'啟動設定',sub:'按數字鍵 1–9（或 F1–F9）選擇，按 Esc 返回選擇選項',
   items:STARTUP.map((t,i)=>({t,n:String(i+1),fn:()=>applyStartup(i+1)}))};
 },
 cmd:cmdPage,
 msg(o){return o}
};

/* ---------- 進入復原環境 ---------- */
async function enter(){
 const manual=!missing().length;
 R.winreReq=false;
 R.state='winre';
 OS.closeAllPanels&&OS.closeAllPanels();
 ensure();
 stack=[];cur=null;busy=false;cmdBusy=false;
 OS.showScr('winre');
 show(manual?'options':'info');
}
OS.winre={autoPoint,needed,enter,missing,repair:repairApps};

/* ---------- 其他：從設定進入、刪除關鍵程式後重新啟動 ---------- */
OS.restartToRecovery=async()=>{
 R.winreReq=true;
 const ok=await OS.restart();
 if(!ok)R.winreReq=false;
};
OS.critBreak=async()=>{
 if(R.state!=='desktop'||!missing().length)return;
 /* 安全模式只載入最基本的項目，缺少關鍵程式不會當機；留到下次正常開機再進復原環境 */
 if(R.safe){
  OS.notify({app:'settings',title:'安全模式',body:'已刪除關鍵系統程式。安全模式不會當機，但下次正常開機會進入復原環境；可先從資源回收筒還原。'});
  return;
 }
 await OS.bsod('CRITICAL_PROCESS_DIED');
};

/* 安全模式：不連網（模式 4、6）、顯示標記、可立即修復遺失的程式 */
const _wifi=OS.wifiOn,_online=OS.isOnline;
const noNet=()=>R.safe==='min'||R.safe==='cmd';
OS.wifiOn=()=>!noNet()&&_wifi();
OS.isOnline=()=>!noNet()&&_online();
let tag=null;
function safeLook(){
 $('#os').classList.toggle('safemode',!!R.safe);
 if(R.safe&&!tag){
  tag=document.createElement('div');tag.id='safetag';
  tag.innerHTML='<span>安全模式</span>'.repeat(4)+'<b></b>';
  $('#desktop').appendChild(tag);
 }
 if(tag){tag.style.display=R.safe?'':'none';$('b',tag).textContent='QeneOS '+S.ver}
}
OS.on('tick',safeLook);
OS.hooks.start.push(safeLook);
/* 從桌面直接重新啟動進入安全模式 */
OS.restartSafe=async()=>{
 if(OS.virus&&OS.virus.hardActive()){OS.toast('系統錯誤 0xBF15：無法進入安全模式，系統檔案存取異常');return}
 R.safeNext='min';
 if(!await OS.restart())R.safeNext=null;
};
OS.hooks.start.push(()=>{
 const note=R.startNote;R.startNote=null;
 if(note)setTimeout(()=>{if(R.state==='desktop')OS.notify({app:'settings',title:'啟動設定',body:'這次開機使用了「'+note+'」。'})},1200);
 if(R.safe){
  setTimeout(async()=>{
   if(R.state!=='desktop'||!R.safe)return;
   const miss=missing();
   if(miss.length&&!(OS.virus&&OS.virus.safeHard())){
    const ok=await OS.confirm('偵測到遺失的系統程式：'+miss.map(nameOf).join('、')+'。要現在修復嗎？（不修復的話，正常開機時會進入復原環境。）',{title:'安全模式',ok:'立即修復'});
    if(ok){repairApps();OS.toast('已修復遺失的系統程式')}
   }
   if(R.safe==='cmd'&&R.state==='desktop'&&OS.appInstalled('terminal'))OS.open('terminal');
  },1000);
 }
});
})();
