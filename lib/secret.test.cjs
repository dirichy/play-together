const test=require('node:test'),assert=require('node:assert/strict'),S=require('./secret.js');
function fixture(){
  function target(){const handlers={};return {addEventListener(type,fn){(handlers[type]||=[]).push(fn);},fire(type,data={}){const event={target:button,preventDefault(){},...data};for(const fn of handlers[type]||[])fn(event);}};}
  const doc=target(),win=target(),container=target();doc.defaultView=win;container.ownerDocument=doc;
  let capture=false,enabled=true;const calls=[];
  const button={closest:()=>button,contains:other=>other===button,getBoundingClientRect:()=>({left:0,top:0,width:100,height:50}),setPointerCapture(){capture=true;},hasPointerCapture:()=>capture,releasePointerCapture(){capture=false;}};
  const control=S.attach(container,{enabled:()=>enabled,onReveal:()=>calls.push('reveal'),onRelease:()=>calls.push('release'),onCancel:()=>calls.push('cancel')});
  return {doc,win,container,button,calls,control,disable(){enabled=false;},press(extra={}){container.fire('pointerdown',{pointerId:1,button:0,isPrimary:true,...extra});},release(){doc.fire('pointerup',{pointerId:1});}};
}
test('a normal release advances exactly once; keys repeat and unrelated pointers do not advance',()=>{
  const f=fixture();f.press();f.doc.fire('pointerup',{pointerId:2});f.release();f.release();assert.deepEqual(f.calls,['reveal','release']);
  f.container.fire('keydown',{key:' ',repeat:false});f.container.fire('keydown',{key:' ',repeat:true});f.doc.fire('keyup',{key:' '});assert.deepEqual(f.calls,['reveal','release','reveal','release']);
  f.disable();f.press();assert.equal(f.calls.length,4);
});
test('leaving, cancelling, focus loss or backgrounding hides without passing the secret',()=>{
  for(const interrupt of [f=>f.doc.fire('pointermove',{pointerId:1,clientX:101,clientY:20}),f=>f.doc.fire('pointercancel',{pointerId:1}),f=>f.container.fire('lostpointercapture',{pointerId:1}),f=>f.container.fire('focusout'),f=>f.win.fire('blur'),f=>f.win.fire('pagehide'),f=>{f.doc.hidden=true;f.doc.fire('visibilitychange');},f=>f.container.fire('pointerout',{relatedTarget:null})]){
    const f=fixture();f.press();interrupt(f);f.release();assert.deepEqual(f.calls,['reveal','cancel']);
  }
});
