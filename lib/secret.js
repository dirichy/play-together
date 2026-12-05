/* Hold to reveal a secret; only a normal release advances the caller's deal. */
(function(root){
  'use strict';
  function attach(container,{enabled,onReveal,onRelease,onCancel}){
    const doc=container.ownerDocument||document,win=doc.defaultView||window;
    let hold=null;
    function clear(){const previous=hold;hold=null;if(previous?.kind==='pointer'&&previous.button.hasPointerCapture?.(previous.id))previous.button.releasePointerCapture(previous.id);}
    function cancel(){if(!hold)return;clear();onCancel();}
    function start(event,kind){
      const button=event.target.closest('[data-hold-secret]');
      if(hold||!button||button.disabled||!enabled())return;
      if(kind==='pointer'&&(event.isPrimary===false||(event.button!==undefined&&event.button!==0)))return;
      if(kind==='key'&&(![' ','Enter'].includes(event.key)||event.repeat))return;
      event.preventDefault();hold={button,kind,id:kind==='pointer'?event.pointerId:event.key};
      if(kind==='pointer')button.setPointerCapture?.(event.pointerId);onReveal();
    }
    function release(event,kind){if(hold?.kind!==kind||hold.id!==(kind==='pointer'?event.pointerId:event.key))return;event.preventDefault();clear();onRelease();}
    container.addEventListener('pointerdown',event=>start(event,'pointer'));
    container.addEventListener('keydown',event=>start(event,'key'));
    doc.addEventListener('pointerup',event=>release(event,'pointer'));
    doc.addEventListener('keyup',event=>release(event,'key'));
    doc.addEventListener('pointercancel',event=>{if(hold?.kind==='pointer'&&hold.id===event.pointerId)cancel();});
    doc.addEventListener('pointermove',event=>{
      if(hold?.kind!=='pointer'||hold.id!==event.pointerId)return;
      const r=hold.button.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.left+r.width||event.clientY<r.top||event.clientY>r.top+r.height)cancel();
    });
    container.addEventListener('pointerout',event=>{if(hold?.kind==='pointer'&&event.target===hold.button&&!hold.button.contains(event.relatedTarget))cancel();});
    container.addEventListener('lostpointercapture',event=>{if(hold?.kind==='pointer'&&hold.id===event.pointerId)cancel();});
    container.addEventListener('focusout',cancel);
    container.addEventListener('contextmenu',event=>{if(event.target.closest('[data-hold-secret]'))event.preventDefault();});
    doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancel();});win.addEventListener('blur',cancel);win.addEventListener('pagehide',cancel);
    return {clear,cancel};
  }
  const api={attach};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PartySecret=api;
})(globalThis);
