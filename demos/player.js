/* Static, in-browser walkthrough player. Rewind rebuilds isolated frames and replays actions. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s),scenarios=window.PartyDemoScenarios,menu=$('#playback-menu');
  let scenario=null,pages={},active=null,controller=null,playing=true,busy=false,shown=-1,completed=-1,finished=false,restore=false,wakes=[];
  const aborted=()=>new DOMException('演示已切换','AbortError');
  function wake(){for(const resolve of wakes.splice(0))resolve();}
  function update(){
    $('#toggle').textContent=finished?'再看一遍':'继续播放';
    $('#toggle').disabled=busy;$('#previous').disabled=busy||shown<=0;$('#next').disabled=busy||shown>=scenario.steps.length-1;
    $('#restart').disabled=busy;$('#chapter').disabled=busy;
    $('#progress').textContent=shown<0?'':`${shown+1} / ${scenario.steps.length}`;
    if(shown>=0)$('#chapter').value=String(shown);
  }
  function assertCurrent(signal){if(signal.aborted)throw aborted();}
  function actor(id){if(!pages[id])throw new Error('找不到演示设备：'+id);active=id;for(const [key,page] of Object.entries(pages))page.classList.toggle('active',key===id);$('#device').textContent=scenario.devices[id].label;$('#pointer').hidden=true;}
  function createContext(signal,fast=false){
    function guard(){assertCurrent(signal);}
    async function ready(){
      guard();while(!fast&&!playing){await new Promise(resolve=>{wakes.push(resolve);signal.addEventListener('abort',resolve,{once:true});});guard();}
    }
    async function wait(ms){
      guard();if(fast)return;
      let left=ms;
      while(left>0){await ready();const span=Math.min(80,left/Number($('#speed').value)),start=performance.now();await new Promise(resolve=>setTimeout(resolve,span));guard();if(playing)left-=(performance.now()-start)*Number($('#speed').value);}
    }
    function readingTime(text){return Math.min(10000,Math.max(3000,Array.from(text.trim()).length*170));}
    async function readScreen(){
      const page=doc(),dialog=page.querySelector('dialog[open]');
      const text=dialog?.textContent||page.querySelector('.question-text')?.textContent||'';
      if(text)await wait(readingTime(text));
    }
    const doc=()=>pages[active].contentDocument;
    function node(selector){guard();const result=doc().querySelector(selector);if(!result)throw new Error(`当前界面找不到 ${selector}`);return result;}
    function check(selector,predicate,message){const target=node(selector);if(!predicate(target))throw new Error(message);}
    function point(target,x,y,holding=false){
      if(fast)return;
      const r=target.getBoundingClientRect(),marker=$('#pointer');marker.style.left=`${x??r.left+r.width/2}px`;marker.style.top=`${y??r.top+r.height/2}px`;marker.classList.toggle('holding',holding);marker.hidden=false;
    }
    async function aim(selector){await ready();const target=node(selector);target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});point(target);await wait(650);return target;}
    function pointer(target,type,x,y){const win=pages[active].contentWindow;target.dispatchEvent(new win.PointerEvent(type,{bubbles:true,cancelable:true,pointerId:701,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y}));}
    return {
      actor:id=>{guard();actor(id);},node,check,wait,
      read:text=>wait(readingTime(text)),
      view:selector=>{node(selector).scrollIntoView({block:'start',behavior:'instant'});},
      value:selector=>{const target=node(selector);return 'value' in target?target.value:target.textContent;},
      async open(id,url){guard();await openFrame(id,url,signal);guard();actor(id);},
      async click(selector){const target=await aim(selector);guard();if(target.disabled)throw new Error(`演示按钮不可用：${selector}`);target.click();await wait(950);await readScreen();},
      async input(selector,value){const target=await aim(selector);guard();target.value=value;const win=pages[active].contentWindow;target.dispatchEvent(new win.Event('input',{bubbles:true}));target.dispatchEvent(new win.Event('change',{bubbles:true}));await wait(450);},
      async submit(selector){await ready();guard();const form=node(selector);const target=form.querySelector('[type="submit"]')||form;target.scrollIntoView({block:'center',behavior:'instant'});point(target);await wait(650);guard();form.requestSubmit();await wait(1100);await readScreen();},
      async hold(selector,secretSelector,expected){
        const button=await aim(selector),r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        point(button,x,y,true);pointer(button,'pointerdown',x,y);
        check(secretSelector,n=>n.textContent===expected,'显示的秘密与剧本不一致');
        await wait(Math.max(3200,expected.length*250));guard();pointer(doc(),'pointerup',x,y);$('#pointer').hidden=true;await wait(1300);
      },
      async draw(points){
        const canvas=await aim('#drawing'),r=canvas.getBoundingClientRect();
        const mapped=points.map(([x,y])=>[r.left+x*r.width,r.top+y*r.height]);
        pointer(canvas,'pointerdown',...mapped[0]);
        for(const p of mapped){await ready();point(canvas,...p,true);pointer(canvas,'pointermove',...p);await wait(80);}
        guard();pointer(canvas,'pointerup',...mapped.at(-1));$('#pointer').hidden=true;await wait(850);
      }
    };
  }
  async function openFrame(id,url,signal){
    assertCurrent(signal);
    const address=new URL(url,window.location.href),response=await fetch(address,{signal,cache:'no-cache'});
    if(!response.ok)throw new Error('演示页面载入失败');
    const html=await response.text();assertCurrent(signal);
    const parsed=new DOMParser().parseFromString(html,'text/html');
    const sources=[...parsed.querySelectorAll('script[src]')].map(node=>new URL(node.getAttribute('src'),address).href).filter(src=>!new URL(src).pathname.endsWith('/demos/frame.js'));
    for(const script of parsed.querySelectorAll('script'))script.remove();
    const base=parsed.createElement('base');base.href=address.href;parsed.head.prepend(base);
    const config={...scenario.devices[id],url:address.href};
    const boot=parsed.createElement('script');
    const json=value=>JSON.stringify(value).replace(/</g,'\\u003c');
    boot.textContent=`try { (${window.PartyDemoFrame.install.toString()})(${json(config)}); window.partyDemoInstalled=true; } catch(error) { window.frameElement.partyDemoError='隔离初始化失败'; }`;
    parsed.head.appendChild(boot);
    const loader=parsed.createElement('script');
    loader.textContent=`if(window.partyDemoInstalled){const files=${json(sources)};files.forEach((src,index)=>{const script=document.createElement('script');script.async=false;script.src=src;script.onerror=()=>{window.frameElement.partyDemoError='游戏资源载入失败';};if(index===files.length-1)script.onload=()=>{window.frameElement.partyDemoReady=true;};document.head.appendChild(script);});}`;
    parsed.body.appendChild(loader);
    return new Promise((resolve,reject)=>{
      assertCurrent(signal);
      const previous=pages[id],frame=document.createElement('iframe');
      frame.title=scenario.devices[id].label;frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
      pages[id]=frame;previous?.remove();$('#frames').appendChild(frame);
      let timer;
      const abort=()=>{clearTimeout(timer);reject(aborted());};signal.addEventListener('abort',abort,{once:true});
      frame.addEventListener('load',()=>{
        clearTimeout(timer);signal.removeEventListener('abort',abort);
        try{
          assertCurrent(signal);
          if(frame.partyDemoError||!frame.partyDemoReady)throw new Error(frame.partyDemoError||'演示初始化未完成');
          if(!frame.contentWindow?.document.querySelector('main'))throw new Error('游戏页面未能载入');
          if(!Object.getOwnPropertyDescriptor(frame.contentWindow,'localStorage')?.value)throw new Error('临时数据隔离未生效');
          resolve();
        }catch(error){reject(error);}
      },{once:true});
      timer=setTimeout(()=>{signal.removeEventListener('abort',abort);reject(new Error('载入超时，请检查网络后重播'));},15000);
      frame.srcdoc='<!doctype html>'+parsed.documentElement.outerHTML;
    });
  }
  function caption(index){
    shown=index;const step=scenario.steps[index],text=window.PartyDemoNarration[scenario.captionGame]?.[step.id];
    if(!text)throw new Error(`剧本缺少步骤 ${step.id} 的旁白`);
    $('#step-title').textContent=text.title;$('#caption').textContent=text.narration;update();
  }
  async function seek(target,autoplay){
    controller?.abort();wake();controller=new AbortController();const signal=controller.signal;
    if(autoplay&&menu.open)menu.close();
    playing=autoplay;busy=true;finished=false;restore=false;completed=-1;shown=-1;
    $('#loading').hidden=false;$('#loading').textContent=target<0?'正在准备演示…':'正在回到这一步…';$('#notice').classList.remove('error');
    $('#notice').textContent='演示使用临时数据，不会改动你的游戏存档。切到后台会暂停。';update();
    for(const frame of Object.values(pages))frame.remove();pages={};active=null;
    try{
      for(const [id,device] of Object.entries(scenario.devices)){await openFrame(id,device.url,signal);}
      assertCurrent(signal);actor(Object.keys(scenario.devices)[0]);
      const fast=createContext(signal,true);
      for(let i=0;i<=target;i++){await scenario.steps[i].run(fast);assertCurrent(signal);completed=i;}
      assertCurrent(signal);busy=false;$('#loading').hidden=true;
      if(target>=0)caption(target);
      if(target===scenario.steps.length-1){finished=true;playing=false;$('#notice').textContent='这一局演示完成。可以回看步骤，或点“自己玩”开始游戏。';update();return;}
      if(document.hidden){pause();return;}
      if(autoplay)await run(signal);
      else {restore=true;update();}
    }catch(error){fail(error,signal);}
  }
  async function run(signal){
    const context=createContext(signal);
    try{
      for(let i=completed+1;i<scenario.steps.length;i++){
        await context.wait(0); // Check cancellation before touching a chapter.
        while(!playing){await context.wait(1);}assertCurrent(signal);caption(i);
        await context.read($('#caption').textContent);
        await scenario.steps[i].run(context);assertCurrent(signal);completed=i;
        await context.wait(3200);
      }
      assertCurrent(signal);finished=true;playing=false;$('#pointer').hidden=true;
      $('#notice').textContent='这一局演示完成。可以回看步骤，或点“自己玩”开始游戏。';update();
    }catch(error){fail(error,signal);}
  }
  function fail(error,signal){
    if(signal.aborted||error.name==='AbortError')return;
    controller.abort();wake();playing=false;busy=false;restore=true;$('#loading').hidden=true;$('#pointer').hidden=true;
    console.error('Walkthrough failed',scenario.captionGame,scenario.steps[shown]?.id,error);
    $('#notice').textContent='这一段演示暂时无法继续，请点重播重试，也可以直接自己玩。你的游戏存档不受影响。';$('#notice').classList.add('error');update();if(!menu.open)menu.showModal();
  }
  function choose(id){
    const selected=scenarios[id]?id:'fakeartist';scenario=scenarios[selected];$('#game').value=selected;
    $('#play-game').href=scenario.url;
    $('#chapter').replaceChildren(...scenario.steps.map((step,i)=>{const option=document.createElement('option');option.value=i;option.textContent=window.PartyDemoNarration[scenario.captionGame][step.id].title;return option;}));
    const url=new URL(window.location.href);url.searchParams.set('game',selected);history.replaceState(null,'',url);seek(-1,true);
  }
  $('#game').addEventListener('change',event=>choose(event.target.value));
  $('#restart').addEventListener('click',()=>seek(-1,true));
  $('#previous').addEventListener('click',()=>seek(Math.max(0,shown-1),false));
  $('#next').addEventListener('click',()=>seek(Math.min(scenario.steps.length-1,shown+1),false));
  $('#chapter').addEventListener('change',event=>seek(Number(event.target.value),false));
  function pause(rebuild=true){
    if(rebuild||busy){controller?.abort();wake();restore=true;busy=false;$('#loading').hidden=true;}
    playing=false;$('#pointer').hidden=true;
    $('#notice').textContent=restore?'已暂停，继续时会重演当前步骤。':'已暂停，阅读后点击继续播放。';update();
  }
  function showMenu(){pause();if(!menu.open){menu.showModal();$('#toggle').focus({preventScroll:true});}}
  document.addEventListener('click',event=>{
    if(menu.open&&event.target!==menu&&menu.contains(event.target))return;
    event.preventDefault();event.stopImmediatePropagation();showMenu();
  },true);
  document.addEventListener('contextmenu',event=>{if(!menu.contains(event.target)){event.preventDefault();showMenu();}});
  document.addEventListener('keydown',event=>{
    if(!menu.open&&[' ','Enter','Escape'].includes(event.key)){event.preventDefault();showMenu();}
  });
  menu.addEventListener('cancel',event=>{event.preventDefault();});
  $('#toggle').addEventListener('click',()=>{
    if(finished){seek(-1,true);return;}
    if(restore){seek(completed,true);return;}
    menu.close();playing=true;wake();update();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!finished){pause(true);if(!menu.open)menu.showModal();}});
  window.addEventListener('pagehide',()=>{controller?.abort();wake();});
  choose(new URLSearchParams(window.location.search).get('game'));
})();
