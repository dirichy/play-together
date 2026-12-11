/* Normalized strokes survive resizing; interrupted gestures never commit. */
(function(root){
  'use strict';
  function attach(canvas,{strokes,canDraw,penOnly,onPen,color,onCommit}){
    const ctx=canvas.getContext('2d'),doc=canvas.ownerDocument,win=doc.defaultView;
    let active=null;
    function paintStroke(stroke){
      if(!stroke.points.length)return;
      ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';
      const w=canvas.clientWidth,h=canvas.clientHeight,first=stroke.points[0];
      ctx.beginPath();ctx.moveTo(first.x*w,first.y*h);
      for(const point of stroke.points.slice(1))ctx.lineTo(point.x*w,point.y*h);
      if(stroke.points.length===1){ctx.arc(first.x*w,first.y*h,2,0,Math.PI*2);ctx.fill();}else ctx.stroke();
    }
    function paint(){ctx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight);strokes().forEach(paintStroke);if(active)paintStroke(active);}
    function resize(){const ratio=win.devicePixelRatio||1;canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);paint();}
    function point(event){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))};}
    function cancel(){if(!active)return;const id=active.pointer;active=null;if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);paint();}
    function detectPen(event){
      if(event.pointerType!=='pen'||penOnly())return;
      onPen();
      if(active&&active.type!=='pen')cancel();
    }
    canvas.addEventListener('pointerover',detectPen);
    canvas.addEventListener('pointerdown',event=>{
      detectPen(event);
      if(penOnly()&&event.pointerType!=='pen')return;
      if(active||!canDraw()||event.isPrimary===false||event.button!==0)return;
      event.preventDefault();active={pointer:event.pointerId,type:event.pointerType,color:color(),points:[point(event)]};canvas.setPointerCapture(event.pointerId);paint();
    });
    canvas.addEventListener('pointermove',event=>{
      if(!active||active.pointer!==event.pointerId)return;
      event.preventDefault();active.points.push(point(event));paint();
    });
    canvas.addEventListener('pointerup',event=>{
      if(!active||active.pointer!==event.pointerId)return;
      event.preventDefault();const stroke={color:active.color,points:active.points};active=null;
      if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);onCommit(stroke);paint();
    });
    function cancelPointer(event){if(active?.pointer===event.pointerId)cancel();}
    canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);
    canvas.addEventListener('contextmenu',event=>event.preventDefault());
    const visibility=()=>{if(doc.hidden)cancel();};doc.addEventListener('visibilitychange',visibility);win.addEventListener('blur',cancel);win.addEventListener('pagehide',cancel);
    const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
    return {paint,cancel,destroy(){cancel();observer.disconnect();doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('blur',cancel);win.removeEventListener('pagehide',cancel);}};
  }
  root.PartyCanvas={attach};
})(globalThis);
