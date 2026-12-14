(() => {
  'use strict';
  const $=selector=>document.querySelector(selector),D=window.Codenames,R=window.PartyRandom,L=window.PartyLink;
  const words=window.PartyData.select(['words/common-zh']),KEY='codenames-local',VIEW_KEY='codenames-view';
  const labels={red:'红队',blue:'蓝队',neutral:'路人',assassin:'刺客'};
  let game=null,view='table';
  try{game=D.restore(JSON.parse(localStorage.getItem(KEY)));view=localStorage.getItem(VIEW_KEY)==='key'?'key':'table';}catch{/* Fresh game if storage is invalid. */}
  if(!game){
    try{replaceGame(D.dailyGame(words,'red',R.localDate(),0));}catch(error){$('#storage-warning').hidden=false;$('#storage-warning').textContent=error.message;return;}
  }
  function replaceGame(next){view='table';game=next;game.preparedOn=R.localDate();}
  function refreshPreparation(){
    const today=R.localDate();
    if(game.phase!=='prepare'||(game.preparedOn??game.daily?.date)===today)return false;
    replaceGame(D.dailyGame(words,game.first,today,0));
    return true;
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(game));localStorage.setItem(VIEW_KEY,view);$('#storage-warning').hidden=true;}catch{$('#storage-warning').hidden=false;}}
  for(let i=0;i<25;i++){
    const button=document.createElement('button');button.setAttribute('class','card');button.setAttribute('data-card',String(i));
    button.innerHTML='<span class="word"></span><span class="identity"></span>';$('#board').appendChild(button);
  }
  function render(){
    const isKey=view==='key',preparing=game.phase==='prepare';
    document.querySelector('body').setAttribute('data-view',view);
    for(const mode of ['table','key'])$(`[data-view-button="${mode}"]`).setAttribute('aria-pressed',String(mode===view));
    $('#seed-date').value=game.daily?.date||R.localDate();
    $('#seed-offset').value=String(game.daily?.offset??0);
    $('#daily-state').textContent=game.daily?`日期局号 ${R.dailySeed(game.daily.date,game.daily.offset)} · ${labels[game.first]}先手 · 换词按当前词阵确定`:'本局由完整局号载入；如需日期生成，请在上方选择日期和偏移。';
    $('#prepare').hidden=!preparing;$('#shuffle-words').hidden=isKey;$('#first-team').value=game.first;
    $('#first-label').textContent=`${labels[game.first]}先手`;
    for(const team of ['red','blue'])$(`#${team}-left`).textContent=String(game.cards.filter(c=>c.identity===team&&!c.revealed).length);
    const keyHint=preparing?'开始游戏后可点词标记':'点词标记已翻';
    $('#board-hint').textContent=isKey?`队长身份图 · ${keyHint} · 请勿给队友看`:preparing?'准备：点词换词；开始后将局号交给队长手机。':'桌面词阵 · 点词揭晓 · 上方为第 1 行';
    $('#undo').disabled=!game.history.length;
    $('#device-note').textContent=isKey?'翻牌记录仅保存在本机，请按桌面实际翻牌手动标记。':'两端用相同日期、偏移和先手；换词请按相同格子顺序操作，或复制完整局号。';
    const notices=[];
    if(game.cards.some(c=>c.identity==='assassin'&&c.revealed))notices.push('已翻到刺客，请按约定判定胜负。');
    for(const team of ['red','blue'])if(game.cards.filter(c=>c.identity===team).every(c=>c.revealed))notices.push(`${labels[team]}已找到全部特工。`);
    $('#message').textContent=notices.join(' ');
    renderCards();
    try{$('#game-code').value=D.gameCode(game);$('#copy-code').disabled=false;$('#game-link').value=L.create(window.location.href,'codenames',JSON.stringify({code:D.gameCode(game)}));$('#copy-link').disabled=false;}
    catch(error){$('#game-code').value='';$('#copy-code').disabled=true;$('#copy-link').disabled=true;$('#message').textContent=error.message;}
  }
  function renderCards(){
    const isKey=view==='key',preparing=game.phase==='prepare',showRevealed=$('#show-revealed').checked;
    for(let i=0;i<25;i++){
      const card=game.cards[i],button=$(`[data-card="${i}"]`),shown=card.revealed||isKey;
      const covered=card.revealed&&!showRevealed;
      button.querySelector('.word').textContent=covered?'':card.word;
      button.querySelector('.identity').textContent=shown&&!covered?`${card.revealed?'✓ ':''}${labels[card.identity]}`:'';
      if(shown)button.setAttribute('data-identity',card.identity);else button.removeAttribute('data-identity');
      button.setAttribute('data-revealed',String(card.revealed));
      button.setAttribute('data-covered',String(covered));
      const action=card.revealed?'，已翻':isKey?(preparing?'':'，点按标记已翻'):preparing?'，点按换词':'，点按揭晓';
      button.setAttribute('aria-label',`${i+1}号${covered?'':' '+card.word}${shown?' '+labels[card.identity]:''}${action}`);
      button.setAttribute('aria-disabled',String(isKey&&preparing));
    }
  }
  function bind(selector,type,handler){$(selector).addEventListener(type,handler);}
  const confirmation=window.PartyConfirm.attach({dialog:$('#restart-dialog'),title:$('#restart-title'),message:$('#restart-text'),accept:$('#confirm-restart'),cancel:$('#cancel-restart')});
  function confirmChange(title,text,action,label='确认'){
    confirmation.show({title,message:text,confirmLabel:label,onConfirm:()=>{action();save();render();}});
  }
  function requestKeyView(){
    if(view==='key')return;
    confirmChange('显示全部身份？','切换后会显示所有红队、蓝队、路人和刺客的位置。请确认手机只在队长手中，队友不会看到屏幕。',()=>{view='key';},'确认，我是队长');
  }
  for(const mode of ['table','key'])$(`[data-view-button="${mode}"]`).addEventListener('click',()=>{if(mode==='key'){requestKeyView();return;}view='table';render();save();});
  bind('#board','click',event=>{
    const button=event.target.closest('[data-card]');if(!button||view==='key'&&game.phase==='prepare')return;
    try{if(game.phase==='prepare')D.dailyReplace(game,Number(button.dataset.card),words);else D.reveal(game,Number(button.dataset.card));save();render();}
    catch(error){$('#share-message').textContent=error.message;}
  });
  bind('#first-team','change',()=>{
    if(game.phase!=='prepare'||view==='key')return;
    const next=game.daily?D.dailyGame(words,$('#first-team').value,game.daily.date,game.daily.offset):D.makeGame(words,$('#first-team').value);
    game.cards.forEach((card,i)=>{card.identity=next.cards[i].identity;});game.first=next.first;save();render();
  });
  bind('#shuffle-words','click',()=>{if(game.phase!=='prepare'||view==='key')return;if(!refreshPreparation())replaceGame(D.dailyGame(words,game.first,game.daily?.date||R.localDate(),(game.daily?.offset??0)+1));save();render();});
  bind('#start-game','click',()=>{if(!refreshPreparation())game.phase='active';save();render();});
  bind('#undo','click',()=>{D.undo(game);save();render();});
  bind('#show-revealed','change',renderCards);
  bind('#new-game','click',()=>confirmChange('重新生成词阵？','将清除本机翻牌记录。同一天偏移加 1，换到今天时从偏移 0 开始。',()=>{
    const today=R.localDate(),offset=game.daily?.date===today?game.daily.offset+1:0;
    replaceGame(D.dailyGame(words,game.first,today,offset));
  }));
  bind('#daily-form','submit',event=>{
    event.preventDefault();$('#share-message').textContent='';
    try{
      if(!/^\d+$/.test($('#seed-offset').value.trim()))throw new Error('偏移需要为非负整数。');
      const next=D.dailyGame(words,$('#first-team').value,$('#seed-date').value,Number($('#seed-offset').value));
      if(D.gameCode(next)===D.gameCode(game)){$('#share-message').textContent='已经是这组词阵，保留本机翻牌记录。';return;}
      const apply=()=>{replaceGame(next);$('#share-message').textContent='已按日期与偏移生成；另一端使用相同设置即可。';};
      if(game.history.length)confirmChange('按日期生成另一局？','当前翻牌记录将被替换。',apply);
      else{apply();save();render();}
    }catch(error){$('#share-message').textContent=error.message;}
  });
  function copyField(selector,message){
    const input=$(selector);input.focus();input.select?.();
    $('#share-message').textContent='请长按上方文字复制。';
    try{window.navigator?.clipboard?.writeText(input.value).then(()=>{$('#share-message').textContent=message;},()=>{});}catch{}
  }
  $('#copy-code').addEventListener('click',()=>copyField('#game-code','局号已复制，发送给另一台手机即可。'));
  $('#copy-link').addEventListener('click',()=>copyField('#game-link','对局链接已复制，打开后默认桌面词阵。'));
  bind('#join-form','submit',event=>{
    event.preventDefault();$('#share-message').textContent='';
    try{
      const next=D.fromCode($('#join-code').value);
      if(D.gameCode(next)===D.gameCode(game)){$('#share-message').textContent='已经是同一局，保留本机翻牌记录。';return;}
      const apply=()=>{replaceGame(next);$('#join-code').value='';$('#share-message').textContent='已载入同一词阵和身份图；可在上方选择本机用途。';};
      if(game.history.length)confirmChange('载入另一局？','本机翻牌记录将被替换，另一台手机不受影响。',apply);
      else{apply();save();render();}
    }catch(error){$('#share-message').textContent=error.message;}
  });
  function loadLink(){
    try{
      const raw=L.read(window.location.hash,'codenames');if(raw===null)return '';
      const linked=JSON.parse(raw);
      if(!linked||typeof linked.code!=='string')throw new Error('对局链接内容无效。');
      const next=D.fromCode(linked.code);
      if(D.gameCode(next)!==D.gameCode(game)||game.phase==='prepare')replaceGame(next);
      confirmation.dismiss();view='table';
      window.history?.replaceState(null,'',L.clear(window.location.href));
      return '已打开分享的对局，当前为桌面词阵。';
    }catch(error){return '链接载入失败：'+error.message;}
  }
  window.addEventListener('hashchange',()=>{const message=loadLink();render();save();if(message)$('#share-message').textContent=message;});
  function resumePreparation(){if(refreshPreparation()){confirmation.dismiss();render();save();}}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumePreparation();});
  window.addEventListener('pageshow',resumePreparation);
  refreshPreparation();
  const linkMessage=loadLink();render();save();if(linkMessage)$('#share-message').textContent=linkMessage;
})();
