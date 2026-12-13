/* 青魚電腦 — 青魚工具箱 */
(function(){
'use strict';
const OS=window.OS;
OS.register({id:'toolbox',name:'青魚工具箱',kw:'toolbox tools 工具箱 工具 計算 轉換 編碼 base64 json 密碼 顏色 計時 qene',
 g:'linear-gradient(145deg,#52e3d1,#0a5a52)',s:'<path d="M14.5 6.5a4 4 0 0 0-5 5L3.5 17.5a1.8 1.8 0 0 0 2.5 2.5l6-6a4 4 0 0 0 5-5l-2.5 2.5-2-.5-.5-2z"/>',
 w:620,h:680,minW:340,minH:420,single:true,
 create(win){
  const f=document.createElement('iframe');f.className='gmf';f.src='toolbox/index.html';f.title='青魚工具箱';
  f.setAttribute('allow','fullscreen; clipboard-write');
  win.body.appendChild(f);
  return {focusEl:()=>f,onFocus(){try{f.contentWindow.focus()}catch(e){}}};
 }
});
})();
