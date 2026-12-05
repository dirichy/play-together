(() => {
  'use strict';
  const $=selector=>document.querySelector(selector),D=window.Codenames,R=window.PartyRandom;
  const words=window.PartyData.select(['words/common-zh']),KEY='codenames-local',VIEW_KEY='codenames-view';
  const labels={red:'红队',blue:'蓝队',neutral:'路人',assassin:'刺客'};
  let game=null,view='table',pending=null;
  try{game=D.restore(JSON.parse(localStorage.getItem(KEY)));view=localStorage.getItem(VIEW_KEY)==='key'?'key':'table';}catch{/* Fresh game if storage is invalid. */}
  if(!game){
    try{game=D.dailyGame(words,'red',R.localDate(),0);}catch(error){$('#storage-warning').hidden=false;$('#storage-warning').textContent=error.message;return;}
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(game));localStorage.setItem(VIEW_KEY,view);$('#storage-warning').hidden=true;}catch{$('#storage-warning').hidden=false;}}
  for(let i=0;i<25;i++){
    const button=document.createElement('button');button.setAttribute('class','card');button.setAttribute('data-card',String(i));
    button.innerHTML='<span class="word"></span><span class="identity"></span>';$('#board').appendChild(button);
  }
  function render(){
    const isKey=view==='key';
    document.querySelector('body').setAttribute('data-view',view);
    for(const mode of ['table','key'])$(`[data-view-button="${mode}"]`).setAttribute('aria-pressed',String(mode===view));
    $('#seed-date').value=game.daily?.date||R.localDate();
    $('#seed-offset').value=String(game.daily?.offset??0);
    $('#daily-state').textContent=game.daily?`日期局号 ${R.dailySeed(game.daily.date,game.daily.offset)} · ${labels[game.first]}先手 · 换词按当前词阵确定`:'本局由完整局号载入；如需日期生成，请在上方选择日期和偏移。';
    $('#prepare').hidden=game.phase!=='prepare'||isKey;$('#first-team').value=game.first;
    $('#first-label').textContent=`${labels[game.first]}先手`;
    for(const team of ['red','blue'])$(`#${team}-left`).textContent=String(game.cards.filter(c=>c.identity===team&&(isKey||!c.revealed)).length);
    $('#board-hint').textContent=isKey?'队长身份图 · 常驻显示，请勿给队友看 · 上方为第 1 行':game.phase==='prepare'?'准备：点词换词；开始后将局号交给队长手机。':'桌面词阵 · 点词揭晓 · 上方为第 1 行';
    $('#undo').hidden=isKey;$('#undo').disabled=!game.history.length;
    $('#device-note').textContent=isKey?'此处不接收桌面的翻牌记录，身份图始终显示完整身份。':'两端用相同日期、偏移和先手；换词请按相同格子顺序操作，或复制完整局号。';
    const notices=[];
    if(!isKey){
      if(game.cards.some(c=>c.identity==='assassin'&&c.revealed))notices.push('已翻到刺客，请按约定判定胜负。');
      for(const team of ['red','blue'])if(game.cards.filter(c=>c.identity===team).every(c=>c.revealed))notices.push(`${labels[team]}已找到全部特工。`);
    }
    $('#message').textContent=notices.join(' ');
    for(let i=0;i<25;i++){
      const card=game.cards[i],button=$(`[data-card="${i}"]`),shown=card.revealed||isKey;
      button.querySelector('.word').textContent=card.word;
      button.querySelector('.identity').textContent=shown?`${!isKey&&card.revealed?'✓ ':''}${labels[card.identity]}`:'';
      if(shown)button.setAttribute('data-identity',card.identity);else button.removeAttribute('data-identity');
      button.setAttribute('data-revealed',String(!isKey&&card.revealed));
      button.setAttribute('aria-label',`${i+1}号 ${card.word}${shown?' '+labels[card.identity]:game.phase==='prepare'?'，点按换词':'，点按揭晓'}`);
      button.setAttribute('aria-disabled',String(isKey));
    }
    try{$('#game-code').value=D.gameCode(game);$('#copy-code').disabled=false;}
    catch(error){$('#game-code').value='';$('#copy-code').disabled=true;$('#message').textContent=error.message;}
  }
  function bind(selector,type,handler){$(selector).addEventListener(type,handler);}
  function confirmChange(title,text,action){pending=action;$('#restart-title').textContent=title;$('#restart-text').textContent=text;$('#restart-dialog').showModal();}
  for(const mode of ['table','key'])$(`[data-view-button="${mode}"]`).addEventListener('click',()=>{view=mode;render();save();});
  bind('#board','click',event=>{
    const button=event.target.closest('[data-card]');if(!button||view==='key')return;
    try{if(game.phase==='prepare')D.dailyReplace(game,Number(button.dataset.card),words);else D.reveal(game,Number(button.dataset.card));save();render();}
    catch(error){$('#share-message').textContent=error.message;}
  });
  bind('#first-team','change',()=>{
    if(game.phase!=='prepare'||view==='key')return;
    const next=game.daily?D.dailyGame(words,$('#first-team').value,game.daily.date,game.daily.offset):D.makeGame(words,$('#first-team').value);
    game.cards.forEach((card,i)=>{card.identity=next.cards[i].identity;});game.first=next.first;save();render();
  });
  bind('#shuffle-words','click',()=>{if(game.phase!=='prepare'||view==='key')return;game=D.dailyGame(words,game.first,game.daily?.date||R.localDate(),(game.daily?.offset??0)+1);save();render();});
  bind('#start-game','click',()=>{if(view==='key')return;game.phase='active';save();render();});
  bind('#undo','click',()=>{if(view==='key')return;D.undo(game);save();render();});
  bind('#new-game','click',()=>confirmChange('重新生成词阵？','将清除本机翻牌记录，并把当前日期的偏移加 1。另一台手机也需要使用相同日期和偏移。',()=>{game=D.dailyGame(words,game.first,game.daily?.date||R.localDate(),(game.daily?.offset??0)+1);view='table';}));
  bind('#cancel-restart','click',()=>{pending=null;$('#restart-dialog').close();});
  bind('#confirm-restart','click',()=>{if(pending)pending();pending=null;save();render();$('#restart-dialog').close();});
  bind('#daily-form','submit',event=>{
    event.preventDefault();$('#share-message').textContent='';
    try{
      if(!/^\d+$/.test($('#seed-offset').value.trim()))throw new Error('偏移需要为非负整数。');
      const next=D.dailyGame(words,$('#first-team').value,$('#seed-date').value,Number($('#seed-offset').value));
      if(D.gameCode(next)===D.gameCode(game)){$('#share-message').textContent='已经是这组词阵，保留本机翻牌记录。';return;}
      const apply=()=>{game=next;$('#share-message').textContent='已按日期与偏移生成；另一端使用相同设置即可。';};
      if(game.history.length)confirmChange('按日期生成另一局？','当前翻牌记录将被替换。',apply);
      else{apply();save();render();}
    }catch(error){$('#share-message').textContent=error.message;}
  });
  $('#copy-code').addEventListener('click',async()=>{
    const input=$('#game-code');input.focus();input.select?.();
    try{if(!navigator.clipboard?.writeText)throw new Error();await navigator.clipboard.writeText(input.value);$('#share-message').textContent='局号已复制，发送给另一台手机即可。';}
    catch{$('#share-message').textContent='请长按上方局号，选择复制。';}
  });
  bind('#join-form','submit',event=>{
    event.preventDefault();$('#share-message').textContent='';
    try{
      const next=D.fromCode($('#join-code').value);
      if(D.gameCode(next)===D.gameCode(game)){$('#share-message').textContent='已经是同一局，保留本机翻牌记录。';return;}
      const apply=()=>{game=next;$('#join-code').value='';$('#share-message').textContent='已载入同一词阵和身份图；可在上方选择本机用途。';};
      if(game.history.length)confirmChange('载入另一局？','本机翻牌记录将被替换，另一台手机不受影响。',apply);
      else{apply();save();render();}
    }catch(error){$('#share-message').textContent=error.message;}
  });
  render();save();
})();
