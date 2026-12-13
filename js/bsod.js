/* 青魚電腦 — 哭臉藍屏 :(
   觸發時機：刪除關鍵系統程式／終端機輸入 bsod／設定 → 電源與睡眠 → 藍屏測試 */
(function(){
'use strict';
const OS=window.OS,{$,wait}=OS.U,R=OS.R;
const T=ms=>wait(R.fast?4:ms);

function ensure(){
 let el=document.getElementById('bsod');
 if(el)return el;
 el=document.createElement('div');el.id='bsod';el.className='scr';el.tabIndex=-1;
 el.setAttribute('role','alertdialog');el.setAttribute('aria-label','系統發生嚴重錯誤');
 $('#os').appendChild(el);
 return el;
}

OS.bsod=async(code='MANUALLY_INITIATED_CRASH')=>{
 if(OS.flow.busy||R.state!=='desktop')return false;
 OS.flow.busy=true;
 const hold=!!R.noAutoRestart; // 啟動設定：發生系統錯誤時停用自動重新啟動
 const el=ensure();
 el.innerHTML=`<div class="bsw"><div class="bsf" aria-hidden="true">:(</div>
  <p class="bsm">你的電腦發生問題，需要重新啟動。<br>我們正在收集一些錯誤資訊${hold?'。':'，接著會為你重新啟動。'}</p>
  <p class="bsp"><span>0</span>% 完成</p>
  <p class="bsc">停止代碼：<b></b><br>這是網頁模擬畫面，你的實際電腦沒有問題。</p></div>`;
 $('.bsc b',el).textContent=code;
 OS.closeAllPanels&&OS.closeAllPanels();
 R.state='bsod';OS.showScr('bsod');
 ['wins','desktop','taskbar'].forEach(i=>{$('#'+i).inert=true});
 OS.sfx('error');el.focus({preventScroll:true});
 try{
  await OS.WM.closeAll();OS.WM.resetDesks();R.notes=[];OS.clearToasts();R.session=false;
  OS.saveNow();await OS.FS.saveNow();
 }catch(e){console.error(e)}
 const pct=$('.bsp span',el);
 for(let p=0;p<100;){
  await T(250+Math.random()*350);
  p=Math.min(100,p+4+Math.floor(Math.random()*12));
  pct.textContent=p;
 }
 if(hold){
  $('.bsp',el).textContent='100% 完成　點一下畫面或按任意鍵重新啟動';
  await new Promise(done=>{
   const go=()=>{el.removeEventListener('pointerdown',go);el.removeEventListener('keydown',go);done()};
   el.addEventListener('pointerdown',go);el.addEventListener('keydown',go);
  });
 }else await T(1200);
 R.safe=null;R.noAutoRestart=false;
 OS.flow.busy=false;
 OS.boot('');
 return true;
};
})();
