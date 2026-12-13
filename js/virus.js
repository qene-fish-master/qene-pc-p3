/* 青魚電腦 — BlueFish 藍屏病毒（挑戰模式）
   病毒＝帶有「Virus.BlueFish」文字標記的檔案，全部是無害的遊戲道具，只會在這個模擬系統裡運作。
   行為：開機後 15 秒就藍屏；致命版還會篡改檔案內容、刪除關鍵系統程式，讓電腦無法正常開機；會偷偷複製自己；會把 Kiwe 的病毒庫降級並關掉即時防護。
   弱點：安全模式不會載入它；Kiwe 病毒庫 v5 認得它；所有感染檔都清掉才算消滅。 */
(function(){
'use strict';
const OS=window.OS,FS=OS.FS,S=OS.S,R=OS.R;
const SIG='Virus.BlueFish';
const NAMES=['svchost_fish.exe','系統更新服務.dll','fishhelper.sys','wdf_driver.tmp','QeneUpdate.scr'];
const MOTHER='Virus.BlueFish.Mother',MOTHER_NAME='qnhost_core.sys';
const STAGE_T={1:15,2:12,3:9}; // 階段越高，開機後撐得越短
const B=()=>(S.bv=Object.assign({on:false,hard:false,kills:0,crashes:0,since:0,stage:1,orig:{}},S.bv||{}));
const K=()=>S.kiwe||(S.kiwe={log:[],quarantine:[],trust:[]});
const body=()=>'這是 BlueFish 的無害遊戲道具（模擬病毒）。\n'+SIG+'\n它會隱藏自己（檔案總管看不到），在開機後自動啟動，讓電腦藍屏或直接重新啟動，並偷偷複製自己。\n用 Kiwe 安全管家（病毒庫 v5）全盤掃描，或進安全模式清除。\n';

const motherBody=()=>'這是 BlueFish 的「母體」（無害遊戲道具）。\n'+SIG+'\n'+MOTHER+'\n只要母體還在，你清掉的副本就會一直重新長出來；它只藏在系統快取，要全盤掃描才找得到。\n';
const hasMother=()=>Object.values(FS.nodes).some(n=>n.type==='file'&&!n.v&&!FS.inBin(n)&&typeof n.text==='string'&&n.text.includes(MOTHER));
const infected=()=>Object.values(FS.nodes).filter(n=>n.type==='file'&&!n.v&&!FS.inBin(n)&&typeof n.text==='string'&&n.text.includes(SIG));
const active=()=>B().on;


/* ---- 致命版：篡改檔案內容、刪除關鍵系統程式 ---- */
const GL='█▓▒░╳§¤☒';
const garble=t=>t.replace(/[^\s]/g,c=>Math.random()<.75?GL[Math.floor(Math.random()*GL.length)]:c);
let origBytes=()=>Object.values(B().orig).reduce((a,o)=>a+o.text.length,0);
function tamperOne(){
 const o=B().orig;if(origBytes()>1500000)return false;
 const c=Object.values(FS.nodes).filter(n=>n.type==='file'&&!n.v&&!FS.inBin(n)&&typeof n.text==='string'&&n.text.length>0&&n.text.length<300000&&!n.text.includes(SIG)&&!o[n.id]);
 if(!c.length)return false;
 const n=c[Math.floor(Math.random()*c.length)];
 o[n.id]={name:n.name,text:n.text};
 n.text=garble(n.text)+'\n[BlueFish 已篡改此檔案]';
 n.m=Date.now();n.size=FS.byteLen?FS.byteLen(n.text):n.text.length;
 return true;
}
function brick(){
 const rem=S.removed=S.removed||[];
 (OS.CRIT_APPS||[]).forEach(id=>{if(OS.apps[id]&&!rem.includes(id))rem.push(id)});
 S.removedFiles=S.removedFiles||[];
 (OS.CRIT_FILES||[]).forEach(f=>{if(!S.removedFiles.includes(f.id))S.removedFiles.push(f.id)});
}
function restore(){
 const o=B().orig;let n=0;
 Object.keys(o).forEach(id=>{const f=FS.get(id);if(f&&typeof f.text==='string'){f.text=o[id].text;f.m=Date.now();f.size=FS.byteLen?FS.byteLen(f.text):f.text.length;n++}});
 B().orig={};FS.changed();OS.save();OS.emit('kiwe');
 return n;
}

/* 直接重新啟動：不問要不要儲存 */
async function forceRestart(){
 const W=OS.WM,orig=W&&W.anyDirty;
 if(W)W.anyDirty=()=>false;
 try{await OS.restart()}finally{if(W)W.anyDirty=orig}
}

/* 可以藏的地方：系統資料夾 + 根目錄下一個「系統快取」資料夾（只有全盤掃描掃得到） */
function spots(){
 const a=['desktop','pictures','downloads','documents','music','videos'].filter(id=>{const n=FS.get(id);return n&&n.type==='dir'&&!n.v&&!FS.inBin(n)});
 try{const d=FS.ensureDir('root','系統快取');if(d&&d.type==='dir')a.push(d.id)}catch(e){}
 return a;
}
function drop(parent,mother){
 try{return FS.create({parent,name:mother?MOTHER_NAME:NAMES[Math.floor(Math.random()*NAMES.length)],text:mother?motherBody():body(),unique:true,hide:true})}catch(e){return null} // hide：隱藏自己，檔案總管看不到，只有掃描找得到
}
function klog(m,t){const k=K();k.log=k.log||[];k.log.unshift({t:Date.now(),m,k:t||'info'});k.log.length=Math.min(k.log.length,100)}

/* 植入：複製 3 份、降級病毒庫、關閉即時防護 */
function plant(hard){
 if(B().on)return false;
 const sp=spots();if(!sp.length)return false;
 const first=sp.includes('desktop')?'desktop':sp[0];
 const rest=sp.filter(x=>x!==first).sort(()=>Math.random()-.5);
 const last=sp[sp.length-1]; // 最後一個通常是「系統快取」
 const picks=[...new Set([first,last,rest[0]])].filter(Boolean);
 picks.forEach(p=>drop(p));
 if(hard)drop(last,true); // 致命版一開始就有母體
 const k=K();k.dbVer=1;k.rt=false;k.dbUpdated=0;klog('病毒庫被竄改，即時防護被關閉','warn');
 B().on=true;B().hard=!!hard;B().since=Date.now();B().stage=hard?3:1;
 OS.save();OS.emit('kiwe');
 R.bvLeft=null;
 setTimeout(()=>{if(active())forceRestart()},1200); // 植入後自動重新開機一次，重開機後病毒才正式倒數運作
 return true;
}

/* 消滅 */
function checkWin(){
 if(!B().on||infected().length)return;
 const hardWas=B().hard,tn=Object.keys(B().orig).length;
 B().on=false;B().hard=false;B().stage=1;B().kills++;R.bvLeft=null;
 let fixed=0;
 if(hardWas){
  fixed=restore(); // 篡改的檔案自動還原
  S.removed=(S.removed||[]).filter(id=>!(OS.CRIT_APPS||[]).includes(id)); // 關鍵系統程式自動修復
  S.removedFiles=(S.removedFiles||[]).filter(id=>!(OS.CRIT_FILES||[]).some(f=>f.id===id));
  K().rt=true;K().dbVer=Math.max(K().dbVer||1,5);
  OS.emit('apps');OS.tbRender&&OS.tbRender();
 }
 klog('BlueFish 藍屏病毒已被消滅'+(hardWas?'，系統已恢復':''),'ok');OS.save();OS.emit('kiwe');
 if(R.state==='desktop'){
  OS.sfx&&OS.sfx('notify');
  OS.notify({app:'kiwe',title:'Kiwe 安全管家',body:'🎉 BlueFish 已被消滅！累計消滅 '+B().kills+' 次。'+(hardWas?'被篡改的 '+fixed+' 個檔案已還原，系統程式也已修復。':(tn?' 有 '+tn+' 個檔案被篡改，可到 Kiwe 工具箱修復。':''))});
  if(hardWas&&R.safe)setTimeout(()=>OS.confirm('電腦已經恢復正常。要現在重新啟動，回到正常模式嗎？',{title:'系統已恢復',ok:'重新啟動'}).then(y=>{if(y)OS.restart()}),1200);
 }
}
let t=0;OS.on('fs',()=>{clearTimeout(t);t=setTimeout(checkWin,300)});

/* 開機自動啟動：安全模式不載入 */
OS.hooks.start.push(()=>{
 R.bvLeft=null;R.bvWarned=false;
 if(!active())return;
 if(R.safe){
  if(B().hard){setTimeout(()=>{if(R.state==='desktop'&&R.safe&&active()&&OS.appInstalled('kiwe'))OS.open('kiwe')},2200)}
  else setTimeout(()=>{if(R.state==='desktop'&&R.safe&&active())OS.toast('安全模式：BlueFish 沒有啟動')},1500);
  return;
 }
 const stg=B().hard?3:(B().stage||1);
 R.bvLeft=B().hard?15:STAGE_T[stg]; // 開機後倒數：階段越高越短（致命版固定 15 秒）
 if(stg>=2){ // 長出母體
  if(!hasMother()){const sp=spots();drop(sp[sp.length-1],true)}
  if(!B().hard)setTimeout(()=>{if(active()&&!R.safe&&R.state==='desktop')OS.notify({app:'kiwe',title:'系統警告',body:'不明程式再次啟動，而且好像變強了（第 '+stg+' 階段）…'})},3500);
 }
 // 啟動時把缺少的副本補回來
 const n=infected().length;
 if(n&&n<3){const sp=spots();for(let i=n;i<3;i++)drop(sp[Math.floor(Math.random()*sp.length)])}
});

/* 每秒：倒數、偷偷複製、藍屏 */
OS.on('tick',()=>{
 if(!active()||R.safe||R.state!=='desktop'||R.bvLeft==null)return;
 R.bvLeft--;
 if(B().hard){
  if(R.bvLeft===11)OS.notify({app:'kiwe',title:'Kiwe 安全管家',body:'Kiwe 安全管家已停止回應。'});
  if(R.bvLeft===6)OS.notify({app:'settings',title:'系統警告',body:'系統檔案存取異常（0xBF15），請勿關閉電腦…'});
  if(R.bvLeft===3)OS.sfx&&OS.sfx('error');
 }
 if(R.bvLeft===8&&!R.bvWarned){R.bvWarned=true;OS.notify({app:'kiwe',title:'系統警告',body:'有不明的背景程式（svchost_fish.exe）正在大量使用資源…'})}
 if(R.bvLeft>0&&R.bvLeft%5===0){const n=infected().length;if(n&&n<5){const sp=spots();drop(sp[Math.floor(Math.random()*sp.length)])}}
 if(R.bvLeft>0&&R.bvLeft%3===0&&hasMother()&&infected().length<3){const sp=spots();drop(sp[Math.floor(Math.random()*sp.length)]);klog('病毒母體重新長出了副本','warn')} // 母體還在，副本清了也會再長
 if(R.bvLeft>0&&R.bvLeft%4===0&&(B().stage||1)>=3&&K().rt){K().rt=false;klog('即時防護又被 BlueFish 關閉了','warn');OS.emit('kiwe')} // 第 3 階段：一直關掉即時防護
 if(R.bvLeft<=0){
  if(!infected().length){checkWin();return}
  R.bvLeft=null;B().crashes++;
  if(B().hard){
   /* 突然整個篡改 + 刪除關鍵系統程式，再自動當機；重新開機後就被擋在復原環境 */
   for(let i=0;i<400&&tamperOne();i++);
   brick();FS.changed();OS.save();
   setTimeout(forceRestart,1200); // 不藍屏，直接重新啟動
   return;
  }
  const was=B().stage||1;B().stage=Math.min(3,was+1); // 每藍屏一次就長大一階
  if(B().stage>was)klog('BlueFish 進化到第 '+B().stage+' 階段','warn');
  OS.save();
  OS.bsod('BLUEFISH_VIRUS_DETECTED');
 }
});

const hardActive=()=>B().on&&B().hard&&!R.safe; // 一般模式下，致命版讓修復工具故障
const safeHard=()=>B().on&&B().hard&&!!R.safe;
OS.virus={plant,active,infected,restore,hardActive,kiweBroken:hardActive,safeHard,SIG,stats:()=>({kills:B().kills,crashes:B().crashes,tampered:Object.keys(B().orig).length,hard:B().hard,stage:B().stage||1,mother:hasMother()})};
})();
