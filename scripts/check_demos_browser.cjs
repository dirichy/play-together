const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const base=(process.argv[2]||'http://127.0.0.1:8765').replace(/\/$/,''),cdp=(process.argv[3]||'http://127.0.0.1:9229').replace(/\/$/,'');
 const version=await(await fetch(cdp+'/json/version')).json(),browser=new WebSocket(version.webSocketDebuggerUrl);
 await new Promise(r=>browser.addEventListener('open',r,{once:true}));let browserId=0;const browserPending=new Map();
 browser.addEventListener('message',({data})=>{const msg=JSON.parse(data);if(msg.id){const p=browserPending.get(msg.id);browserPending.delete(msg.id);msg.error?p.reject(msg.error):p.resolve(msg.result);}});
 const browserCall=(method,params={})=>new Promise((resolve,reject)=>{const n=++browserId;browserPending.set(n,{resolve,reject});browser.send(JSON.stringify({id:n,method,params}));});
 const {browserContextId}=await browserCall('Target.createBrowserContext');
 const {targetId}=await browserCall('Target.createTarget',{url:'about:blank',browserContextId});
 const targets=await(await fetch(cdp+'/json')).json(),ws=new WebSocket(targets.find(t=>t.id===targetId).webSocketDebuggerUrl);
 await new Promise(r=>ws.addEventListener('open',r,{once:true}));let id=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',({data})=>{const msg=JSON.parse(data);if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(msg.error):p.resolve(msg.result);}else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails);});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async expression=>{for(let i=0;i<1800;i++){if(await ev(expression))return;await new Promise(r=>setTimeout(r,40));}throw Error('Timeout '+expression+'\n'+await ev(`document.querySelector('#notice')?.textContent`));};
 const click=s=>ev(`document.querySelector(${JSON.stringify(s)}).click()`);
 const pick=(s,value)=>ev(`document.querySelector(${JSON.stringify(s)}).value=${JSON.stringify(String(value))};document.querySelector(${JSON.stringify(s)}).dispatchEvent(new Event('change',{bubbles:true}))`);
 await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call('Page.navigate',{url:base+'/'});await wait(`!!document.querySelector('main')`);
 await ev(`localStorage.setItem('demo-sentinel','preserve');localStorage.setItem('fakeartist-players',JSON.stringify({names:['原玩家1','原玩家2','原玩家3','原玩家4'],colors:['green','orange','blue','pink']}));window.__demoBefore=JSON.stringify({...localStorage})`);
 const before=await ev(`window.__demoBefore`);
 await call('Page.navigate',{url:base+'/demos/'});await wait(`!!document.querySelector('#chapter option')&&!document.querySelector('#toggle').disabled`);assert.equal(await ev(`document.querySelector('#playback-menu').open`),false);await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:195,y:160,id:1}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await ev(`document.querySelector('#playback-menu').open`),true);
 for(const game of ['fakeartist','topten','decrypto','codenames']){
  if(game!=='fakeartist'){await pick('#game',game);await wait(`!document.querySelector('#toggle').disabled`);await click('.shield');}
  const last=await ev(`document.querySelector('#chapter').options.length-1`);await pick('#chapter',last);await wait(`document.querySelector('#loading').hidden&&!document.querySelector('#chapter').disabled`);
  const notice=await ev(`document.querySelector('#notice').textContent`);assert.equal(await ev(`document.querySelector('#notice').classList.contains('error')`),false,game+': '+notice);assert.ok(notice.includes('演示完成'),game+': '+notice);
  assert.equal(await ev(`JSON.stringify({...localStorage})`),before,'live game storage changed');
  const result=await ev(`(()=>{const f=document.querySelector('iframe.active');return f.contentDocument.querySelector('main').textContent})()`);
  console.log('PASS '+game+': '+result.slice(0,70));
  const png=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(require('node:path').join(require('node:os').tmpdir(),'demo-'+game+'.png'),Buffer.from(png.data,'base64'));
  await click('#previous');await wait(`document.querySelector('#loading').hidden&&!document.querySelector('#chapter').disabled`);assert.equal(await ev(`document.querySelector('#notice').classList.contains('error')`),false);
  await click('#next');await wait(`document.querySelector('#loading').hidden&&!document.querySelector('#chapter').disabled`);
 }

 await pick('#game','fakeartist');await wait(`!document.querySelector('#toggle').disabled`);await click('.shield');await pick('#speed','2');await pick('#chapter','1');await wait(`!document.querySelector('#chapter').disabled`);await click('#toggle');
 await wait(`document.querySelector('iframe.active')?.contentDocument.querySelector('#secret-content')?.textContent==='苹果'`);
 await click('.shield');const chapter=await ev(`document.querySelector('#chapter').value`);
 await new Promise(r=>setTimeout(r,500));assert.equal(await ev(`document.querySelector('#chapter').value`),chapter);assert.equal(await ev(`document.querySelector('#toggle').textContent`),'继续播放');
 assert.equal(await ev(`document.querySelector('iframe.active').contentDocument.querySelector('#secret-content').textContent`),'你的词语，只给你看');
 await click('#toggle');assert.equal(await ev(`document.querySelector('#playback-menu').open`),false);await wait(`document.querySelector('#chapter').value==='3'`);
 await ev(`Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))`);
 assert.equal(await ev(`document.querySelector('#toggle').textContent`),'继续播放');assert.equal(await ev(`document.querySelector('#playback-menu').open`),true);
 await ev(`delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))`);await click('#toggle');
 await wait(`document.querySelector('iframe.active')?.contentDocument.querySelector('#drawing')`);
 assert.equal(await ev(`document.querySelector('#notice').classList.contains('error')`),false);
 await click('.shield');
 for(const width of [320,360,390,768]){await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});assert.equal(await ev(`document.documentElement.scrollWidth<=window.innerWidth`),true);}
 for(const selector of ['.narration','#caption','.scene-heading']){await click(selector);assert.equal(await ev(`document.querySelector('#playback-menu').open`),true);}
 assert.equal(await ev(`JSON.stringify({...localStorage})`),before);
 await ev(`PartyDemoFrame.install=()=>{throw new Error('isolation fixture')}`);await pick('#game','codenames');
 await wait(`document.querySelector('#notice').classList.contains('error')`);
 assert.equal(await ev(`typeof document.querySelector('iframe').contentWindow.Codenames`),'undefined');
 assert.equal(await ev(`JSON.stringify({...localStorage})`),before);
 assert.deepEqual(errors,[]);console.log('PASS fail-closed isolation; normal autoplay, mid-secret pause/resume, simulated background recovery and 320–768 px layout; synthetic replay does not replace phone touch testing');
 ws.close();await browserCall('Target.disposeBrowserContext',{browserContextId});browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
