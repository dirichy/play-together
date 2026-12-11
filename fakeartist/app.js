(() => {
  'use strict';
  const $=s=>document.querySelector(s),app=$('#app'),P=window.PartyPlayers,G=window.FakeArtist;
  const wordPack=window.PartyData.catalog.find(type=>type.id==='words/drawing-zh');
  const words=window.PartyData.select([wordPack.id]),esc=P.escape,SAVE_KEY='fakeartist-players';
  let state={stage:'setup',names:['','','','',''],colors:P.normalizeColors(5),round:null,reader:0,turn:0,strokes:[],suspect:0},board=null,visible=false,storageAvailable=true;
  let penOnly=false;
  try{
    const saved=JSON.parse(localStorage.getItem(SAVE_KEY));
    if(saved&&Array.isArray(saved.names)&&saved.names.length>=4&&saved.names.length<=10&&saved.names.every(n=>typeof n==='string')){
      state.names=saved.names.map(n=>n.slice(0,16));state.colors=P.normalizeColors(state.names.length,Array.isArray(saved.colors)?saved.colors:[]);
    }
  }catch{storageAvailable=false;}
  const name=id=>P.name(state.names,id),style=id=>P.colorStyle(state.colors,id);
  const badge=id=>`<span class="player-badge" style="${style(id)}">${esc(name(id))}</span>`;
  const confirm=window.PartyConfirm.attach({dialog:$('#confirm-dialog'),title:$('#confirm-title'),message:$('#confirm-text'),accept:$('#accept-confirm'),cancel:$('#cancel-confirm')});
  function ask(title,message,run,label='确认'){conceal();confirm.show({title,message,confirmLabel:label,onConfirm:run});}
  function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({names:state.names,colors:state.colors}));}catch{storageAvailable=false;}}
  function rules(){return `<details class="rules"><summary>怎么玩</summary><ol><li>网页代替出题人，所有人参与。每人秘密看词，只有一人看到“冒牌艺术家”，不知道词语。</li><li>按画布上方的顺序传手机，每人添连续的一笔，画两轮。不写文字、数字，不直接说出词语。画得不像也没关系。</li><li>大家讨论后同时指认，现场决定票数最多的人；平票可讨论后重投。</li><li>揭晓被指认者是不是冒牌者。如果抓到了，让冒牌者先口头猜词，再公布答案；猜中仍算冒牌者获胜。没抓到则冒牌者直接获胜。</li></ol><p>建议 4～10 人。一部手机轮流使用，也可以用平板。遇到难画的词可以换词，换词后大家重新领身份。</p><p>这是适合手机传阅的简化玩法。参考 <a href="https://oinkgames.com/en/games/analog/a-fake-artist-goes-to-new-york/" target="_blank" rel="noopener noreferrer">Oink Games 原作</a>。</p><p>词库经作者 lsp 同意使用。<a href="${esc(wordPack.source.url)}" target="_blank" rel="noopener noreferrer">Steam 创意工坊《${esc(wordPack.name)}》</a></p></details>`;}
  function setup(){return `<p class="lead">轮流添一笔，找出那个不知道画什么的人。</p><form id="setup-form"><section class="panel"><div class="heading"><h2>谁来一起画？</h2><div class="count-control"><button type="button" data-action="remove-player" aria-label="减少玩家" ${state.names.length<=4?'disabled':''}>−</button><span>${state.names.length} 人</span><button type="button" data-action="add-player" aria-label="增加玩家" ${state.names.length>=10?'disabled':''}>+</button></div></div><div class="players-grid">${P.fields(state.names,state.colors)}</div><p class="muted">不填名字也能玩；点色块选颜色，画笔会用这个颜色。</p><p id="setup-error" class="error" role="alert"></p><button class="primary full" type="submit">开始，秘密领词</button>${storageAvailable?'':'<p class="muted">浏览器无法保存设置，本次仍可正常玩。</p>'}</section></form>${rules()}`;}
  function deal(){return `<section class="panel deal"><p class="muted" id="deal-progress"></p><h2 id="reader-name"></h2><p>其他人先移开视线，按住看，松手交给下一位。</p><div class="secret-card"><strong id="secret-content">你的词语，只给你看</strong><span id="secret-hint">按住显示 · 松手交接</span></div><button class="primary full" data-hold-secret>按住查看我的身份与词语</button><button class="full" data-action="previous-reader" ${state.reader===0?'disabled':''}>返回上一人补看</button></section>`;}
  function updateDeal(){
    const id=state.reader;$('#deal-progress').textContent=`秘密领词 ${id+1} / ${state.names.length}`;
    $('#reader-name').textContent=`${name(id)}，请接过手机`;
    const card=$('.secret-card');card.style.cssText=style(id);
    $('#secret-content').textContent=visible?G.secret(state.round,id):'你的词语，只给你看';
    $('#secret-hint').textContent=visible?(id===state.round.fake?'观察大家的画，藏好身份，也试着猜词':'记住词语，别让冒牌者轻易猜到'):'按住显示 · 松手交接';
    $('[data-action="previous-reader"]').disabled=id===0;
  }
  function drawing(){const id=G.artist(state.round,state.turn),done=state.strokes.length>state.turn;
    return `<section><div class="heading"><h2>第 ${Math.floor(state.turn/state.names.length)+1} / 2 轮 · ${badge(id)} 添一笔</h2></div><div class="drawing-controls"><span class="muted">画完松手，再交给下一位。</span><label><input type="checkbox" id="pen-only" ${penOnly?'checked':''}>仅用手写笔</label></div>${canvas()}<div class="actions"><button data-action="undo" ${!done&&state.turn===0?'disabled':''}>${done?'撤回这一笔':'返回上一人'}</button><button class="primary" data-action="next-artist" ${done?'':'disabled'}>${state.turn===state.names.length*2-1?'画好了，开始讨论':'画好了，交给下一位'}</button></div><p class="turn-order">画画顺序：${state.round.order.map(i=>badge(i)).join(' → ')}</p>${state.turn===0?'<button class="text-button" data-action="review-last">返回补看身份</button>':''}</section>`;
  }
  const canvas=()=>'<canvas id="drawing" aria-label="公共画布"></canvas>';
  function enablePenOnly(){
    penOnly=true;
    const toggle=$('#pen-only');if(toggle)toggle.checked=true;
  }
  const finishedCanvas=()=>`<div class="player-legend"><span class="muted">玩家颜色</span>${state.names.map((_,id)=>badge(id)).join('')}</div>${canvas()}`;
  function discussion(){return `<h2>画完了，谁在假装知道？</h2><p>先讨论，再一起指认。请在下方选择现场票数最多的人。</p>${finishedCanvas()}<label class="vote">大家指认的是<select id="suspect">${state.names.map((_,id)=>`<option value="${id}" ${state.suspect===id?'selected':''}>${esc(name(id))}</option>`).join('')}</select></label><button class="primary full" data-action="reveal-identity">确认投票，揭晓身份</button><button class="text-button" data-action="back-drawing">返回最后一笔</button>`;}
  function verdict(){const caught=state.suspect===state.round.fake;return `<h2>${caught?'抓到了！先让冒牌者猜词':'冒牌艺术家藏住了！'}</h2><p>冒牌艺术家是 ${badge(state.round.fake)}。</p><p>${caught?'请让冒牌者先口头猜出词语，大家自行判断。猜完再公布答案，猜中就能翻盘。':'大家指认了 '+esc(name(state.suspect))+'，冒牌者获胜。现在可以公布词语。'}</p>${finishedCanvas()}<button class="primary full" data-action="reveal-word">${caught?'已经猜完，公布词语':'公布词语'}</button>`;}
  function result(){return `<h2>这幅画的词语是：${esc(state.round.word)}</h2><p>冒牌艺术家：${badge(state.round.fake)}。${state.suspect===state.round.fake?'如果刚才猜中了词语，冒牌者翻盘；没猜中则其他画家获胜。':'冒牌者成功藏住身份，获得胜利。'}</p>${finishedCanvas()}<button class="primary full" data-action="next-round">下一局，重新发词</button><button class="full" data-action="setup">调整玩家</button>`;}
  function render(){
    board?.destroy();board=null;
    app.innerHTML=(state.stage==='setup'?setup():`<div class="toolbar"><span>一部手机 · 大家轮流画</span><button class="text-button" data-action="replace">换词重开</button></div>`+({deal,drawing,discussion,verdict,result}[state.stage])());
    if(state.stage==='deal')updateDeal();
    const target=$('#drawing');if(target)board=window.PartyCanvas.attach(target,{strokes:()=>state.strokes,canDraw:()=>state.stage==='drawing'&&state.strokes.length===state.turn,penOnly:()=>penOnly,onPen:enablePenOnly,color:()=>P.color(state.colors,G.artist(state.round,state.turn)).color,onCommit:stroke=>{state.strokes.push(stroke);render();}});
  }
  function begin(){secret.clear();visible=false;state.round=G.newRound(words,state.names.length,state.round?.word);state.reader=0;state.turn=0;state.strokes=[];state.stage='deal';render();}
  function conceal(){secret.clear();visible=false;if(state.stage==='deal')updateDeal();}
  const secret=window.PartySecret.attach(app,{enabled:()=>state.stage==='deal',onReveal:()=>{visible=true;updateDeal();},onRelease:()=>{visible=false;state.reader++;if(state.reader===state.names.length){state.stage='drawing';render();}else updateDeal();},onCancel:()=>conceal()});
  const picker=P.attachColorPicker({dialog:$('#color-dialog'),title:$('#color-title'),options:$('#color-options'),close:$('#close-colors'),getPlayers:()=>state,onChange:colors=>{state.colors=colors;persist();render();}});
  app.addEventListener('input',event=>{if(event.target.matches('[data-player]')){state.names[Number(event.target.dataset.player)]=event.target.value;persist();}});
  app.addEventListener('change',event=>{
    if(event.target.id==='suspect')state.suspect=Number(event.target.value);
    if(event.target.id==='pen-only'){penOnly=event.target.checked;board?.cancel();}
  });
  app.addEventListener('submit',event=>{if(event.target.id!=='setup-form')return;event.preventDefault();const names=state.names.map((_,id)=>name(id));if(new Set(names).size!==names.length){$('#setup-error').textContent='请给每位玩家起不同的名字。';return;}state.names=names;persist();begin();});
  app.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||button.disabled)return;
    if(button.hasAttribute('data-hold-secret')){event.preventDefault();return;}
    if(button.hasAttribute('data-color-player')){picker.show(Number(button.dataset.colorPlayer));return;}
    switch(button.dataset.action){
      case 'add-player':case 'remove-player':Object.assign(state,P.resize(state.names,state.colors,Math.max(4,Math.min(10,state.names.length+(button.dataset.action==='add-player'?1:-1)))));persist();render();break;
      case 'previous-reader':conceal();state.reader=Math.max(0,state.reader-1);updateDeal();break;
      case 'review-last':state.reader=state.names.length-1;state.stage='deal';render();break;
      case 'undo':if(state.strokes.length>state.turn)state.strokes.pop();else if(state.turn>0)state.turn--;render();break;
      case 'next-artist':if(state.stage!=='drawing'||state.strokes.length<=state.turn)return;state.turn++;if(state.turn===state.names.length*2){state.stage='discussion';state.suspect=0;}render();break;
      case 'back-drawing':state.stage='drawing';state.turn=state.names.length*2-1;render();break;
      case 'reveal-identity':ask('确认揭晓冒牌者？',`大家指认的是${name(state.suspect)}。揭晓后就不能重新投票。`,()=>{state.stage='verdict';render();},'确认，揭晓身份');break;
      case 'reveal-word':ask('公布词语？','如果抓到了冒牌者，请先让对方口头猜词，公布后再一起判断胜负。',()=>{state.stage='result';render();},'公布词语');break;
      case 'replace':ask('换词并重新发身份？','本局画作和身份会清空，所有人需要重新秘密领词。',begin,'换词重开');break;
      case 'next-round':begin();break;
      case 'setup':state.stage='setup';render();break;
    }
  });
  window.addEventListener('pagehide',()=>{conceal();confirm.dismiss();});
  render();
})();
