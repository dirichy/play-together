(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const app = $('#app');
  const revealConfirm=window.PartyConfirm.attach({dialog:$('#reveal-dialog'),title:$('#reveal-title'),message:$('#reveal-text'),accept:$('#confirm-reveal'),cancel:$('#cancel-reveal')});
  const { shuffle, deal, personalRound, personalConfig } = window.TopTenGame;
  const P=window.PartyPlayers;
  const {normalizeColors}=P;
  const questions = window.PartyData.select(['scale/general','scale/acting','scale/adult','scale/improv']);
  const categories = [...new Set(questions.map(q => q.category))];
  const SAVE_KEY = 'topten-local-v1', PERSONAL_KEY='topten-personal-settings';
  const R=window.PartyRandom,L=window.PartyLink;
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  let state = { stage: 'setup', names: ['', '', '', ''], categories: ['普通'], round: 0, used: [], reader: 0, cards: [], question: null, deviceMode:'shared',date:R.localDate(),offset:0,self:0,signature:'' };
  let configuredOn=state.date;
  let revealed = false;
  let captainHolding = false;
  let captainSkips = false;
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && Array.isArray(saved.names) && saved.names.length >= 3 && saved.names.length <= 10 && saved.names.every(n => typeof n === 'string')) {
      state.names = saved.names.map(n => n.slice(0, 16));
      if (Array.isArray(saved.categories)) state.categories = saved.categories.filter(c => categories.includes(c));
      state.colors = saved.colors;
    }
  } catch { storageAvailable = false; }
  try{
    const saved=JSON.parse(localStorage.getItem(PERSONAL_KEY));
    if(saved){R.dailySeed(saved.date,saved.offset);configuredOn=saved.configuredOn??saved.date;state.deviceMode=saved.deviceMode==='personal'?'personal':'shared';state.date=saved.date;state.offset=saved.offset;state.self=Number.isInteger(saved.self)&&saved.self>=-1&&saved.self<state.names.length?saved.self:0;}
  }catch{/* Invalid optional session settings use defaults. */}
  state.colors = normalizeColors(state.names.length, Array.isArray(state.colors) ? state.colors : []);
  function sessionConfig(){return {date:state.date,offset:state.offset,names:state.names.map((_,id)=>name(id)),colors:state.colors,categories:state.categories};}
  function persist() {
    const shared=$('#share-settings');if(shared)shared.value=JSON.stringify(sessionConfig());
    const link=$('#share-link');if(link)link.value=L.create(window.location.href,'topten',JSON.stringify(sessionConfig()));
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ names: state.names, categories: state.categories, colors: state.colors }));localStorage.setItem(PERSONAL_KEY,JSON.stringify({deviceMode:state.deviceMode,date:state.date,offset:state.offset,self:state.self,configuredOn})); } catch { storageAvailable = false; }
  }
  const name = id => P.name(state.names,id);
  const colorStyle = id => P.colorStyle(state.colors,id);
  const badge = id => `<span class="player-badge" style="${colorStyle(id)}">${escape(name(id))}</span>`;
  const captain = () => personal()?state.offset%state.names.length:(state.round-1)%state.names.length;
  const personal=()=>state.deviceMode==='personal';
  const cardNumber = id => state.cards.find(c => c.id === id).number;
  function pickQuestion() {
    const pool = questions.filter(q => state.categories.includes(q.category));
    let fresh = pool.filter(q => !state.used.includes(q.id));
    if (!fresh.length) { state.used = []; fresh = pool; }
    const next = shuffle(fresh)[0];
    state.used.push(next.id);
    state.question = next;
  }
  function applyPersonalRound(){
    clearHold();revealed=false;captainSkips=false;
    Object.assign(state,personalRound(questions,{date:state.date,offset:state.offset,playerCount:state.names.length,categories:state.categories,names:state.names.map((_,id)=>name(id))}));
    state.round=state.offset+1;state.stage='topic';
  }
  function newRound() {
    clearHold();
    if(personal()){if(state.round>0)state.offset++;applyPersonalRound();render(true);return;}
    state.round++;
    state.stage = 'topic';
    state.reader = 0;
    state.cards = [];
    revealed = false;
    pickQuestion();
    render(true);
  }
  function refreshPreparation(){
    const today=R.localDate();
    if(state.stage!=='setup'||configuredOn===today)return false;
    configuredOn=today;state.date=today;state.offset=0;
    return true;
  }
  function render(scroll = false) {
    refreshPreparation();
    persist();
    document.body.setAttribute('data-stage', state.stage);
    document.body.setAttribute('data-device-mode',state.deviceMode);
    const template = document.createElement('template');
    template.innerHTML = `<div class="game-layout">${state.stage === 'setup' ? setupView() : gameView()}</div>`;
    window.TopTenDOM.patchChildren(app, template.content);
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function setupView() {
    const selectedCount = questions.filter(q => state.categories.includes(q.category)).length;
    return `<form id="setup-form" class="setup-panel">
      <section class="device-settings"><div class="mode-switch"><button type="button" data-mode="shared" aria-pressed="${!personal()}">一台手机传阅</button><button type="button" data-mode="personal" aria-pressed="${personal()}">每人一台手机</button></div>${personal()?`<div class="personal-setup"><label>日期<input id="session-date" type="date" value="${escape(state.date)}" required></label><label>局号<input id="session-offset" type="number" min="0" step="1" value="${state.offset}" required></label><label>本机玩家<select id="setup-self">${selfOptions()}</select></label></div><p class="tiny">各手机用相同名单、日期局号与题库；每人选择自己。</p>`:''}</section>
      <section class="setup-players"><div class="panel-title"><h2>谁来一起玩？</h2><div class="count-control"><button type="button" class="icon-button" data-action="remove-player" aria-label="减少玩家" ${state.names.length <= 3 ? 'disabled' : ''}>−</button><span>${state.names.length} 人</span><button type="button" class="icon-button" data-action="add-player" aria-label="增加玩家" ${state.names.length >= 10 ? 'disabled' : ''}>+</button></div></div><div class="players-grid">${P.fields(state.names,state.colors)}</div><p class="tiny">点名字旁的色块选择颜色。按顺序轮流当队长，不填名字也能玩。</p></section>
      <section class="setup-options"><h2>今天开什么脑洞？</h2><div class="category-list">${categories.map(c => `<button class="chip" type="button" data-category="${escape(c)}" aria-pressed="${state.categories.includes(c)}">${escape(c)}</button>`).join('')}</div><p class="tiny">已选 ${selectedCount} 道题 · 支持多选</p>${state.categories.includes('欲语还休') ? '<p class="tiny">「欲语还休」包含成人或私密话题，请确认大家都愿意参与。</p>' : '<p class="tiny">先从「普通」开始，让脑洞慢慢热起来。</p>'}<div id="setup-error" class="error" role="alert"></div></section>
      <div class="setup-bottom"><p class="tiny">轮数不限 · 每轮换一位队长<br>${storageAvailable ? '名单、颜色和题库选择会保留' : '浏览器存储不可用，设置无法保存'}</p><button type="submit" class="primary">人齐了，开玩！</button></div>
    </form>${personal()?personalSharing():''}<section class="intro">
      <div><div class="eyebrow">A LITTLE CHAOS. A LOT OF CHEMISTRY.</div><h1>你的脑洞，<br>在<em>第几档？</em></h1><p>同一道题，有人一本正经，有人离谱到天际。<br>用 1 到 10 的答案，试试你们有多懂彼此。</p><div class="tags"><span class="tag">3–10 人</span><span class="tag">约 15 分钟</span><span class="tag">一部手机就够了</span></div></div>
      <div class="card-art" aria-hidden="true"><div class="art-card one"><small>一点点脑洞</small><b>1</b><small>TOP TEN</small></div><div class="art-card five"><small>开始不对劲</small><b>5</b><small>TOP TEN</small></div><div class="art-card ten"><small>脑洞大开！</small><b>10</b><small>TOP TEN</small></div><span class="art-note">没有标准答案，只有默契。</span></div>
    </section>
`;
  }
  function selfOptions(){return (state.self<0?'<option value="" selected disabled>请选择自己</option>':'')+state.names.map((_,id)=>`<option value="${id}" ${id===state.self?'selected':''}>${id+1} · ${escape(name(id))}</option>`).join('');}
  function personalSharing(){
    const config=JSON.stringify(sessionConfig());
    return `<section class="personal-sharing"><h2>把同局设置发给朋友</h2><p class="tiny">复制这些设置；朋友粘贴载入后，选择自己的玩家。</p><input id="share-settings" readonly value="${escape(config)}" aria-label="本局设置"><button class="text-button" data-action="copy-settings">复制设置</button><label>朋友打开即载入的对局链接<input id="share-link" readonly value="${escape(L.create(window.location.href,'topten',config))}" aria-label="对局链接"></label><button class="text-button" data-action="copy-link">复制对局链接</button><label>载入朋友的设置<input id="join-settings" placeholder="粘贴同局设置" autocomplete="off"></label><button class="secondary" data-action="load-settings">载入设置</button><p id="settings-message" class="tiny" role="status"></p></section>`;
  }
  function personalView(){
    const isCaptain = state.self === captain();
    const skipping = isCaptain && captainSkips;
    const secretContent = skipping ? '<strong>本局只主持</strong>'
      : revealed ? `<div class="secret-number">${cardNumber(state.self)}</div><div class="secret-caption">松手隐藏，按你的程度回答</div>`
      : '<strong>只看自己的数字</strong><div class="secret-caption">按住显示 · 松手隐藏 · 可以反复查看</div>';
    return `<section class="play-panel deal-panel personal-panel"><div class="progress-text">${R.dailySeed(state.date,state.offset)} · 核对 ${state.signature}</div><h2>${badge(state.self)}</h2><form id="personal-round-form" class="personal-round-form"><label>局号<input id="personal-offset" type="number" min="0" step="1" value="${state.offset}" required></label><label>我是<select id="personal-self">${selfOptions()}</select></label><button class="secondary" type="submit">应用</button></form><div class="pass-card player-secret" style="${colorStyle(state.self)}" aria-live="polite"><div class="secret-content">${secretContent}</div></div><button class="primary full hold-number" data-action="reveal" data-hold-secret ${skipping ? 'disabled' : ''}>按住查看我的数字</button><button class="secondary full" data-action="reveal-round">公开数字</button><p class="personal-note">${isCaptain ? `<button class="text-button" data-action="toggle-captain-secret">${skipping ? '恢复查看自己的数字' : '本局不看自己的数字'}</button><br>` : ''}按自己的数字口头回答，等大家答完再公开数字。<br>同日期、局号与核对码即可对齐；跳题时局号加人数，队长不变。没有联网进度同步。<br><a class="text-button" data-share-current href="${escape(L.create(window.location.href,'topten',JSON.stringify(sessionConfig())))}">分享本局链接</a> <span id="game-share-status" role="status"></span></p><p id="round-error" class="error" role="alert"></p></section>`;
  }
  function questionView() {
    const q = state.question;
    return `<section class="question-card" aria-label="本轮题目"><div class="question-top"><div><span class="question-category">${escape(q.category)}</span><span class="question-id">${escape(q.id)}</span></div>${state.stage !== 'result' ? '<button class="text-button" data-action="skip">跳过这题 ↻</button>' : ''}</div><p class="question-text">${escape(q.text)}</p><div class="scale"><div class="scale-end"><span class="scale-number">1</span><span>${escape(q.low)}</span></div><div class="scale-end"><span>${escape(q.high)}</span><span class="scale-number">10</span></div></div></section>`;
  }
  function gameView() {
    const step = state.stage === 'topic' || state.stage === 'deal' ? 0 : state.stage === 'discuss' ? 1 : 2;
    return `<div class="game-top"><div class="round-label">${personal()?'局号 '+state.offset:'第 '+state.round+' 局'}</div><div class="game-meta">本局队长 ${badge(captain())}<br><button class="text-button" data-action="exit">结束本场</button></div></div>${personal() ? '' : `<nav class="stepper" aria-label="游戏进度">${['秘密领数字', '现场回答', '公开数字'].map((s, i) => `<span class="${i === step ? 'active' : ''}" ${i === step ? 'aria-current="step"' : ''}>${i + 1} · ${s}</span>`).join('')}</nav>`}${state.stage === 'result' ? resultView() + questionView() : questionView() + (personal() && state.stage==='topic' ? personalView() : state.stage === 'topic' || captainHolding ? topicView() : state.stage === 'deal' ? dealView() : discussionView())}`;
  }
  function topicView() { return dealView(true); }
  function dealView(topic = false) {
    const player = topic ? {id: captain(), number: revealed ? cardNumber(captain()) : null} : state.cards[state.reader];
    const isCaptain = player.id === captain();
    const secondary = topic ? '<button class="secondary full" data-action="captain-pass">不抽，传给下一人</button>'
      : isCaptain ? '<button class="secondary full" data-action="hide-next">传给下一人</button>'
      : `<button class="secondary full" data-action="previous-reader" ${state.reader === 0 ? 'disabled' : ''}>${state.reader === 0 ? '已是第一位' : `返回上一人 · ${escape(name(state.cards[state.reader - 1].id))}`}</button>`;
    return `<section class="play-panel deal-panel"><div class="progress-text">${topic ? '队长 · 可选参与' : `领数字 ${state.reader + 1} / ${state.cards.length}`} </div><h2>${badge(player.id)}<span class="reader-prompt">，${topic ? '这轮你来当队长' : '请接过手机'}</span></h2><p class="muted reader-instructions">${topic ? '先读题；按住参与，或直接传给下一人。' : '按住查看，松手交接；没看清可返回上一人。'}</p><div class="pass-card player-secret" style="${colorStyle(player.id)}" aria-live="polite"><div class="secret-content">${revealed ? `<div class="secret-number">${player.number}</div><div class="secret-caption">松手隐藏，交给下一人</div>` : '<div class="pass-icon" aria-hidden="true">✳</div><strong>你的数字，只给你看</strong><div class="secret-caption">其他人先转过头去哦</div>'}</div></div><button class="primary full hold-number" data-action="${topic ? 'captain-draw' : 'reveal'}" data-hold-secret>按住查看${topic ? '队长' : '我的'}数字</button>${secondary}<p class="tiny">数字互不重复；不一定包含 1 或 10。</p></section>`;
  }
  function discussionView() {
    return `<section class="round-panel discussion-panel"><h2>现场回答</h2><p class="muted">按自己的数字说答案。等大家答完，队长可以口头猜顺序，再一起报数字核对。</p><div class="discussion-tools"><button class="primary" data-action="reveal-round">公开数字</button><button class="secondary" data-action="previous-reader">返回补看</button></div></section>`;
  }
  function resultView() {
    return `<section class="round-panel result-panel"><h2>本局数字</h2><ul class="result-list">${state.cards.map(({id, number}) => `<li style="${colorStyle(id)}"><span class="player-name">${escape(name(id))}</span><strong class="result-number">${number}</strong></li>`).join('')}</ul><div class="actions"><button class="primary full" data-action="next-round">下一局，换个队长</button></div></section>`;
  }
  function resetGame() {
    revealConfirm.dismiss();
    clearHold();
    state.round = 0;
    state.cards = [];
    state.reader = 0;
    state.question = null;
    state.signature = '';
    captainSkips = false;
    revealed = false;
  }
  // Bind once on the persistent main element; patched controls keep working without rebinding.
  app.addEventListener('input', event => {
    if(event.target.id==='session-date'){configuredOn=R.localDate();state.date=event.target.value;persist();return;}
    if(event.target.id==='session-offset'){state.offset=Number(event.target.value);persist();return;}
    if (!event.target.matches('[data-player]')) return;
    state.names[Number(event.target.dataset.player)] = event.target.value;
    persist();
  });
  app.addEventListener('change',event=>{
    if(event.target.id==='setup-self'||event.target.id==='personal-self'){
      conceal();const id=event.target.value===''?-1:Number(event.target.value);if(Number.isInteger(id)&&id>=0&&id<state.names.length)state.self=id;persist();render();
    }
  });
  app.addEventListener('submit', event => {
    if(event.target.id==='personal-round-form'){
      event.preventDefault();
      try{const offset=Number($('#personal-offset').value);
        const generated=personalRound(questions,{date:state.date,offset,playerCount:state.names.length,categories:state.categories,names:state.names.map((_,id)=>name(id))});
        clearHold();revealed=false;if(offset!==state.offset)captainSkips=false;Object.assign(state,{round:offset+1,offset},generated);state.stage='topic';render();
      }catch(error){$('#round-error').textContent=error.message;}return;
    }
    if (event.target.id !== 'setup-form') return;
    event.preventDefault();
    if(refreshPreparation()&&personal()){render();return;}
    if (!state.categories.length) { $('#setup-error').textContent = '至少选一种题库，才能开始游戏。'; return; }
    const names = state.names.map((_, i) => name(i));
    if (new Set(names).size !== names.length) { $('#setup-error').textContent = '名字重复啦，请给每位玩家起个不同的名字。'; return; }
    if(personal()&&(!Number.isInteger(state.self)||state.self<0||state.self>=state.names.length)){$('#setup-error').textContent='请选择本机玩家。';return;}
    if(personal()){try{R.dailySeed(state.date,state.offset);}catch(error){$('#setup-error').textContent=error.message;return;}}
    state.names = names;
    resetGame(); newRound();
  });
  app.addEventListener('click', event => {
    const sharedLink=event.target.closest('[data-share-current]');
    if(sharedLink){
      event.preventDefault();
      const notice=text=>{const target=$('#game-share-status');if(target)target.textContent=text;};
      notice('可长按链接复制');
      try{window.navigator?.clipboard?.writeText(sharedLink.getAttribute('href')).then(()=>notice('已复制'),()=>{});}catch{}
      return;
    }
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.hasAttribute('data-hold-secret')) { event.preventDefault(); return; }
    if(button.hasAttribute('data-mode')){state.deviceMode=button.dataset.mode;state.self=Math.min(state.self,state.names.length-1);render();return;}
    if (button.hasAttribute('data-color-player')) { showColors(Number(button.dataset.colorPlayer));
    } else if (button.hasAttribute('data-category')) {
      const c = button.dataset.category;
      state.categories = state.categories.includes(c) ? state.categories.filter(x => x !== c) : [...state.categories, c];
      render();
    } else if (button.hasAttribute('data-action')) action(button.dataset.action);
  });
  const secret=window.PartySecret.attach(app,{
    enabled:()=>['topic','deal'].includes(state.stage),
    onReveal:()=>{
      if(personal()){revealed=true;render();}
      else if(state.stage==='topic'){captainHolding=true;action('captain-draw');}
      else {revealed=true;render();}
    },
    onRelease:()=>{if(personal())conceal();else if(revealed&&state.stage==='deal')action('hide-next');},
    onCancel:()=>conceal(),
  });
  function clearHold(){secret.clear();captainHolding=false;}
  const picker=P.attachColorPicker({dialog:$('#color-dialog'),title:$('#color-title'),options:$('#color-options'),close:$('#close-colors'),getPlayers:()=>state,onChange:colors=>{state.colors=colors;render();}});
  function showColors(id){picker.show(id);}
  function skipQuestion() {
    clearHold();
    if(personal()){state.offset+=state.names.length;applyPersonalRound();render();return;}
    pickQuestion();
    state.stage = 'topic';
    state.reader = 0;
    state.cards = [];
    revealed = false;
    render();
  }
  function action(type) {
    switch (type) {
      case 'add-player': Object.assign(state,P.resize(state.names,state.colors,Math.min(10,state.names.length+1))); render(); break;
      case 'remove-player': Object.assign(state,P.resize(state.names,state.colors,Math.max(3,state.names.length-1)));state.self=Math.min(state.self,state.names.length-1); render(); break;
      case 'skip':
        if(personal()){skipQuestion();break;}
        if (state.stage === 'topic') skipQuestion();
        else if (state.stage === 'deal' || state.stage === 'discuss') { conceal(); $('#skip-dialog').showModal(); }
        break;
      case 'captain-draw':
      case 'captain-pass':
        if (state.stage !== 'topic') break;
        state.cards = deal(state.names.length, captain(), type === 'captain-draw');
        state.reader = 0;
        state.stage = 'deal';
        revealed = type === 'captain-draw';
        render(); break;
      case 'hide-next':
        if (state.stage !== 'deal') break;
        clearHold();
        revealed = false;
        state.reader++;
        if (state.reader >= state.cards.length) state.stage = 'discuss';
        render(); break;
      case 'previous-reader':
        if (state.stage !== 'deal' && state.stage !== 'discuss') break;
        clearHold();
        revealed = false;
        state.reader = Math.max(0, state.reader - 1);
        state.stage = 'deal';
        render(); break;
      case 'copy-settings':
      case 'copy-link': {
        const field=$(type==='copy-link'?'#share-link':'#share-settings');field.focus();field.select?.();
        try{window.navigator?.clipboard?.writeText(field.value).then(()=>{$('#settings-message').textContent=type==='copy-link'?'对局链接已复制。':'设置已复制。';},()=>{$('#settings-message').textContent='请长按设置文字复制。';});}catch{}
        $('#settings-message').textContent='可复制上方设置，发给其他玩家。';break;
      }
      case 'load-settings':
        try{const config=personalConfig($('#join-settings').value,categories);Object.assign(state,config);configuredOn=R.localDate();state.deviceMode='personal';state.self=-1;render();$('#settings-message').textContent='已载入，请选择本机玩家。';}
        catch(error){$('#settings-message').textContent='设置无效：'+error.message;}break;
      case 'toggle-captain-secret':
        if (personal() && state.stage === 'topic' && state.self === captain()) {
          conceal();
          captainSkips = !captainSkips;
          render();
        }
        break;
      case 'reveal-round': {
        const stage = state.stage;
        if (personal() ? stage !== 'topic' : stage !== 'discuss') break;
        conceal();
        revealConfirm.show({
          title: '公开本局数字？',
          message: '请等大家都答完。确认后，手机上会显示本局发出的所有数字。',
          confirmLabel: '确认公开',
          cancelLabel: '继续讨论',
          onConfirm: () => {
            if (state.stage !== stage) return;
            state.stage = 'result';
            render(true);
          }
        });
        break;
      }
      case 'next-round': newRound(); break;
      case 'exit': conceal(); $('#exit-dialog').showModal(); break;
    }
  }
  $('#rules-button').addEventListener('click', () => { conceal(); $('#rules-dialog').showModal(); });
  $('#close-rules').addEventListener('click', () => $('#rules-dialog').close());
  $('#got-it').addEventListener('click', () => $('#rules-dialog').close());
  $('#cancel-skip').addEventListener('click', () => $('#skip-dialog').close());
  $('#confirm-skip').addEventListener('click', () => { $('#skip-dialog').close(); skipQuestion(); });
  $('#cancel-exit').addEventListener('click', () => $('#exit-dialog').close());
  $('#confirm-exit').addEventListener('click', () => {
    $('#exit-dialog').close();
    leaveGame(true);
  });
  function conceal() { const wasVisible = revealed; clearHold(); revealed = false; if (wasVisible) render(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) conceal(); else if(refreshPreparation())render(); });
  window.addEventListener('blur', conceal);
  function leaveGame(scroll = false) { resetGame(); state.stage = 'setup'; render(scroll); }
  window.addEventListener('pagehide', () => leaveGame());
  window.addEventListener('pageshow', event => { if (event.persisted) leaveGame(); });
  function loadLink(){
    try{
      const raw=L.read(window.location.hash,'topten');if(raw===null)return '';
      const config=personalConfig(raw,categories);
      resetGame();configuredOn=R.localDate();Object.assign(state,config,{deviceMode:'personal',self:-1,stage:'setup'});
      window.history?.replaceState(null,'',L.clear(window.location.href));
      return '已载入分享的对局，请选择本机玩家后开始。';
    }catch(error){return '链接载入失败：'+error.message;}
  }
  function linkNotice(message){
    const target=$('#settings-message')||$('#setup-error');if(message&&target)target.textContent=message;
  }
  window.addEventListener('hashchange',()=>{const message=loadLink();render();linkNotice(message);});
  const linkMessage=loadLink();render();linkNotice(linkMessage);
})();
