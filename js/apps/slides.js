/* 青魚電腦 — 青魚簡報（簡報編輯器，原創設計）
   檔案格式 .qslide：JSON {v,theme,slides:[{bg,notes,els:[…]}]}。可匯出網頁簡報／純文字大綱，或列印成 PDF。 */
(function(){
'use strict';
const OS=window.OS,{$,$$,esc}=OS.U,FS=OS.FS;
const W=960,H=540;
const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
const uid=()=>Math.random().toString(36).slice(2,9);
const ICON='<path d="M4 5h16v11H4zM12 16v4M8 20h8M8 11l2.500-2.500 2 2L16 8"/>';
const FONTS=[['','預設字型'],['"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif','正黑體'],['"PMingLiU","Songti TC","Noto Serif TC",serif','明體'],['"DFKai-SB","Kaiti TC",serif','楷體'],['Arial,Helvetica,sans-serif','Arial'],['Georgia,serif','Georgia'],['"Courier New",monospace','Courier New']];
const FFSET=new Set(FONTS.map(f=>f[0]));
const SIZES=[12,14,16,18,20,24,28,32,36,40,48,56,64,72,96,120];
const THEMES={
 tide:{n:'青魚潮汐',bg:'linear-gradient(135deg,#06242b,#0e5a66)',fg:'#e8f4f2',title:'#ffffff',ac:'#14a094'},
 clean:{n:'極簡白',bg:'#ffffff',fg:'#27363a',title:'#0b2a30',ac:'#14a094'},
 sunrise:{n:'日出',bg:'linear-gradient(135deg,#fff3e0,#ffd1a1)',fg:'#3b2a1a',title:'#8a3b00',ac:'#e8710a'},
 night:{n:'夜間',bg:'#14181f',fg:'#dfe5ee',title:'#ffffff',ac:'#7b9cff'},
 sakura:{n:'櫻花',bg:'#fff0f4',fg:'#4a2a35',title:'#c2185b',ac:'#e0577f'},
 forest:{n:'森林',bg:'#eaf4ea',fg:'#1f3b25',title:'#1e6b3a',ac:'#1e8e3e'}
};
const LAYOUTS=[['title','標題投影片'],['content','標題與內容'],['two','雙欄內容'],['section','章節標題'],['titleonly','僅標題'],['blank','空白']];
const BAR={t:'rect',x:68,y:122,w:84,h:6,r:3};
const TT={t:'text',role:'title',x:60,y:36,w:840,h:80,fs:40,b:1,va:'mid',text:'標題'};
const LAY={
 title:()=>[{t:'text',role:'title',x:80,y:150,w:800,h:140,fs:64,b:1,al:'center',va:'bot',text:'簡報標題'},{t:'rect',x:430,y:304,w:100,h:6,r:3},{t:'text',role:'body',x:80,y:326,w:800,h:70,fs:28,al:'center',text:'副標題或日期'}],
 content:()=>[TT,BAR,{t:'text',role:'body',x:60,y:150,w:840,h:350,fs:28,text:'• 重點一\n• 重點二\n• 重點三'}],
 two:()=>[TT,BAR,{t:'text',role:'body',x:60,y:150,w:410,h:350,fs:26,text:'• 左欄重點'},{t:'text',role:'body',x:490,y:150,w:410,h:350,fs:26,text:'• 右欄重點'}],
 section:()=>[{t:'rect',x:0,y:0,w:24,h:540},{t:'text',role:'title',x:90,y:190,w:780,h:120,fs:56,b:1,va:'bot',text:'章節標題'},{t:'text',role:'body',x:90,y:322,w:780,h:60,fs:26,text:'簡短說明'}],
 titleonly:()=>[TT,BAR],
 blank:()=>[]
};
const HEX=/^#[0-9a-f]{3,8}$/i;
const col=v=>typeof v==='string'&&HEX.test(v)?v:null;
const num=(v,d,a,b)=>{v=+v;return isFinite(v)?cl(v,a,b):d};
const safeImg=u=>{u=String(u||'').trim();return /^data:image\/(png|jpe?g|gif|webp|bmp);base64,[a-z0-9+/=\s]+$/i.test(u)||/^https?:\/\//i.test(u)?u:''};

function cleanEl(o){
 if(!o||typeof o!=='object')return null;
 const t=['text','rect','ellipse','img'].includes(o.t)?o.t:null;if(!t)return null;
 const shape=t==='rect'||t==='ellipse';
 const e={id:uid(),t,x:Math.round(num(o.x,0,-2000,3000)),y:Math.round(num(o.y,0,-2000,3000)),w:Math.round(num(o.w,100,10,3000)),h:Math.round(num(o.h,50,10,3000)),
  text:String(o.text==null?'':o.text).slice(0,20000),fs:num(o.fs,28,8,300),c:col(o.c),b:!!o.b,i:!!o.i,u:!!o.u,
  al:['left','center','right'].includes(o.al)?o.al:(shape?'center':'left'),va:['top','mid','bot'].includes(o.va)?o.va:(shape?'mid':'top'),
  ff:FFSET.has(o.ff)?o.ff:'',fill:col(o.fill),sc:col(o.sc),sw:num(o.sw,0,0,30),r:num(o.r,0,0,500),role:['title','body'].includes(o.role)?o.role:'',src:t==='img'?safeImg(o.src):''};
 if(t==='img'&&!e.src)return null;
 return e;
}
const mk=key=>(LAY[key]||LAY.blank)().map(cleanEl).filter(Boolean);
const newDeck=()=>({theme:'tide',slides:[{bg:null,notes:'',els:mk('title')}]});
function cleanDeck(o){
 const d={theme:o&&THEMES[o.theme]?o.theme:'tide',slides:[]};
 if(o&&Array.isArray(o.slides))o.slides.slice(0,200).forEach(s=>{
  if(!s||typeof s!=='object')return;
  d.slides.push({bg:col(s.bg),notes:String(s.notes||'').slice(0,5000),els:(Array.isArray(s.els)?s.els.slice(0,300):[]).map(cleanEl).filter(Boolean)});
 });
 if(!d.slides.length)return newDeck();
 return d;
}

/* ---------- 投影片轉 HTML（編輯、縮圖、播放、匯出共用） ---------- */
function elHtml(e,th){
 const pos=`left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;`;
 if(e.t==='img')return `<div class="qe qi" data-id="${e.id}" style="${pos}"><img src="${esc(e.src)}" alt="" draggable="false"></div>`;
 const shape=e.t!=='text';
 let st=pos+`font-size:${e.fs}px;color:${e.c||(shape?'#ffffff':e.role==='title'?th.title:th.fg)};text-align:${e.al};`;
 if(e.b)st+='font-weight:700;';if(e.i)st+='font-style:italic;';if(e.u)st+='text-decoration:underline;';
 if(e.ff)st+='font-family:'+esc(e.ff)+';';
 const fill=e.fill||(shape?th.ac:null);if(fill)st+=`background:${fill};`;
 if(e.t==='ellipse')st+='border-radius:50%;';else if(e.r)st+=`border-radius:${e.r}px;`;
 if(e.sw&&e.sc)st+=`border:${e.sw}px solid ${e.sc};`;
 st+='justify-content:'+(e.va==='mid'?'center':e.va==='bot'?'flex-end':'flex-start')+';';
 return `<div class="qe" data-id="${e.id}" style="${st}"><div class="qx">${esc(e.text)}</div></div>`;
}
const slideHtml=(s,th)=>`<div class="qsl" style="background:${s.bg||th.bg}">${s.els.map(e=>elHtml(e,th)).join('')}</div>`;

const SLCSS='.qsl{position:relative;width:960px;height:540px;overflow:hidden;font-family:"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif;text-align:left}'+
 '.qe{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;padding:8px 12px;line-height:1.3;overflow:hidden}.qe.qi{padding:0}.qe img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}'+
 '.qx{white-space:pre-wrap;word-break:break-word;outline:none;width:100%}';
const APPCSS=SLCSS+`
.qsr{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--win);position:relative}
.qsmain{flex:1;min-height:0;display:flex;margin-top:6px}
.qsthumbs{width:212px;flex:none;overflow:auto;padding:8px 8px 40px;border-right:1px solid var(--line);background:var(--surf);display:flex;flex-direction:column;gap:6px}
.qsth{display:flex;gap:6px;align-items:flex-start;padding:4px;border-radius:8px;border:2px solid transparent;cursor:var(--cur-hand,pointer)}
.qsth.on{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 12%,transparent)}
.qsth.dov{box-shadow:0 -3px 0 var(--ac)}
.qsn{font-size:11px;color:var(--mut);width:16px;text-align:right;padding-top:2px;flex:none}
.qsthp{width:168px;height:94.5px;position:relative;overflow:hidden;border-radius:4px;box-shadow:0 0 0 1px var(--line);flex:none;background:#fff}
.qsthi{position:absolute;left:0;top:0;transform-origin:0 0;transform:scale(.175);pointer-events:none}
.qscenter{flex:1;min-width:0;display:flex;flex-direction:column}
.qsdesk{flex:1;min-height:0;position:relative;overflow:hidden;background:var(--surf3,#e7eeee);display:flex;align-items:center;justify-content:center}
.qsw{position:relative;flex:none;box-shadow:0 2px 16px #0000004a}
.qsst{position:absolute;left:0;top:0;width:960px;height:540px;transform-origin:0 0;touch-action:none}
.qsst .qe:hover{outline:1px dashed #14a094aa}
.qsst .qx[contenteditable]{-webkit-user-select:text;user-select:text;cursor:text}
.qsbox{position:absolute;border:2px solid #14a094;pointer-events:none;box-sizing:border-box}
.qsh{position:absolute;background:#fff;border:2px solid #14a094;border-radius:3px;pointer-events:auto;box-sizing:border-box}
.qsg{position:absolute;background:#e8368f;display:none;pointer-events:none}
.qsnotes{height:78px;flex:none;border-top:1px solid var(--line);background:var(--surf);display:flex}
.qsnotes textarea{flex:1;resize:none;border:0;padding:8px 12px;background:transparent;color:var(--fg);font:inherit;font-size:13px;outline:none;-webkit-user-select:text;user-select:text}
.qstb .wsel{max-width:116px}.qstb .wb:disabled,.qstb .wsel:disabled{opacity:.4;pointer-events:none}
.qsplay{background:var(--ac);color:#fff;padding:0 12px}.qsplay:hover{background:var(--ac);filter:brightness(1.1)}
.qsbgc{position:absolute;left:0;top:0;width:0;height:0;opacity:0;pointer-events:none}
.qspres{position:fixed;inset:0;z-index:99990;background:#000;display:flex;align-items:center;justify-content:center;cursor:none;outline:none}
.qspres.mv{cursor:default}
.qspw{position:relative;overflow:hidden;flex:none}.qspi{position:absolute;left:0;top:0;transform-origin:0 0}
.qspbar{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;padding:6px 12px;border-radius:999px;background:#000b;color:#fff;font-size:14px;opacity:0;transition:opacity .2s}
.qspres.mv .qspbar{opacity:1}
.qspbar button{border:0;background:transparent;color:#fff;font-size:20px;width:34px;height:34px;border-radius:50%}.qspbar button:hover{background:#fff3}
@keyframes qsfd{from{opacity:0}to{opacity:1}}.qsfade{animation:qsfd .25s}
@media(max-width:700px){.qsthumbs{display:none}}`;

OS.register({id:'slides',name:'青魚簡報',kw:'slides powerpoint ppt presentation 簡報 投影片 簡報編輯 qslide 報告 發表',
 g:'linear-gradient(145deg,#ffa24a,#e0501f)',s:ICON,w:1040,h:700,minW:620,minH:420,
 key:a=>a&&a.id?a.id:null,
 create(win,args){
  if(!document.getElementById('qsl-css')){const st=document.createElement('style');st.id='qsl-css';st.textContent=APPCSS;document.head.appendChild(st)}
  const root=document.createElement('div');root.className='qsr';win.body.appendChild(root);
  let deck=newDeck(),cur=0,selId=null,editing=null,clip=null,scale=.5,pres=null;
  let doc={id:null,name:'未命名簡報.qslide',dirty:false};
  let undo=[],redo=[],lastKey='',lastT=0,thT=0,editAll=false;
  const th=()=>THEMES[deck.theme]||THEMES.tide;
  const sl=()=>deck.slides[cur];
  const find=id=>sl().els.find(e=>e.id===id);
  const selEl=()=>selId?find(selId)||null:null;
  const snap=()=>JSON.stringify({theme:deck.theme,slides:deck.slides,cur});
  const pushU=s=>{undo.push(s);if(undo.length>80)undo.shift();redo=[]};
  function restoreSnap(s){const o=JSON.parse(s);deck.theme=o.theme;deck.slides=o.slides;cur=cl(o.cur,0,deck.slides.length-1);selId=null;editing=null;renderAll()}
  function doUndo(){stopEdit();if(!undo.length)return;redo.push(snap());restoreSnap(undo.pop());setDirty(true)}
  function doRedo(){stopEdit();if(!redo.length)return;undo.push(snap());restoreSnap(redo.pop());setDirty(true)}
  function mut(fn,key){
   stopEdit();
   const now=Date.now();
   if(!(key&&key===lastKey&&now-lastT<1000))pushU(snap());
   lastKey=key||'';lastT=now;
   fn();setDirty(true);renderAll();
  }
  function setDirty(d){if(doc.dirty!==d){doc.dirty=d;title()}}
  function title(){win.setTitle((doc.dirty?'*':'')+doc.name+' - 青魚簡報');win.setDirty(doc.dirty)}

  /* ---------- 選單 ---------- */
  const layoutItems=fn=>LAYOUTS.map(([k,n])=>({label:n,fn:()=>fn(k)}));
  const themeItems=()=>Object.keys(THEMES).map(k=>({label:THEMES[k].n,radio:1,on:deck.theme===k,fn:()=>mut(()=>{deck.theme=k})}));
  const mb=OS.menubar(root,[
   {label:'檔案',items:()=>[
    {label:'新增簡報',kbd:'Ctrl+N',fn:()=>OS.open('slides',{fresh:1})},
    {label:'開啟…',ico:'folderplus',kbd:'Ctrl+O',fn:openDlg},{sep:1},
    {label:'儲存',ico:'save',kbd:'Ctrl+S',fn:()=>save(false)},
    {label:'另存新檔…',kbd:'Ctrl+Shift+S',fn:()=>save(true)},{sep:1},
    {label:'匯出為網頁簡報 (.html)…',fn:()=>exportAs('html')},
    {label:'匯出為純文字大綱 (.txt)…',fn:()=>exportAs('txt')},
    {label:'列印／存成 PDF…',kbd:'Ctrl+P',fn:doPrint},{sep:1},
    {label:'關閉',fn:()=>win.close()}]},
   {label:'編輯',items:()=>[
    {label:'復原',ico:'undo',kbd:'Ctrl+Z',fn:doUndo},{label:'重做',ico:'redo',kbd:'Ctrl+Y',fn:doRedo},{sep:1},
    {label:'剪下',ico:'cut',kbd:'Ctrl+X',dis:!selId,fn:()=>copyEl(true)},{label:'複製',ico:'copy',kbd:'Ctrl+C',dis:!selId,fn:()=>copyEl(false)},{label:'貼上',ico:'paste',kbd:'Ctrl+V',dis:!clip,fn:pasteEl},
    {label:'建立複本',kbd:'Ctrl+D',dis:!selId,fn:dupEl},{label:'刪除',kbd:'Del',dis:!selId,fn:delEl}]},
   {label:'插入',items:()=>[
    {label:'新投影片',kbd:'Ctrl+M',sub:()=>layoutItems(newSlide)},{sep:1},
    {label:'文字方塊',fn:addText},{label:'矩形',fn:()=>addShape('rect')},{label:'橢圓',fn:()=>addShape('ellipse')},{sep:1},
    {label:'圖片（從檔案總管）…',fn:insImgFs},{label:'圖片（從這台裝置）…',fn:insImgReal}]},
   {label:'投影片',items:()=>[
    {label:'複製投影片',fn:dupSlide},{label:'刪除投影片',danger:true,fn:delSlide},{sep:1},
    {label:'上移',dis:cur===0,fn:()=>moveSlide(cur,cur-1)},{label:'下移',dis:cur>=deck.slides.length-1,fn:()=>moveSlide(cur,cur+1)},{sep:1},
    {label:'變更版面配置',sub:()=>layoutItems(setLayout)},
    {label:'主題',sub:themeItems},
    {label:'背景顏色…',fn:pickBg},{label:'恢復主題背景',dis:!sl().bg,fn:()=>mut(()=>{sl().bg=null})}]},
   {label:'格式',items:()=>{const e=selEl(),tx=e&&e.t!=='img';return [
    {label:'項目符號',dis:!tx,fn:toggleBullet},
    {label:'垂直對齊',dis:!tx,sub:()=>[['top','靠上'],['mid','置中'],['bot','靠下']].map(([k,n])=>({label:n,radio:1,on:e&&e.va===k,fn:()=>setProp({va:k})}))},
    {label:'外框',dis:!tx,sub:()=>[[0,'無'],[2,'細'],[5,'粗']].map(([k,n])=>({label:n,radio:1,on:e&&e.sw===k,fn:()=>setProp(k?{sw:k,sc:e.sc||'#ffffff'}:{sw:0})}))},
    {label:'圓角',dis:!e||e.t==='ellipse',sub:()=>[0,12,24,48].map(k=>({label:k?k+' px':'直角',radio:1,on:e&&e.r===k,fn:()=>setProp({r:k})}))},
    {label:'清除填色',dis:!e||e.t==='img',fn:()=>setProp({fill:e&&e.t==='text'?null:'#00000000'})},{sep:1},
    {label:'移到最上層',dis:!e,fn:()=>zOrder('front')},{label:'上移一層',dis:!e,fn:()=>zOrder('up')},{label:'下移一層',dis:!e,fn:()=>zOrder('down')},{label:'移到最下層',dis:!e,fn:()=>zOrder('back')},{sep:1},
    {label:'水平置中',dis:!e,fn:()=>{setProp({x:Math.round((W-e.w)/2)})}},{label:'垂直置中',dis:!e,fn:()=>{setProp({y:Math.round((H-e.h)/2)})}}]}},
   {label:'播放',items:()=>[
    {label:'從頭開始',kbd:'F5',fn:()=>present(0)},{label:'從目前投影片開始',kbd:'Shift+F5',fn:()=>present(cur)}]}
  ]);

  /* ---------- 工具列 ---------- */
  const BT=(c,t,h,x)=>`<button type="button" class="wb${x?' '+x:''}" data-c="${c}" title="${t}" aria-label="${t}">${h}</button>`;
  const li=d=>`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${d}</svg>`;
  root.insertAdjacentHTML('beforeend',`
   <div class="wrtb qstb" role="toolbar" aria-label="簡報工具列">
    ${BT('newslide','新投影片 (Ctrl+M)','＋ 投影片')}${BT('newmenu','選擇版面配置','▾')}
    <span class="wsep"></span>
    ${BT('text','文字方塊',li('<path d="M5 6h14M12 6v13M9 19h6"/>'))}${BT('rect','矩形',li('<rect x="4" y="6" width="16" height="12" rx="2"/>'))}${BT('ellipse','橢圓',li('<ellipse cx="12" cy="12" rx="8" ry="6"/>'))}${BT('img','插入圖片',li('<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="M5 18l5-5 3 3 2-2 4 4"/>'))}
    <span class="wsep"></span>
    <select class="wsel q-font" data-sel aria-label="字型" title="字型">${FONTS.map(([v,n])=>`<option value="${esc(v)}">${n}</option>`).join('')}</select>
    <select class="wsel q-size" data-sel aria-label="字級" title="字級"><option value="">字級</option>${SIZES.map(n=>`<option value="${n}">${n}</option>`).join('')}</select>
    ${BT('bold','粗體','<b>B</b>','q-b')}${BT('italic','斜體','<i>I</i>','q-i')}${BT('underline','底線','<u>U</u>','q-u')}
    <label class="wb wcol" title="文字顏色"><span class="wcl" style="color:#d93025">A</span><i class="wcb q-cb" style="background:#d93025"></i><input type="color" class="q-fg" value="#d93025" aria-label="文字顏色"></label>
    <label class="wb wcol" title="填色"><span class="wcl wcl2">▮</span><i class="wcb q-fb" style="background:#14a094"></i><input type="color" class="q-fill" value="#14a094" aria-label="填色"></label>
    <span class="wsep"></span>
    ${BT('left','靠左',li('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),'q-al')}${BT('center','置中',li('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),'q-al')}${BT('right','靠右',li('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),'q-al')}
    ${BT('bullet','項目符號',li('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.500" cy="6" r="1" fill="currentColor"/><circle cx="4.500" cy="12" r="1" fill="currentColor"/><circle cx="4.500" cy="18" r="1" fill="currentColor"/>'))}
    <span class="wsep"></span>
    ${BT('front','移到最上層',li('<path d="M12 5v14M6 11l6-6 6 6"/>'))}${BT('back','移到最下層',li('<path d="M12 5v14M6 13l6 6 6-6"/>'))}${BT('del','刪除物件 (Del)',li('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'))}
    <span style="flex:1"></span>
    ${BT('theme','主題','🎨 主題')}${BT('play','從頭播放 (F5)','▶ 播放','qsplay')}
   </div>
   <div class="qsmain">
    <div class="qsthumbs" role="listbox" aria-label="投影片"></div>
    <div class="qscenter">
     <div class="qsdesk"><div class="qsw"><div class="qsst"></div></div></div>
     <div class="qsnotes"><textarea placeholder="在這裡輸入這張投影片的講者備註…" aria-label="講者備註" spellcheck="false"></textarea></div>
    </div>
   </div>
   <div class="wrst"><span class="qss1"></span><span class="qss2"></span></div>
   <input type="color" class="qsbgc" aria-hidden="true" tabindex="-1">`);
  const tb=$('.qstb',root),thumbs=$('.qsthumbs',root),desk=$('.qsdesk',root),wrap=$('.qsw',root),stage=$('.qsst',root),notes=$('.qsnotes textarea',root);
  const bgc=$('.qsbgc',root);

  /* ---------- 繪製 ---------- */
  function fit(){
   const w=desk.clientWidth,h=desk.clientHeight;if(w<60||h<60)return;
   scale=cl(Math.min((w-36)/W,(h-36)/H),.2,2.5);
   wrap.style.width=Math.round(W*scale)+'px';wrap.style.height=Math.round(H*scale)+'px';
   stage.style.transform=`scale(${scale})`;drawBox();status();
  }
  function renderStage(){
   stage.innerHTML=slideHtml(sl(),th())+'<div class="qsg" data-g="x"></div><div class="qsg" data-g="y"></div>';
   if(selId&&!find(selId))selId=null;
   drawBox();
  }
  function drawBox(){
   $$('.qsbox',stage).forEach(n=>n.remove());
   const e=selEl();if(!e)return;
   const hs=Math.max(8,11/scale),b=document.createElement('div');b.className='qsbox';
   b.style.cssText=`left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;border-width:${Math.max(1.5,2/scale)}px`;
   if(!editing){
    const pts={nw:[0,0],n:[50,0],ne:[100,0],e:[100,50],se:[100,100],s:[50,100],sw:[0,100],w:[0,50]};
    const cur2={nw:'nwse',se:'nwse',ne:'nesw',sw:'nesw',n:'ns',s:'ns',e:'ew',w:'ew'};
    b.innerHTML=Object.keys(pts).map(d=>`<div class="qsh" data-d="${d}" style="width:${hs}px;height:${hs}px;left:calc(${pts[d][0]}% - ${hs/2}px);top:calc(${pts[d][1]}% - ${hs/2}px);cursor:${cur2[d]}-resize"></div>`).join('');
   }
   stage.appendChild(b);
  }
  const thumbHtml=(s,i)=>`<div class="qsth${i===cur?' on':''}" data-i="${i}" draggable="true" role="option" aria-selected="${i===cur}"><span class="qsn">${i+1}</span><div class="qsthp"><div class="qsthi">${slideHtml(s,th())}</div></div></div>`;
  function renderThumbs(){
   thumbs.innerHTML=deck.slides.map(thumbHtml).join('');
   const on=$('.qsth.on',thumbs);if(on)on.scrollIntoView({block:'nearest'});
  }
  function updThumb(i){
   const t=$(`.qsth[data-i="${i}"] .qsthi`,thumbs);if(t&&deck.slides[i])t.innerHTML=slideHtml(deck.slides[i],th());
  }
  function status(){
   $('.qss1',root).textContent=`第 ${cur+1} / ${deck.slides.length} 張`;
   $('.qss2',root).textContent=`主題：${th().n}　縮放 ${Math.round(scale*100)}%`;
  }
  function updateTb(){
   const e=selEl(),tx=e&&e.t!=='img';
   $$('[data-sel]',tb).forEach(x=>x.disabled=!tx);
   ['bold','italic','underline','left','center','right','bullet','front','back','del'].forEach(c=>{const b=$(`.wb[data-c="${c}"]`,tb);if(b)b.disabled=c==='del'||c==='front'||c==='back'?!e:!tx});
   if(tx){
    $('.q-font',tb).value=FFSET.has(e.ff)?e.ff:'';$('.q-size',tb).value=SIZES.includes(Math.round(e.fs))?String(Math.round(e.fs)):'';
    $('.q-b',tb).classList.toggle('on',!!e.b);$('.q-i',tb).classList.toggle('on',!!e.i);$('.q-u',tb).classList.toggle('on',!!e.u);
    $$('.q-al',tb).forEach(b=>b.classList.toggle('on',b.dataset.c===e.al));
    const fg=e.c||(e.t==='text'?(e.role==='title'?th().title:th().fg):'#ffffff');
    $('.q-fg',tb).value=/^#[0-9a-f]{6}$/i.test(fg)?fg:'#000000';$('.q-cb',tb).style.background=fg;
    const fl=e.fill&&e.fill!=='#00000000'?e.fill:(e.t==='text'?'transparent':th().ac);
    $('.q-fb',tb).style.background=fl;if(/^#[0-9a-f]{6}$/i.test(fl))$('.q-fill',tb).value=fl;
   }
  }
  function renderAll(){renderThumbs();renderStage();updateTb();status();if(notes.value!==sl().notes)notes.value=sl().notes}
  function goTo(i){
   stopEdit();i=cl(i,0,deck.slides.length-1);
   if(i!==cur||!stage.firstChild){cur=i;selId=null;}
   $$('.qsth',thumbs).forEach(t=>{const on=+t.dataset.i===cur;t.classList.toggle('on',on);t.setAttribute('aria-selected',on)});
   const on=$('.qsth.on',thumbs);if(on)on.scrollIntoView({block:'nearest'});
   renderStage();updateTb();status();notes.value=sl().notes;
  }

  /* ---------- 物件操作 ---------- */
  function setProp(p,key){if(!selId)return;mut(()=>{const e=selEl();if(e)Object.assign(e,p)},key)}
  function addEl(o,edit){
   const e=cleanEl(o);if(!e)return;
   mut(()=>{sl().els.push(e);selId=e.id});
   if(edit){editAll=true;startEdit(e.id)}
  }
  const off=()=>20*(sl().els.length%6);
  function addText(){addEl({t:'text',x:300+off(),y:220+off(),w:360,h:80,text:'輸入文字',fs:32},true)}
  function addShape(t){addEl({t,x:360+off(),y:190+off(),w:240,h:160,fs:28,r:t==='rect'?16:0})}
  function delEl(){if(!selId)return;mut(()=>{sl().els=sl().els.filter(e=>e.id!==selId);selId=null})}
  function copyEl(cut){const e=selEl();if(!e)return;clip=JSON.parse(JSON.stringify(e));if(cut)delEl()}
  function pasteEl(){if(!clip)return;const o=Object.assign({},clip);o.x+=24;o.y+=24;clip=Object.assign({},o);addEl(o)}
  function dupEl(){const e=selEl();if(!e)return;const o=Object.assign({},e);o.x+=24;o.y+=24;addEl(o)}
  function zOrder(k){
   const e=selEl();if(!e)return;
   mut(()=>{const a=sl().els,i=a.indexOf(e);a.splice(i,1);
    if(k==='front')a.push(e);else if(k==='back')a.unshift(e);else a.splice(cl(i+(k==='up'?1:-1),0,a.length),0,e)});
  }
  function toggleBullet(){
   const e=selEl();if(!e||e.t==='img')return;
   const lines=e.text.split('\n'),all=lines.length&&lines.every(l=>/^•\s?/.test(l));
   setProp({text:lines.map(l=>all?l.replace(/^•\s?/,''):'• '+l.replace(/^•\s?/,'')).join('\n')});
  }
  async function pickBg(){
   bgc.value=/^#[0-9a-f]{6}$/i.test(sl().bg||'')?sl().bg:'#ffffff';
   bgc.style.pointerEvents='auto';
   bgc.oninput=()=>mut(()=>{sl().bg=bgc.value},'bg');
   try{bgc.showPicker?bgc.showPicker():bgc.click()}catch(e){bgc.click()}
   setTimeout(()=>{bgc.style.pointerEvents='none'},300);
  }

  /* ---------- 文字編輯 ---------- */
  function startEdit(id){
   const e=find(id);if(!e||e.t==='img')return;
   stopEdit();selId=id;renderStage();updateTb();
   const x=$(`.qe[data-id="${id}"] .qx`,stage);if(!x)return;
   x.contentEditable='plaintext-only';if(x.contentEditable!=='plaintext-only')x.contentEditable='true';
   x.parentElement.style.overflow='visible';
   editing={id,before:snap()};drawBox();
   x.focus();
   const r=document.createRange();r.selectNodeContents(x);if(!editAll)r.collapse(false);editAll=false;
   const s=getSelection();s.removeAllRanges();s.addRange(r);
   x.addEventListener('input',()=>{const t=find(id);if(t){t.text=x.innerText.replace(/\n$/,'');clearTimeout(thT);thT=setTimeout(()=>updThumb(cur),150)}});
   x.addEventListener('blur',()=>{if(editing&&editing.id===id)stopEdit()});
  }
  function stopEdit(){
   if(!editing)return;
   const {id,before}=editing;editing=null;
   const x=$(`.qe[data-id="${id}"] .qx`,stage),e=find(id);
   if(x&&e)e.text=x.innerText.replace(/\n$/,'');
   if(snap()!==before){pushU(before);setDirty(true)}
   if(!win.closing){renderStage();updThumb(cur);updateTb()}
  }

  /* ---------- 拖曳移動與縮放 ---------- */
  let drag=null;
  const lx=ev=>(ev.clientX-stage.getBoundingClientRect().left)/scale;
  const ly=ev=>(ev.clientY-stage.getBoundingClientRect().top)/scale;
  stage.addEventListener('pointerdown',ev=>{
   if(ev.button!==0)return;
   const h=ev.target.closest('.qsh'),el=ev.target.closest('.qe');
   if(editing){if(el&&el.dataset.id===editing.id&&!h)return;stopEdit()}
   if(h&&selId){startDrag('rs',h.dataset.d,ev);return}
   if(el){selId=el.dataset.id;renderStage();updateTb();startDrag('mv',null,ev);ev.preventDefault()}
   else if(selId){selId=null;renderStage();updateTb()}
  });
  stage.addEventListener('dblclick',ev=>{
   const el=ev.target.closest('.qe');
   if(el){startEdit(el.dataset.id);return}
   if(ev.target.closest('.qsh'))return;
   addEl({t:'text',x:Math.round(lx(ev)-150),y:Math.round(ly(ev)-30),w:300,h:60,text:'輸入文字',fs:32},true);
  });
  function startDrag(kind,dir,ev){
   const e=selEl();if(!e)return;
   drag={kind,dir,sx:lx(ev),sy:ly(ev),o:{x:e.x,y:e.y,w:e.w,h:e.h},snap:snap(),moved:false};
   addEventListener('pointermove',dragMove);addEventListener('pointerup',dragEnd);addEventListener('pointercancel',dragEnd);
  }
  function guide(g,v){const n=$(`.qsg[data-g="${g}"]`,stage);if(!n)return;if(v==null){n.style.display='none';return}
   n.style.display='block';const t=Math.max(1,1.5/scale);
   if(g==='x')n.style.cssText=`display:block;left:${v-t/2}px;top:0;width:${t}px;height:${H}px`;else n.style.cssText=`display:block;top:${v-t/2}px;left:0;height:${t}px;width:${W}px`;
  }
  function dragMove(ev){
   if(!drag)return;const e=selEl();if(!e)return;
   const dx=lx(ev)-drag.sx,dy=ly(ev)-drag.sy,o=drag.o;
   if(!drag.moved&&Math.hypot(dx,dy)*scale<3)return;
   drag.moved=true;
   if(drag.kind==='mv'){
    let nx=o.x+dx,ny=o.y+dy,gx=null,gy=null;const T=6/scale;
    for(const [d,v] of [[0,0],[e.w/2,W/2],[e.w,W]])if(Math.abs(nx+d-v)<T){nx=v-d;gx=v;break}
    for(const [d,v] of [[0,0],[e.h/2,H/2],[e.h,H]])if(Math.abs(ny+d-v)<T){ny=v-d;gy=v;break}
    e.x=Math.round(nx);e.y=Math.round(ny);guide('x',gx);guide('y',gy);
   }else{
    const d=drag.dir;let x=o.x,y=o.y,w=o.w,h=o.h;
    if(d.includes('e'))w=o.w+dx;if(d.includes('s'))h=o.h+dy;
    if(d.includes('w')){w=o.w-dx;x=o.x+dx}if(d.includes('n')){h=o.h-dy;y=o.y+dy}
    if(d.length===2&&(e.t==='img'||ev.shiftKey)){
     const r=o.w/o.h;if(Math.abs(w-o.w)>=Math.abs((h-o.h)*r))h=w/r;else w=h*r;
     if(d.includes('w'))x=o.x+o.w-w;if(d.includes('n'))y=o.y+o.h-h;
    }
    if(w<20){if(d.includes('w'))x=o.x+o.w-20;w=20}
    if(h<20){if(d.includes('n'))y=o.y+o.h-20;h=20}
    e.x=Math.round(x);e.y=Math.round(y);e.w=Math.round(w);e.h=Math.round(h);
   }
   const n=$(`.qe[data-id="${e.id}"]`,stage);
   if(n){n.style.left=e.x+'px';n.style.top=e.y+'px';n.style.width=e.w+'px';n.style.height=e.h+'px'}
   drawBox();
  }
  function dragEnd(){
   removeEventListener('pointermove',dragMove);removeEventListener('pointerup',dragEnd);removeEventListener('pointercancel',dragEnd);
   guide('x');guide('y');
   if(drag&&drag.moved){pushU(drag.snap);setDirty(true);updThumb(cur)}
   drag=null;
  }

  /* ---------- 投影片操作 ---------- */
  function newSlide(layout){
   mut(()=>{deck.slides.splice(cur+1,0,{bg:null,notes:'',els:mk(layout||'content')});cur++;selId=null});
  }
  function dupSlide(){mut(()=>{const c=JSON.parse(JSON.stringify(sl()));c.els.forEach(e=>e.id=uid());deck.slides.splice(cur+1,0,c);cur++;selId=null})}
  function delSlide(){
   mut(()=>{if(deck.slides.length>1){deck.slides.splice(cur,1);cur=Math.min(cur,deck.slides.length-1)}else deck.slides[0]={bg:null,notes:'',els:[]};selId=null});
  }
  function moveSlide(a,b){
   if(b<0||b>=deck.slides.length||a===b)return;
   mut(()=>{const [s]=deck.slides.splice(a,1);deck.slides.splice(b,0,s);cur=b;selId=null});
  }
  function setLayout(key){
   mut(()=>{
    const used=new Set();
    mk(key).forEach(L=>{
     const m=L.role?sl().els.find(e=>e.role===L.role&&!used.has(e.id)):null;
     if(m){used.add(m.id);Object.assign(m,{x:L.x,y:L.y,w:L.w,h:L.h,fs:L.fs,b:L.b,al:L.al,va:L.va})}
     else{sl().els.push(L);used.add(L.id)}
    });
   });
  }
  thumbs.addEventListener('click',ev=>{const t=ev.target.closest('.qsth');if(t)goTo(+t.dataset.i)});
  thumbs.addEventListener('contextmenu',ev=>{
   ev.preventDefault();const t=ev.target.closest('.qsth');if(t)goTo(+t.dataset.i);
   OS.menu([{label:'新投影片',sub:()=>layoutItems(newSlide)},{label:'複製投影片',fn:dupSlide},{label:'刪除投影片',danger:true,fn:delSlide},{sep:1},
    {label:'上移',dis:cur===0,fn:()=>moveSlide(cur,cur-1)},{label:'下移',dis:cur>=deck.slides.length-1,fn:()=>moveSlide(cur,cur+1)},{sep:1},{label:'從這裡開始播放',fn:()=>present(cur)}],ev.clientX,ev.clientY);
  });
  let dragFrom=-1;
  thumbs.addEventListener('dragstart',ev=>{const t=ev.target.closest('.qsth');if(!t)return;dragFrom=+t.dataset.i;ev.dataTransfer.effectAllowed='move';try{ev.dataTransfer.setData('text/plain','qslide')}catch(e){}});
  thumbs.addEventListener('dragover',ev=>{if(dragFrom<0)return;ev.preventDefault();$$('.qsth.dov',thumbs).forEach(x=>x.classList.remove('dov'));const t=ev.target.closest('.qsth');if(t)t.classList.add('dov')});
  thumbs.addEventListener('dragleave',ev=>{if(!thumbs.contains(ev.relatedTarget))$$('.qsth.dov',thumbs).forEach(x=>x.classList.remove('dov'))});
  thumbs.addEventListener('drop',ev=>{
   ev.preventDefault();const t=ev.target.closest('.qsth');$$('.qsth.dov',thumbs).forEach(x=>x.classList.remove('dov'));
   const to=t?+t.dataset.i:deck.slides.length-1;const from=dragFrom;dragFrom=-1;if(from>=0)moveSlide(from,to);
  });
  thumbs.addEventListener('dragend',()=>{dragFrom=-1;$$('.qsth.dov',thumbs).forEach(x=>x.classList.remove('dov'))});
  notes.addEventListener('input',()=>{sl().notes=notes.value.slice(0,5000);setDirty(true)});

  /* ---------- 工具列事件 ---------- */
  const ACT={
   newslide:()=>newSlide('content'),
   newmenu:b=>OS.menuAt(b,layoutItems(newSlide)),
   text:addText,rect:()=>addShape('rect'),ellipse:()=>addShape('ellipse'),
   img:b=>OS.menuAt(b,[{label:'從檔案總管…',fn:insImgFs},{label:'從這台裝置…',fn:insImgReal}]),
   bold:()=>{const e=selEl();if(e)setProp({b:!e.b})},italic:()=>{const e=selEl();if(e)setProp({i:!e.i})},underline:()=>{const e=selEl();if(e)setProp({u:!e.u})},
   left:()=>setProp({al:'left'}),center:()=>setProp({al:'center'}),right:()=>setProp({al:'right'}),
   bullet:toggleBullet,front:()=>zOrder('front'),back:()=>zOrder('back'),del:delEl,
   theme:b=>OS.menuAt(b,themeItems(),{right:1}),play:()=>present(0)
  };
  tb.addEventListener('click',ev=>{const b=ev.target.closest('.wb[data-c]');if(b&&!b.disabled&&ACT[b.dataset.c])ACT[b.dataset.c](b)});
  $('.q-font',tb).addEventListener('change',ev=>setProp({ff:ev.target.value}));
  $('.q-size',tb).addEventListener('change',ev=>{if(ev.target.value)setProp({fs:+ev.target.value})});
  $('.q-fg',tb).addEventListener('input',ev=>setProp({c:ev.target.value},'c'));
  $('.q-fill',tb).addEventListener('input',ev=>setProp({fill:ev.target.value},'fill'));

  /* ---------- 圖片 ---------- */
  function readImg(f){
   if(f.size>12e6){OS.toast('圖片太大（上限 12 MB）');return}
   const fr=new FileReader();
   fr.onload=()=>{
    if(win.closing)return;const u=String(fr.result);if(!safeImg(u)){OS.toast('不支援的圖片格式');return}
    const im=new Image();
    im.onload=()=>{
     let w=im.naturalWidth||400,h=im.naturalHeight||300,src=u;const M=1600;
     if(w>M||h>M){const k=M/Math.max(w,h),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);src=c.toDataURL(/png|gif|webp/.test(f.type)?'image/png':'image/jpeg',.9);w=c.width;h=c.height}
     const k=Math.min(600/w,400/h,1),ww=Math.round(w*k),hh=Math.round(h*k);
     addEl({t:'img',src,x:Math.round((W-ww)/2),y:Math.round((H-hh)/2),w:ww,h:hh});
    };
    im.onerror=()=>OS.toast('無法讀取圖片');im.src=u;
   };
   fr.onerror=()=>OS.toast('無法讀取圖片');fr.readAsDataURL(f);
  }
  async function insImgFs(){
   const r=await OS.fileDialog({parent:win,mode:'open',kinds:['image'],start:'pictures',title:'插入圖片'});
   if(!r||!r.id||win.closing)return;
   const b=await FS.getBlob(r.id);if(!b){OS.toast('找不到圖片');return}
   readImg(new File([b],FS.get(r.id).name,{type:b.type||'image/png'}));
  }
  function insImgReal(){
   const i=document.createElement('input');i.type='file';i.accept='image/png,image/jpeg,image/gif,image/webp';
   i.onchange=()=>{if(i.files&&i.files[0])readImg(i.files[0])};i.click();
  }

  /* ---------- 播放 ---------- */
  function present(from){
   if(pres)return;stopEdit();
   const host=document.getElementById('os')||document.body;
   const ov=document.createElement('div');ov.className='qspres';ov.tabIndex=-1;
   ov.innerHTML='<div class="qspw"><div class="qspi"></div></div><div class="qspbar"><button type="button" data-a="prev" aria-label="上一張">‹</button><span class="qspc"></span><button type="button" data-a="next" aria-label="下一張">›</button><button type="button" data-a="exit" aria-label="結束播放">✕</button></div>';
   host.appendChild(ov);
   let i=cl(from,0,deck.slides.length-1),k=1,hideT=0;
   const pw=$('.qspw',ov),pi=$('.qspi',ov);
   const fitP=()=>{k=Math.min(ov.clientWidth/W,ov.clientHeight/H)||1;pw.style.width=Math.round(W*k)+'px';pw.style.height=Math.round(H*k)+'px';pi.style.transform=`scale(${k})`};
   const show=n=>{i=cl(n,0,deck.slides.length-1);pi.innerHTML=slideHtml(deck.slides[i],th());pi.classList.remove('qsfade');void pi.offsetWidth;pi.classList.add('qsfade');$('.qspc',ov).textContent=(i+1)+' / '+deck.slides.length};
   function exit(){
    if(!pres)return;pres=null;
    document.removeEventListener('keydown',onKey,true);removeEventListener('resize',fitP);document.removeEventListener('fullscreenchange',onFs);
    clearTimeout(hideT);
    if(document.fullscreenElement===ov){try{document.exitFullscreen()}catch(e){}}
    ov.remove();goTo(i);
   }
   function onFs(){if(!document.fullscreenElement&&pres)exit()}
   function onKey(ev){
    const k2=ev.key;
    if(k2==='Escape'){exit()}
    else if(['ArrowRight','ArrowDown','PageDown',' ','Enter','n','N'].includes(k2))show(i+1);
    else if(['ArrowLeft','ArrowUp','PageUp','Backspace','p','P'].includes(k2))show(i-1);
    else if(k2==='Home')show(0);else if(k2==='End')show(deck.slides.length-1);
    else return;
    ev.preventDefault();ev.stopPropagation();
   }
   ov.addEventListener('click',ev=>{const b=ev.target.closest('button[data-a]');if(b){const a=b.dataset.a;if(a==='exit')exit();else show(i+(a==='next'?1:-1));return}show(i+1)});
   ov.addEventListener('contextmenu',ev=>{ev.preventDefault();show(i-1)});
   ov.addEventListener('pointermove',()=>{ov.classList.add('mv');clearTimeout(hideT);hideT=setTimeout(()=>ov.classList.remove('mv'),2200)});
   document.addEventListener('keydown',onKey,true);addEventListener('resize',fitP);document.addEventListener('fullscreenchange',onFs);
   pres={exit};
   try{const p=ov.requestFullscreen&&ov.requestFullscreen();if(p&&p.catch)p.catch(()=>{})}catch(e){}
   fitP();show(i);ov.focus({preventScroll:true});
  }

  /* ---------- 檔案 ---------- */
  const serialize=()=>JSON.stringify({v:1,theme:deck.theme,slides:deck.slides});
  async function load(id){
   const n=FS.get(id);if(!n||n.type!=='file')return false;
   const t=await FS.readText(id);if(win.closing)return false;
   let d=null;
   if(String(t||'').trim()){try{d=cleanDeck(JSON.parse(t))}catch(e){await win.alert('這個檔案不是有效的青魚簡報。',{title:'青魚簡報',kind:'err'});return false}}
   deck=d||newDeck();cur=0;selId=null;undo=[];redo=[];
   doc={id,name:n.name,dirty:false};win.dk=id;
   title();renderAll();return true;
  }
  const WMfind=id=>OS.WM.list.find(w=>w.app==='slides'&&w.dk===id&&!w.closing);
  async function openDlg(){
   if(!await askSave())return;
   const r=await OS.fileDialog({parent:win,mode:'open',kinds:['slide'],start:doc.id&&FS.get(doc.id)?FS.get(doc.id).p:'documents',title:'開啟簡報'});
   if(r&&r.id){const ex=WMfind(r.id);if(ex&&ex!==win){OS.WM.focus(ex);return}await load(r.id)}
  }
  async function save(as){
   stopEdit();
   let n=doc.id?FS.get(doc.id):null;if(n&&FS.inBin(n))n=null;
   if(!as&&n&&n.type==='file'){FS.writeText(n.id,serialize());doc.name=n.name;setDirty(false);title();OS.toast('已儲存');return true}
   const r=await OS.fileDialog({parent:win,mode:'save',kinds:['slide'],defExt:'qslide',name:n?n.name:doc.name,start:n?n.p:'documents'});
   if(!r)return false;
   try{
    let id=r.id;
    if(id)FS.writeText(id,serialize());else id=FS.create({parent:r.dir,name:r.name,text:serialize(),kind:'slide'}).id;
    doc={id,name:FS.get(id).name,dirty:false};win.dk=id;title();
    OS.toast('已儲存「'+doc.name+'」');return true;
   }catch(e){await win.alert(e.message||'無法儲存檔案。',{title:'青魚簡報',kind:'err'});return false}
  }
  const baseName=()=>doc.name.replace(/\.[^.]+$/,'');
  function htmlPage(){
   const t=th();
   const secs=deck.slides.map(s=>`<section class="s">${slideHtml(s,t)}</section>`).join('');
   const js='var S=[].slice.call(document.querySelectorAll(".s")),i=Math.max(0,Math.min(S.length-1,(parseInt(location.hash.slice(1))||1)-1));'+
    'function fit(){var k=Math.min(innerWidth/960,innerHeight/540);S.forEach(function(s){s.style.transform="translate(-50%,-50%) scale("+k+")"})}'+
    'function go(n){i=Math.max(0,Math.min(S.length-1,n));S.forEach(function(s,j){s.className="s"+(j===i?" on":"")});try{history.replaceState(null,"","#"+(i+1))}catch(e){}}'+
    'addEventListener("resize",fit);fit();go(i);'+
    'addEventListener("keydown",function(e){var k=e.key;if(k==="ArrowRight"||k==="ArrowDown"||k==="PageDown"||k===" "||k==="Enter")go(i+1);else if(k==="ArrowLeft"||k==="ArrowUp"||k==="PageUp"||k==="Backspace")go(i-1);else if(k==="Home")go(0);else if(k==="End")go(S.length-1);else if(k==="f"||k==="F"){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()}else return;e.preventDefault()});'+
    'addEventListener("click",function(e){go(e.clientX<innerWidth/3?i-1:i+1)});'+
    'var tx=0;addEventListener("touchstart",function(e){tx=e.changedTouches[0].clientX},{passive:true});addEventListener("touchend",function(e){var d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>40)go(d<0?i+1:i-1)},{passive:true});';
   return `<!DOCTYPE html><html lang="zh-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(baseName())}</title><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}.s{display:none;position:absolute;left:50%;top:50%;width:960px;height:540px}.s.on{display:block}${SLCSS}</style></head><body>${secs}<script>${js}<\/script></body></html>`;
  }
  function outline(){
   return deck.slides.map((s,i)=>{
    const tx=s.els.filter(e=>e.t!=='img'&&e.text.trim()).sort((a,b)=>(a.role==='title'?-1:0)-(b.role==='title'?-1:0)||a.y-b.y||a.x-b.x);
    return `【第 ${i+1} 張】\n`+tx.map(e=>e.text.trim()).join('\n')+(s.notes.trim()?`\n（備註）${s.notes.trim()}`:'');
   }).join('\n\n');
  }
  async function exportAs(kind){
   stopEdit();
   const r=await OS.fileDialog({parent:win,mode:'save',kinds:['text'],defExt:kind,name:baseName()+'.'+kind,start:'documents',title:kind==='html'?'匯出為網頁簡報':'匯出為純文字大綱'});
   if(!r)return;
   const body=kind==='html'?htmlPage():outline();
   try{
    if(r.id)FS.writeText(r.id,body);else FS.create({parent:r.dir,name:r.name,text:body,kind:'text'});
    OS.toast('已匯出「'+r.name+'」');
   }catch(e){await win.alert(e.message||'無法匯出。',{title:'青魚簡報',kind:'err'})}
  }
  function doPrint(){
   stopEdit();
   const t=th();
   const css='@page{size:960px 540px;margin:0}html,body{margin:0;background:#fff}.pg{width:960px;height:540px;overflow:hidden;position:relative;page-break-after:always;break-after:page}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}'+SLCSS;
   const page=`<!DOCTYPE html><html lang="zh-TW"><head><meta charset="utf-8"><title>${esc(baseName())}</title><style>${css}</style></head><body>${deck.slides.map(s=>`<div class="pg">${slideHtml(s,t)}</div>`).join('')}</body></html>`;
   const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';f.setAttribute('aria-hidden','true');
   document.body.appendChild(f);
   try{const d=f.contentWindow.document;d.open();d.write(page);d.close();setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){OS.toast('無法開啟列印')}setTimeout(()=>f.remove(),2000)},400)}
   catch(e){f.remove();OS.toast('無法開啟列印')}
  }
  async function askSave(){
   if(!doc.dirty)return true;
   const r=await win.dialog({title:'青魚簡報',body:`<p class="dmsg">要儲存對「${esc(doc.name)}」所做的變更嗎？</p>`,buttons:[{id:'save',label:'儲存',primary:true},{id:'no',label:'不儲存'},{id:'cancel',label:'取消'}]});
   if(r==='save')return await save(false);
   return r==='no';
  }

  /* ---------- 鍵盤 ---------- */
  win.key(e=>{
   const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
   if(ctrl&&k==='s'){e.preventDefault();save(e.shiftKey);return}
   if(ctrl&&k==='o'){e.preventDefault();openDlg();return}
   if(ctrl&&k==='n'&&!e.shiftKey){e.preventDefault();OS.open('slides',{fresh:1});return}
   if(ctrl&&k==='p'){e.preventDefault();doPrint();return}
   if(e.key==='F5'){e.preventDefault();present(e.shiftKey?cur:0);return}
   if(editing){if(e.key==='Escape'){e.preventDefault();stopEdit()}return}
   const t=e.target;if(t&&(t.tagName==='TEXTAREA'||t.tagName==='INPUT'||t.tagName==='SELECT'))return;
   if(ctrl&&k==='z'){e.preventDefault();e.shiftKey?doRedo():doUndo()}
   else if(ctrl&&k==='y'){e.preventDefault();doRedo()}
   else if(ctrl&&k==='m'){e.preventDefault();newSlide('content')}
   else if(ctrl&&k==='d'){e.preventDefault();dupEl()}
   else if(ctrl&&k==='c'){if(selId){e.preventDefault();copyEl(false)}}
   else if(ctrl&&k==='x'){if(selId){e.preventDefault();copyEl(true)}}
   else if(ctrl&&k==='v'){if(clip){e.preventDefault();pasteEl()}}
   else if(e.key==='Delete'||e.key==='Backspace'){if(selId){e.preventDefault();delEl()}else if(e.key==='Delete'){e.preventDefault();delSlide()}}
   else if(e.key==='Enter'&&selId){e.preventDefault();startEdit(selId)}
   else if(e.key==='Escape'){if(selId){selId=null;renderStage();updateTb()}}
   else if(e.key.startsWith('Arrow')){
    const el=selEl();
    if(el){e.preventDefault();const s=e.shiftKey?10:1,d={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];setProp({x:el.x+d[0],y:el.y+d[1]},'nudge')}
    else{e.preventDefault();goTo(cur+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1))}
   }
   else if(e.key==='PageUp'){e.preventDefault();goTo(cur-1)}
   else if(e.key==='PageDown'){e.preventDefault();goTo(cur+1)}
  });

  const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!win.closing)fit()}):null;
  if(ro)ro.observe(desk);else addEventListener('resize',fit);
  title();renderAll();requestAnimationFrame(fit);
  if(args&&args.id&&FS.get(args.id))load(args.id);
  return {
   focusEl:()=>stage,
   isDirty:()=>doc.dirty,
   canClose:async()=>{if(pres)pres.exit();mb.close();const ok=await askSave();if(ok&&ro)ro.disconnect();return ok},
   onArgs(a){if(a&&a.id&&!doc.dirty&&a.id!==doc.id)load(a.id)}
  };
 }
});
})();
