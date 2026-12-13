/* 青魚電腦 — 終端機與復原環境命令提示字元的擴充指令 */
(function(){
'use strict';
const OS=window.OS,S=OS.S,FS=OS.FS,WM=OS.WM;
const rnd=n=>Math.floor(Math.random()*n);
const pick=l=>l[rnd(l.length)];
const need=(a,u)=>{if(!a.length)throw new Error('用法：'+u)};
const int=(v,min,max,u)=>{const n=Number(v);if(v===undefined||!Number.isInteger(n)||n<min||n>max)throw new Error('用法：'+u);return n};
const apply=()=>{OS.save();OS.applyAll()};

/* 兩邊都能用 */
const BASE={
 echo:a=>[a.join(' ')],
 date:()=>[OS.fmtDateLong(new Date())],
 time:()=>[OS.fmtTime(new Date(),true)],
 ver:()=>['QeneOS 版本 '+S.ver+'（網頁模擬）'],
 whoami:()=>[S.pcName.toLowerCase()+'\\'+S.name],
 hostname:()=>[S.pcName],
 systeminfo:()=>{const st=FS.stats();return ['主機名稱：'+S.pcName,'使用者：'+S.name,'作業系統：QeneOS '+S.ver,'邏輯處理器：'+(navigator.hardwareConcurrency||'未知'),'解析度：'+innerWidth+'×'+innerHeight,'磁碟使用量：'+OS.U.fmtSize(st.total)+'（'+st.files+' 個檔案）','網路：'+(OS.isOnline()?'已連線':'離線')]},
 ipconfig:()=>OS.isOnline()?['無線區域網路介面卡 Wi-Fi（模擬）','   IPv4 位址 . . . . : 192.168.1.23','   子網路遮罩 . . . : 255.255.255.0','   預設閘道 . . . . : 192.168.1.1']:['媒體狀態：已中斷連接'],
 cal:()=>{const d=new Date(),y=d.getFullYear(),m=d.getMonth(),o=[`      ${y} 年 ${m+1} 月`,' 日 一 二 三 四 五 六'];let row='   '.repeat(new Date(y,m,1).getDay());const n=new Date(y,m+1,0).getDate();for(let i=1;i<=n;i++){row+=String(i).padStart(3);if(new Date(y,m,i).getDay()===6||i===n){o.push(row);row=''}}return o},
 random:a=>{const lo=a.length>1?Number(a[0]):1,hi=Number(a[a.length-1]||100);if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<lo)throw new Error('用法：random [最小] 最大');return [String(Math.ceil(lo)+rnd(Math.floor(hi)-Math.ceil(lo)+1))]},
 dice:a=>{const n=a[0]===undefined?1:int(a[0],1,20,'dice [1-20]');const r=Array.from({length:n},()=>1+rnd(6));return ['擲出：'+r.join(' ')+(n>1?'（合計 '+r.reduce((x,y)=>x+y)+'）':'')]},
 coin:()=>[pick(['正面','反面'])],
 rps:a=>{const h=['剪刀','石頭','布'],i=h.indexOf(a[0]);if(i<0)throw new Error('用法：rps 剪刀|石頭|布');const c=rnd(3);return ['電腦出 '+h[c]+'：'+['平手','你贏了','你輸了'][(i-c+3)%3]]},
 '8ball':a=>{need(a,'8ball 你的問題');return [pick(['當然可以','很有機會','再想想看','現在還說不準','不太可能','不要比較好'])]},
 fortune:()=>[pick(['今天適合存檔。','大魚也是從小魚長大的。','先重新啟動看看。','休息一下，游一游再回來。','好運正在往你這邊游。'])],
 fishsay:a=>{const t=a.join(' ')||'咕嚕咕嚕';return [' < '+t+' >','    \\','      ><(((º>']},
 reverse:a=>{need(a,'reverse 文字');return [[...a.join(' ')].reverse().join('')]},
 upper:a=>{need(a,'upper 文字');return [a.join(' ').toUpperCase()]},
 lower:a=>{need(a,'lower 文字');return [a.join(' ').toLowerCase()]},
 len:a=>[String([...a.join(' ')].length)],
 base64:a=>{need(a.slice(1),'base64 encode|decode 文字');const t=a.slice(1).join(' ');if(a[0]==='encode'){let b='';new TextEncoder().encode(t).forEach(c=>b+=String.fromCharCode(c));return [btoa(b)]}if(a[0]==='decode'){try{return [new TextDecoder().decode(Uint8Array.from(atob(t),c=>c.charCodeAt(0)))]}catch(e){throw new Error('這不是有效的 Base64')}}throw new Error('用法：base64 encode|decode 文字')},
 bin:a=>{const n=int(a[0],0,1e15,'bin 整數');return ['二進位：'+n.toString(2),'十六進位：'+n.toString(16).toUpperCase()]}
};

/* 終端機專用 */
const text=async(ctx,p)=>{const n=ctx.resolve(p);if(!n||n.type!=='file'||n.kind!=='text')throw new Error('找不到文字檔：'+p);return String(await FS.readText(n.id)).split('\n')};
OS.termCmds=ctx=>{
 const lines=async(a,u)=>{need(a,u);return text(ctx,a[0])};
 return Object.assign({},BASE,{
  head:async a=>(await lines(a,'head 檔案 [行數]')).slice(0,Number(a[1])||10),
  tail:async a=>(await lines(a,'tail 檔案 [行數]')).slice(-(Number(a[1])||10)),
  sort:async a=>(await lines(a,'sort 檔案')).sort(OS.U.cmp),
  wc:async a=>{const l=await lines(a,'wc 檔案');return ['行數 '+l.length+'　字元數 '+[...l.join('\n')].length]},
  stat:a=>{need(a,'stat 名稱');const n=ctx.resolve(a[0]);if(!n)throw new Error('找不到：'+a[0]);return ['名稱：'+FS.shown(n),'類型：'+(n.type==='dir'?'資料夾':'檔案'),'大小：'+OS.U.fmtSize(n.size||0),'修改時間：'+new Date(n.m).toLocaleString('zh-TW'),'路徑：'+FS.path(n.id)]},
  df:()=>{const st=FS.stats();return ['檔案數：'+st.files,'已使用：'+OS.U.fmtSize(st.total)]},
  apps:()=>OS.installedApps().map(x=>x.id.padEnd(16)+x.name),
  tasklist:()=>['編號  程式            視窗',...WM.list.map((w,i)=>String(i+1).padEnd(6)+w.app.padEnd(16)+w.title)],
  taskkill:async a=>{need(a,'taskkill 編號或程式代號（用 tasklist 查看）');const k=a[0].toLowerCase();const l=/^\d+$/.test(k)?[WM.list[+k-1]].filter(Boolean):WM.list.filter(w=>w.app===k);if(!l.length)throw new Error('找不到執行中的項目：'+a[0]);for(const w of l.slice())await WM.close(w);return ['已送出結束要求。']},
  settings:a=>{OS.open('settings',a[0]?{page:a[0]}:{});return null},
  volume:a=>{if(!a.length)return ['目前音量：'+S.vol+(S.muted?'（靜音）':'')];S.vol=int(a[0],0,100,'volume 0-100');S.muted=false;apply();return ['音量已設為 '+S.vol]},
  mute:()=>{S.muted=!S.muted;apply();return [S.muted?'已靜音':'已取消靜音']},
  brightness:a=>{if(!a.length)return ['目前亮度：'+Math.round(S.bright*100)];const v=int(a[0],30,100,'brightness 30-100');S.bright=v/100;apply();return ['亮度已設為 '+v]},
  nightlight:()=>{S.nightOn=!S.nightOn;apply();return ['夜間光：'+(S.nightOn?'開':'關')]},
  beep:()=>{OS.tone(880,.2,.5);return null},
  notify:a=>{need(a,'notify 訊息');OS.notify({app:'terminal',title:'終端機',body:a.join(' ')});return ['已送出通知。']},
  timer:a=>{const s=int(a[0],1,3600,'timer 秒數(1-3600)');setTimeout(()=>{OS.sfx('notify');OS.notify({app:'terminal',title:'計時結束',body:s+' 秒到了'})},s*1000);return ['已開始 '+s+' 秒計時。']},
  guess:(()=>{let n=0,c=0;return a=>{if(!a.length){n=1+rnd(100);c=0;return ['我想好一個 1–100 的數字了，輸入 guess 數字 來猜。']}if(!n)return ['先輸入 guess 開始遊戲。'];const v=int(a[0],1,100,'guess 1-100');c++;if(v===n){n=0;return ['答對了！共猜了 '+c+' 次。']}return [v<n?'太小了':'太大了']}})()
 });
};
OS.termHelp=[
 '',
 '更多指令：',
 '  文字檔   head  tail  sort  wc  stat  df',
 '  系統     systeminfo  ipconfig  apps  tasklist  taskkill  settings',
 '  控制     volume  mute  brightness  nightlight  beep  notify  timer',
 '  工具     cal  random  base64  bin  len  upper  lower  reverse',
 '  趣味     dice  coin  rps  guess  8ball  fortune  fishsay'
];
OS.baseCmds=BASE;
})();
