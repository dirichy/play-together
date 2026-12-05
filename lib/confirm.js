/* Reusable synchronous confirmation controller. Markup and styling belong to each game. */
(function(root){
  'use strict';
  function attach({dialog,title,message,accept,cancel}){
    if(!dialog||!title||!message||!accept||!cancel)throw new Error('确认弹窗缺少必要元素。');
    let pending=null;
    function dismiss(){pending=null;if(dialog.open)dialog.close();}
    cancel.addEventListener('click',dismiss);
    dialog.addEventListener('cancel',()=>{pending=null;});
    dialog.addEventListener('close',()=>{if(!dialog.open)pending=null;});
    accept.addEventListener('click',()=>{
      if(!dialog.open||!pending)return;
      const action=pending;pending=null;dialog.close();action();
    });
    function show(options){
      if(typeof options.onConfirm!=='function')throw new Error('确认操作需要回调函数。');
      dismiss();title.textContent=options.title;message.textContent=options.message;
      accept.textContent=options.confirmLabel||'确认';cancel.textContent=options.cancelLabel||'取消';
      pending=options.onConfirm;dialog.showModal();cancel.focus({preventScroll:true});
    }
    return {show,dismiss};
  }
  const api={attach};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PartyConfirm=api;
})(globalThis);
