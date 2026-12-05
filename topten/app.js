(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const app = $('#app');
  const { shuffle, deal, score, PLAYER_COLORS, normalizeColors } = window.TopTenGame;
  const questions = window.TOP_TEN_QUESTIONS;
  const categories = [...new Set(questions.map(q => q.category))];
  const SAVE_KEY = 'topten-local-v1';
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  let state = { stage: 'setup', names: ['', '', '', ''], categories: ['普通'], captainPlays: true, round: 0, history: [], used: [], reader: 0, cards: [], order: [], question: null };
  let revealed = false;
  let hold = null;
  let pointerSort = null;
  let colorPlayer = null;
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && Array.isArray(saved.names) && saved.names.length >= 3 && saved.names.length <= 10 && saved.names.every(n => typeof n === 'string')) {
      state.names = saved.names.map(n => n.slice(0, 16));
      if (Array.isArray(saved.categories)) state.categories = saved.categories.filter(c => categories.includes(c));
      state.colors = saved.colors;
    }
  } catch { storageAvailable = false; }
  state.colors = normalizeColors(state.names.length, Array.isArray(state.colors) ? state.colors : []);
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ names: state.names, categories: state.categories, colors: state.colors })); } catch { storageAvailable = false; }
  }
  const name = id => state.names[id].trim() || `玩家 ${id + 1}`;
  const color = id => PLAYER_COLORS.find(c => c.id === state.colors[id]);
  const colorStyle = id => `--player-color:${color(id).color};--player-tint:${color(id).tint}`;
  const badge = id => `<span class="player-badge" style="${colorStyle(id)}">${escape(name(id))}</span>`;
  const captain = () => (state.round - 1) % state.names.length;
  const cardNumber = id => state.cards.find(c => c.id === id).number;
  function average() {
    const correct = state.history.reduce((sum, h) => sum + h.correct, 0);
    const total = state.history.reduce((sum, h) => sum + h.total, 0);
    return total ? Math.round(correct / total * 100) : 0;
  }
  function pickQuestion() {
    const pool = questions.filter(q => state.categories.includes(q.category));
    let fresh = pool.filter(q => !state.used.includes(q.id));
    if (!fresh.length) { state.used = []; fresh = pool; }
    const next = shuffle(fresh)[0];
    state.used.push(next.id);
    state.question = next;
  }
  function newRound() {
    clearHold();
    state.round++;
    state.stage = 'topic';
    state.reader = 0;
    state.cards = deal(state.names.length, captain(), state.captainPlays);
    state.order = shuffle(state.cards.map(c => c.id));
    revealed = false;
    pickQuestion();
    render(true);
  }
  function render(scroll = false) {
    pointerSort?.cancel();
    persist();
    document.body.setAttribute('data-stage', state.stage);
    const template = document.createElement('template');
    template.innerHTML = `<div class="game-layout">${state.stage === 'setup' ? setupView() : state.stage === 'summary' ? summaryView() : gameView()}</div>`;
    window.TopTenDOM.patchChildren(app, template.content);
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function setupView() {
    const selectedCount = questions.filter(q => state.categories.includes(q.category)).length;
    return `<form id="setup-form" class="setup-panel">
      <section class="setup-players"><div class="panel-title"><h2>谁来一起玩？</h2><div class="count-control"><button type="button" class="icon-button" data-action="remove-player" aria-label="减少玩家" ${state.names.length <= 3 ? 'disabled' : ''}>−</button><span>${state.names.length} 人</span><button type="button" class="icon-button" data-action="add-player" aria-label="增加玩家" ${state.names.length >= 10 ? 'disabled' : ''}>+</button></div></div><div class="players-grid">${state.names.map((n, i) => `<div class="player-input" style="${colorStyle(i)}"><button type="button" class="player-color-button" data-color-player="${i}" aria-label="为${escape(name(i))}选择颜色，当前${color(i).name}" title="选择颜色：${color(i).name}">${i + 1}</button><input name="player-${i}" data-player="${i}" aria-label="玩家 ${i + 1} 的名字" placeholder="玩家 ${i + 1}" maxlength="16" autocomplete="off" value="${escape(n)}"></div>`).join('')}</div><p class="tiny">点名字旁的色块选择颜色。按顺序轮流当队长，不填名字也能玩。</p></section>
      <section class="setup-options"><h2>今天开什么脑洞？</h2><div class="category-list">${categories.map(c => `<button class="chip" type="button" data-category="${escape(c)}" aria-pressed="${state.categories.includes(c)}">${escape(c)}</button>`).join('')}</div><p class="tiny">已选 ${selectedCount} 道题 · 支持多选</p>${state.categories.includes('欲语还休') ? '<p class="tiny">「欲语还休」包含成人或私密话题，请确认大家都愿意参与。</p>' : '<p class="tiny">先从「普通」开始，让脑洞慢慢热起来。</p>'}<div id="setup-error" class="error" role="alert"></div></section>
      <div class="setup-bottom"><p class="tiny">轮数不限 · 每轮换一位队长<br>${storageAvailable ? '名单、颜色和题库选择会保留' : '浏览器存储不可用，设置无法保存'}</p><button type="submit" class="primary">人齐了，开玩！</button></div>
    </form><section class="intro">
      <div><div class="eyebrow">A LITTLE CHAOS. A LOT OF CHEMISTRY.</div><h1>你的脑洞，<br>在<em>第几档？</em></h1><p>同一道题，有人一本正经，有人离谱到天际。<br>用 1 到 10 的答案，试试你们有多懂彼此。</p><div class="tags"><span class="tag">3–10 人</span><span class="tag">约 15 分钟</span><span class="tag">一部手机就够了</span></div></div>
      <div class="card-art" aria-hidden="true"><div class="art-card one"><small>一点点脑洞</small><b>1</b><small>TOP TEN</small></div><div class="art-card five"><small>开始不对劲</small><b>5</b><small>TOP TEN</small></div><div class="art-card ten"><small>脑洞大开！</small><b>10</b><small>TOP TEN</small></div><span class="art-note">没有标准答案，只有默契。</span></div>
    </section>
`;
  }
  function questionView() {
    const q = state.question;
    return `<section class="question-card" aria-label="本轮题目"><div class="question-top"><div><span class="question-category">${escape(q.category)}</span><span class="question-id">${escape(q.id)}</span></div>${state.stage !== 'result' ? '<button class="text-button" data-action="skip">跳过这题 ↻</button>' : ''}</div><p class="question-text">${escape(q.text)}</p><div class="scale"><div class="scale-end"><span class="scale-number">1</span><span>${escape(q.low)}</span></div><div class="scale-end"><span>${escape(q.high)}</span><span class="scale-number">10</span></div></div></section>`;
  }
  function gameView() {
    const step = state.stage === 'topic' || state.stage === 'deal' ? 0 : state.stage === 'sort' ? 1 : 2;
    return `<div class="game-top"><div><div class="round-label">第 ${state.round} 轮</div><div class="tiny">已完成 ${state.history.length} 轮</div></div><div class="game-meta">本轮队长 ${badge(captain())}<br><button class="text-button" data-action="exit">结束本场</button></div></div><nav class="stepper" aria-label="游戏进度">${['秘密领数字', '回答与排序', '揭晓脑洞'].map((s, i) => `<span class="${i === step ? 'active' : ''}" ${i === step ? 'aria-current="step"' : ''}>${i + 1} · ${s}</span>`).join('')}</nav>${state.stage === 'result' ? resultView() + questionView() : questionView() + (state.stage === 'topic' || hold?.captain ? topicView() : state.stage === 'deal' ? dealView() : sortView())}`;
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
  function playerRow(id, index, result = false) {
    const correctOrder = [...state.cards].sort((a, b) => a.number - b.number);
    return `<li class="sort-row" data-id="${id}" style="${colorStyle(id)}" ${result ? '' : 'data-sortable'}>${result ? `<span class="rank">${String(index + 1).padStart(2, '0')}</span>` : `<button type="button" class="drag-handle" data-drag-handle aria-label="拖动${escape(name(id))}调整顺序">⠿</button>`}<span class="avatar" aria-hidden="true">${escape(Array.from(name(id))[0])}</span><span class="player-name">${escape(name(id))}</span>${result ? `<span class="result-number ${correctOrder[index].id === id ? '' : 'wrong'}" aria-label="数字 ${cardNumber(id)}">${cardNumber(id)}</span>` : `<div class="move-controls"><button data-move="${id}" data-direction="-1" aria-label="将${escape(name(id))}向前移动" ${index === 0 ? 'disabled' : ''}>↑</button><button data-move="${id}" data-direction="1" aria-label="将${escape(name(id))}向后移动" ${index === state.order.length - 1 ? 'disabled' : ''}>↓</button></div>`}</li>`;
  }
  function sortView() {
    return `<section class="sort-area sort-panel"><div class="sort-title"><h2>从 1 的感觉，排到 10</h2></div><ul class="sort-list" aria-label="从小到大的玩家顺序">${state.order.map((id, i) => playerRow(id, i)).join('')}</ul><div class="sort-actions"><button class="primary full" data-action="score">排好了，揭晓数字</button><button class="text-button" data-action="previous-reader">返回补看</button></div><details class="stage-notes"><summary>排序提示</summary><p class="note-line">${escape(name(captain()))}，先请大家依次回答，再从小到大排列。${state.captainPlays ? '记得把自己也排进去。' : ''}<br>按住左侧 ⠿ 把手拖动，或点击 ↑ ↓ 调整顺序。</p></details></section>`;
  }
  function resultView() {
    const result = state.history[state.history.length - 1];
    const sorted = [...state.cards].sort((a, b) => a.number - b.number);
    return `<section class="sort-area result-panel"><div class="result-banner"><div class="eyebrow">${result.perfect ? 'PERFECT CHEMISTRY!' : 'EVERY ANSWER TELLS A STORY.'}</div><h2>${result.perfect ? '全对！脑回路成功接通。' : result.percent >= 60 ? '有点默契，还能更懂彼此。' : '脑洞各有各的方向。'}</h2><div class="percent">${result.percent}<span style="font-size:26px">%</span></div><p class="muted">本轮默契值 · ${result.correct} / ${result.total} 对相对顺序正确</p></div><p class="tiny">队长刚才的排序 · 数字已揭晓</p><ul class="sort-list result-list">${state.order.map((id, i) => playerRow(id, i, true)).join('')}</ul>${!result.perfect ? `<div class="correct-order"><strong>正确顺序</strong>${sorted.map(c => `${escape(name(c.id))}（${c.number}）`).join(' · ')}<br><span class="tiny">橙色表示位置与正确排序不同。</span></div>` : ''}<div class="actions stage-actions"><button class="primary full" data-action="next-round">下一轮，换个队长</button></div></section>`;
  }
  function summaryView() {
    const completed = state.history.length;
    const perfect = state.history.filter(h => h.perfect).length;
    return `<section class="summary"><div class="eyebrow">COUNTLESS ROUNDS. COUNTLESS WILD IDEAS.</div><h1>${completed > 0 && perfect === completed ? '这默契，简直心有灵犀。' : '脑洞已碰撞，快乐不打烊。'}</h1><p class="muted">已经一起完成 ${completed} 轮，想玩多久都可以。<br>${completed ? '比成绩更有趣的，是刚刚那些意想不到的答案。' : '还没完成一轮，先一起开个脑洞吧。'}</p><div class="summary-stats"><div class="stat"><b>${average()}%</b><span>累计默契值</span></div><div class="stat"><b>${perfect} / ${completed}</b><span>排序全对的轮数</span></div></div><div class="actions stage-actions"><button class="secondary" data-action="back-setup">返回准备，重新开始</button><button class="primary" data-action="continue-game">继续本场</button></div>${state.history.map((h, i) => `<div class="history-row"><span>第 ${i + 1} 轮 · 队长 ${escape(name(i % state.names.length))}</span><strong>${h.perfect ? '完美默契' : `${h.percent}% 默契`}</strong></div>`).join('')}<p class="tiny">成绩只统计已揭晓的轮次；未完成的本轮不计分。<br>本游戏使用简化合作规则；默契值按相对顺序正确的比例计算。</p></section>`;
  }
  function resetGame() {
    clearHold();
    pointerSort?.cancel();
    state.round = 0; state.history = []; state.cards = []; state.order = []; state.reader = 0; state.question = null; state.summaryReturnStage = null;
    revealed = false;
  }
  function move(id, direction) {
    const index = state.order.indexOf(id), target = index + direction;
    if (index < 0 || target < 0 || target >= state.order.length) return;
    [state.order[index], state.order[target]] = [state.order[target], state.order[index]];
    render();
    app.querySelector(`[data-move="${id}"][data-direction="${direction}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }
  // Bind once on the persistent main element; patched controls keep working without rebinding.
  app.addEventListener('input', event => {
    if (!event.target.matches('[data-player]')) return;
    state.names[Number(event.target.dataset.player)] = event.target.value;
    persist();
  });
  app.addEventListener('submit', event => {
    if (event.target.id !== 'setup-form') return;
    event.preventDefault();
    if (!state.categories.length) { $('#setup-error').textContent = '至少选一种题库，才能开始游戏。'; return; }
    const names = state.names.map((_, i) => name(i));
    if (new Set(names).size !== names.length) { $('#setup-error').textContent = '名字重复啦，请给每位玩家起个不同的名字。'; return; }
    state.names = names;
    resetGame(); newRound();
  });
  app.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.hasAttribute('data-hold-secret')) { event.preventDefault(); return; }
    if (button.hasAttribute('data-color-player')) { showColors(Number(button.dataset.colorPlayer));
    } else if (button.hasAttribute('data-category')) {
      const c = button.dataset.category;
      state.categories = state.categories.includes(c) ? state.categories.filter(x => x !== c) : [...state.categories, c];
      render();
    } else if (button.hasAttribute('data-action')) action(button.dataset.action);
    else if (button.hasAttribute('data-move')) move(Number(button.dataset.move), Number(button.dataset.direction));
  });
  function clearHold() {
    const finished = hold;
    hold = null;
    if (finished?.kind === 'pointer' && finished.button.hasPointerCapture?.(finished.id)) finished.button.releasePointerCapture(finished.id);
  }
  function finishHold() {
    if (!hold || !revealed || state.stage !== 'deal') return;
    clearHold();
    action('hide-next');
  }
  function startHold(event, kind) {
    const button = event.target.closest('[data-hold-secret]');
    if (hold || !button || button.disabled || !['topic','deal'].includes(state.stage)) return;
    if (kind === 'pointer' && (event.isPrimary === false || (event.button !== undefined && event.button !== 0))) return;
    if (kind === 'key' && (![' ','Enter'].includes(event.key) || event.repeat)) return;
    event.preventDefault();
    hold = {button, kind, id: kind === 'pointer' ? event.pointerId : event.key, captain: state.stage === 'topic'};
    if (kind === 'pointer') button.setPointerCapture?.(event.pointerId);
    if (hold.captain) action('captain-draw');
    else { revealed = true; render(); }
  }
  app.addEventListener('pointerdown', event => startHold(event, 'pointer'));
  app.addEventListener('keydown', event => startHold(event, 'key'));
  document.addEventListener('pointerup', event => { if (hold?.kind === 'pointer' && hold.id === event.pointerId) finishHold(); });
  document.addEventListener('pointercancel', event => { if (hold?.kind === 'pointer' && hold.id === event.pointerId) conceal(); });
  document.addEventListener('keyup', event => { if (hold?.kind === 'key' && hold.id === event.key) { event.preventDefault(); finishHold(); } });
  document.addEventListener('pointermove', event => {
    if (hold?.kind !== 'pointer' || hold.id !== event.pointerId) return;
    const r = hold.button.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.left + r.width || event.clientY < r.top || event.clientY > r.top + r.height) conceal();
  });
  app.addEventListener('pointerout', event => { if (hold?.kind === 'pointer' && event.target === hold.button && !hold.button.contains(event.relatedTarget)) conceal(); });
  app.addEventListener('lostpointercapture', event => { if (hold?.kind === 'pointer' && hold.id === event.pointerId) conceal(); });
  app.addEventListener('focusout', () => { if (hold) conceal(); });
  app.addEventListener('contextmenu', event => { if (event.target.closest('[data-hold-secret]')) event.preventDefault(); });
  function showColors(id) {
    colorPlayer = id;
    $('#color-title').textContent = `给${name(id)}选个颜色`;
    $('#color-options').innerHTML = PLAYER_COLORS.map(c => {
      const owner = state.colors.indexOf(c.id);
      return `<button type="button" class="color-choice" data-color="${c.id}" style="--player-color:${c.color};--player-tint:${c.tint}" aria-pressed="${state.colors[id] === c.id}"><span class="color-swatch" aria-hidden="true"></span><strong>${c.name}</strong><small>${owner === id ? '当前颜色' : owner >= 0 ? `与${escape(name(owner))}交换` : '可选择'}</small></button>`;
    }).join('');
    $('#color-dialog').showModal();
  }
  $('#close-colors').addEventListener('click', () => $('#color-dialog').close());
  $('#color-options').addEventListener('click', event => {
    const button = event.target.closest('[data-color]');
    if (!button || colorPlayer === null) return;
    const chosen = button.dataset.color;
    if (!PLAYER_COLORS.some(c => c.id === chosen)) return;
    const owner = state.colors.indexOf(chosen);
    if (owner >= 0) state.colors[owner] = state.colors[colorPlayer];
    state.colors[colorPlayer] = chosen;
    $('#color-dialog').close();
    render();
  });
  pointerSort = window.TopTenSort.attachPointerSort(app, {
    isEnabled: () => state.stage === 'sort',
    getOrder: () => state.order,
    setOrder: order => { state.order = order; },
    onEnd: () => render(),
  });
  function skipQuestion() {
    clearHold();
    pickQuestion();
    state.stage = 'topic';
    state.reader = 0;
    state.cards = deal(state.names.length, captain(), state.captainPlays);
    state.order = shuffle(state.cards.map(c => c.id));
    revealed = false;
    render();
  }
  function action(type) {
    switch (type) {
      case 'add-player': if (state.names.length < 10) state.names.push(''); state.colors = normalizeColors(state.names.length, state.colors); render(); break;
      case 'remove-player': if (state.names.length > 3) state.names.pop(); state.colors = normalizeColors(state.names.length, state.colors); render(); break;
      case 'skip':
        if (state.stage === 'topic') skipQuestion();
        else if (state.stage === 'deal' || state.stage === 'sort') { conceal(); $('#skip-dialog').showModal(); }
        break;
      case 'captain-draw':
      case 'captain-pass':
        if (state.stage !== 'topic') break;
        state.captainPlays = type === 'captain-draw';
        state.cards = deal(state.names.length, captain(), state.captainPlays);
        state.order = shuffle(state.cards.map(c => c.id));
        state.reader = 0;
        state.stage = 'deal';
        revealed = state.captainPlays;
        render(); break;
      case 'reveal': break;
      case 'hide-next':
        if (state.stage !== 'deal') break;
        clearHold();
        revealed = false;
        state.reader++;
        if (state.reader >= state.cards.length) state.stage = 'sort';
        render(); break;
      case 'previous-reader':
        if (state.stage !== 'deal' && state.stage !== 'sort') break;
        clearHold();
        revealed = false;
        state.reader = Math.max(0, state.reader - 1);
        state.stage = 'deal';
        render(); break;
      case 'score':
        state.history.push(score(state.order, state.cards)); state.stage = 'result'; render(true); break;
      case 'next-round': newRound(); break;
      case 'continue-game':
        state.stage = ['topic', 'deal', 'sort', 'result'].includes(state.summaryReturnStage)
          ? state.summaryReturnStage : state.history.length === state.round ? 'result' : 'topic';
        render(true); break;
      case 'exit': conceal(); $('#exit-dialog').showModal(); break;
      case 'back-setup': resetGame(); state.stage = 'setup'; render(true); break;
      case 'play-again': resetGame(); newRound(); break;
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
    state.summaryReturnStage = state.stage;
    state.stage = 'summary';
    render(true);
  });
  function conceal() { const wasVisible = revealed; clearHold(); revealed = false; if (wasVisible) render(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pointerSort.cancel(); conceal(); } });
  window.addEventListener('blur', () => { pointerSort.cancel(); conceal(); });
  function leaveGame() { resetGame(); state.stage = 'setup'; render(); }
  window.addEventListener('pagehide', leaveGame);
  window.addEventListener('pageshow', event => { if (event.persisted) leaveGame(); });
  render();
})();
