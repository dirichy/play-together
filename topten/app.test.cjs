const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mount } = require('./test-support/browser.cjs');
const SAVE_KEY = 'topten-local-v1';

function press(page,action='reveal',extra={}){page.$(`[data-action="${action}"]`).fire('pointerdown',{pointerId:1,isPrimary:true,button:0,...extra});}
function release(page){page.doc.fire('pointerup',{pointerId:1});}
function chooseCaptain(page,participate){if(participate){press(page,'captain-draw');release(page);}else page.click('[data-action="captain-pass"]');}
function reachDiscussion(page, participate = true) {
  page.submit();
  chooseCaptain(page,participate);
  while (page.state().stage === 'deal') {
    if (!page.$('.secret-number')) {press(page);release(page);}
  }
  assert.equal(page.state().stage, 'discuss');
}
function colorize(page, player, color) {
  page.click(`[data-color-player="${player}"]`);
  page.click(`[data-color="${color}"]`);
}

test('players choose unique colors; occupied colors swap and settings survive reload', () => {
  let page = mount();
  const original = page.state().colors;
  colorize(page, 0, original[2]);
  assert.equal(page.state().colors[0], original[2]);
  assert.equal(page.state().colors[2], original[0]);
  assert.equal(new Set(page.state().colors).size, 4);
  for (let count = 4; count < 10; count++) page.click('[data-action="add-player"]');
  assert.equal(new Set(page.state().colors).size, 10);
  const chosen = page.state().colors;
  reachDiscussion(page);
  page = mount(page.storage);
  assert.equal(page.state().stage, 'setup');
  assert.deepEqual(page.state().colors, chosen);
  assert.equal(page.state().names.length, 10);
});

test('page leave, browser back and reload clear the game while keeping player settings', () => {
  let page = mount();
  const input = page.$('[data-player="0"]'); input.value = '小明'; input.fire('input');
  colorize(page, 0, 'purple');
  reachDiscussion(page);
  page.click('[data-action="reveal-round"]');page.click('#confirm-reveal'); page.click('[data-action="next-round"]');
  assert.equal(page.state().round, 2);
  const preferences = JSON.parse(page.storage.get(SAVE_KEY));
  assert.deepEqual(Object.keys(preferences).sort(), ['categories','colors','names']);
  page = mount(page.storage);
  assert.equal(page.state().stage, 'setup');assert.equal(page.state().round, 0);
  assert.equal(page.state().names[0], '小明');assert.equal(page.state().colors[0], 'purple');
  reachDiscussion(page);page.win.fire('pagehide');
  assert.equal(page.state().stage, 'setup');assert.equal(page.state().cards.length, 0);
  page.win.fire('pageshow', {persisted:true});assert.equal(page.state().round, 0);
  page.submit(); press(page,'captain-draw');release(page);
  page.win.fire('blur');assert.equal(page.$('.secret-number'), null);assert.equal(page.state().stage, 'deal');
  page.win.fire('pageshow', {persisted:true});assert.equal(page.state().stage, 'setup');
});

test('old saved sessions import only names and categories, never previous game progress', () => {
  const old = {names:['甲','乙','丙'], categories:['台词表演'], stage:'result', round:99, cards:[{id:1,number:7}], history:[{percent:100}], order:[1], used:['A001']};
  const page = mount(new Map([[SAVE_KEY, JSON.stringify(old)]]));
  assert.equal(page.state().stage, 'setup');assert.equal(page.state().round, 0);
  assert.deepEqual(page.state().names, old.names);assert.deepEqual(page.state().categories, old.categories);
  assert.equal(new Set(page.state().colors).size, 3);
});

test('skipping during discussion preserves the deal on cancel and keeps the same captain on confirm', () => {
  const page = mount();
  reachDiscussion(page, false);
  const {cards, question} = page.state();
  assert.deepEqual(cards.map(card => card.id), [1, 2, 3]);
  page.click('[data-action="skip"]');
  page.click('#cancel-skip');
  assert.deepEqual(page.state().cards, cards);
  assert.equal(page.state().question.id, question.id);
  page.click('[data-action="skip"]');
  page.click('#confirm-skip');
  assert.equal(page.state().stage, 'topic');
  assert.equal(page.state().round, 1);
  assert.notEqual(page.state().question.id, question.id);
  assert.equal(page.$('.secret-number'), null);
});

test('twelve rounds keep rotating captains and player colors, then a fresh visit starts over', () => {
  const page = mount();page.submit();const colors = page.state().colors;
  for (let round=1;round<=12;round++) {
    assert.equal(page.state().round, round);
    chooseCaptain(page,round%2);
    const expected = round%2 ? (round-1)%4 : round%4;
    assert.equal(page.state().cards[0].id, expected);
    while (page.state().stage === 'deal') {
      if (!page.$('.secret-number')) {press(page);release(page);}
      }
    page.click('[data-action="reveal-round"]');page.click('#confirm-reveal');
    assert.deepEqual(page.root.querySelectorAll('.result-number').map(node=>Number(node.textContent)),page.state().cards.map(card=>card.number));
    page.click('[data-action="next-round"]');assert.equal(page.state().stage,'topic');
    assert.deepEqual(page.state().colors, colors);
  }
  assert.equal(page.state().round,13);
  const reopened = mount(page.storage);assert.equal(reopened.state().round,0);assert.deepEqual(reopened.state().colors,colors);
});

test('release advances once, previous reader preserves numbers, and captain uses the same card layout',()=>{
  const page=mount();page.submit();page.click('[data-action="captain-draw"]');assert.equal(page.state().stage,'topic');
  const card=page.$('.player-secret'),button=page.$('[data-action="captain-draw"]');
  press(page,'captain-draw');assert.ok(page.$('.secret-number'));assert.equal(page.$('.player-secret'),card);assert.equal(page.$('[data-action="captain-draw"]'),button);
  const cards=page.state().cards,captainNumber=page.$('.secret-number').textContent;
  release(page);assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,1);
  release(page);assert.equal(page.state().reader,1);
  page.click('[data-action="reveal"]');assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,1);
  page.click('[data-action="previous-reader"]');assert.equal(page.state().reader,0);assert.equal(page.$('.secret-number'),null);
  assert.ok(page.$('[data-action="hide-next"]'));
  press(page);assert.equal(page.$('.secret-number').textContent,captainNumber);assert.deepEqual(page.state().cards,cards);
  release(page);assert.equal(page.state().reader,1);
  const reveal=page.$('[data-action="reveal"]');press(page);assert.ok(page.$('.secret-number'));assert.equal(page.$('[data-action="reveal"]'),reveal);
  press(page);assert.deepEqual(page.state().cards,cards);release(page);assert.equal(page.state().reader,2);assert.equal(page.$('.secret-number'),null);
  page.click('[data-action="previous-reader"]');assert.equal(page.state().reader,1);
  press(page);page.doc.fire('pointercancel',{pointerId:1});release(page);assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,1);
  const next=page.$('[data-action="reveal"]');next.getBoundingClientRect=()=>({top:0,left:0,width:100,height:50});
  press(page);page.doc.fire('pointermove',{pointerId:1,clientX:200,clientY:20});release(page);assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,1);
  next.fire('keydown',{key:' '});assert.ok(page.$('.secret-number'));next.fire('keydown',{key:' ',repeat:true});
  page.doc.fire('keyup',{key:' '});next.fire('click');assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,2);
  press(page);page.win.fire('blur');release(page);assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,2);
  press(page);page.doc.hidden=true;page.doc.fire('visibilitychange');release(page);assert.equal(page.$('.secret-number'),null);assert.equal(page.state().reader,2);
  const leavingButton=page.$('[data-action="reveal"]');press(page);page.win.fire('pagehide');assert.equal(leavingButton.hasPointerCapture(1),false);assert.equal(page.state().stage,'setup');assert.equal(page.$('.secret-number'),null);
});
test('last reader can return from discussion without changing the cards',()=>{
  const page=mount();reachDiscussion(page);const cards=page.state().cards;
  page.click('[data-action="previous-reader"]');assert.equal(page.state().reader,cards.length-1);assert.equal(page.$('.secret-number'),null);
  const button=page.$('[data-action="reveal"]'),card=page.$('.player-secret'),content=page.$('.secret-content'),question=page.$('.question-card');
  press(page);assert.equal(button.hasPointerCapture(1),true);
  assert.equal(page.$('[data-action="reveal"]'),button);assert.equal(page.$('.player-secret'),card);assert.equal(page.$('.secret-content'),content);assert.equal(page.$('.question-card'),question);
  assert.equal(page.$('.secret-number').textContent,String(cards.at(-1).number));
  button.fire('pointerup',{pointerId:1});assert.equal(button.hasPointerCapture(1),false);
  page.root.fire('lostpointercapture',{pointerId:1});

  assert.equal(page.state().stage,'discuss');assert.deepEqual(page.state().cards,cards);
  page.click('[data-action="previous-reader"]');page.click('[data-action="previous-reader"]');assert.equal(page.state().reader,cards.length-2);
});
test('skipping captain starts with the next player; first player cannot go back outside the deal',()=>{
  const page=mount();page.submit();page.click('[data-action="captain-pass"]');
  assert.equal(page.state().cards[0].id,1);assert.equal(page.state().reader,0);assert.equal(page.$('[data-action="previous-reader"]').disabled,true);
  press(page);page.doc.fire('pointerup',{pointerId:2});assert.ok(page.$('.secret-number'));assert.equal(page.state().reader,0);
  release(page);assert.equal(page.state().reader,1);page.click('[data-action="previous-reader"]');assert.equal(page.state().reader,0);
});

function personalPage(self=0){
  const page=mount();page.click('[data-mode="personal"]');
  page.$('#session-date').value='2026-12-05';page.$('#session-date').fire('input');
  page.$('#session-offset').value='0';page.$('#session-offset').fire('input');
  page.$('#setup-self').value=String(self);page.$('#setup-self').fire('change');page.submit();return page;
}
test('personal phones see the same question/cards while only revealing their own number and never auto passing',()=>{
  const a=personalPage(0),b=personalPage(1);
  assert.deepEqual(a.state().cards,b.state().cards);assert.deepEqual(a.state().question,b.state().question);assert.equal(a.state().signature,b.state().signature);
  const card=b.$('.player-secret'),button=b.$('[data-action="reveal"]');
  press(b);assert.equal(b.$('.secret-number').textContent,String(b.state().cards.find(c=>c.id===1).number));
  assert.equal(b.root.querySelectorAll('.secret-number').length,1);assert.equal(b.$('.player-secret'),card);assert.equal(b.$('[data-action="reveal"]'),button);
  release(b);assert.equal(b.$('.secret-number'),null);assert.equal(b.state().stage,'topic');assert.equal(b.state().self,1);assert.equal(b.state().offset,0);
  press(a);release(a);assert.deepEqual(a.state().cards,b.state().cards);
  a.click('[data-action="reveal-round"]');a.click('#confirm-reveal');
  assert.equal(a.state().stage,'result');
  assert.equal(b.state().stage,'topic');
  b.click('[data-action="reveal-round"]');b.click('#confirm-reveal');
  assert.deepEqual(a.root.querySelectorAll('.result-number').map(n=>n.textContent),b.root.querySelectorAll('.result-number').map(n=>n.textContent));
});
test('only the captain can skip viewing their own number, while everyone can reveal the full deal',()=>{
  const captain=personalPage(0),player=personalPage(1);
  const cards=captain.state().cards;
  assert.equal(player.$('[data-action="toggle-captain-secret"]'),null);
  captain.click('[data-action="toggle-captain-secret"]');
  assert.equal(captain.$('[data-hold-secret]').disabled,true);
  press(captain);
  assert.equal(captain.$('.secret-number'),null);
  captain.click('[data-action="toggle-captain-secret"]');
  assert.equal(captain.$('[data-hold-secret]').disabled,false);
  captain.click('[data-action="toggle-captain-secret"]');
  captain.click('[data-action="reveal-round"]');
  captain.click('#confirm-reveal');
  assert.deepEqual(captain.root.querySelectorAll('.result-number').map(node=>Number(node.textContent)),cards.map(card=>card.number));
  captain.click('[data-action="next-round"]');
  assert.equal(captain.$('[data-hold-secret]').disabled,false);
});
test('one game is one deal; skipping adds player count and retains captain, next game adds one',()=>{
  const a=personalPage(0),b=personalPage(1),firstQuestion=a.state().question.id;
  a.click('[data-action="skip"]');assert.equal(a.state().offset,4);assert.notEqual(a.state().question.id,firstQuestion);
  b.$('#personal-offset').value='4';b.$('#personal-round-form').fire('submit');
  assert.deepEqual(a.state().cards,b.state().cards);assert.equal(a.state().signature,b.state().signature);
  for(const page of [a,b]){
    assert.equal(page.$('[data-action="next-round"]'),null);
    page.click('[data-action="reveal-round"]');page.click('#confirm-reveal');
    assert.equal(page.root.querySelectorAll('.result-number').length,4);
    page.click('[data-action="next-round"]');
    assert.equal(page.$('.result-number'),null);
    assert.equal(page.state().offset,5);
    assert.ok(page.$('.game-meta').textContent.includes('玩家 2'));
  }
  assert.deepEqual(a.state().cards,b.state().cards);
});
test('settings import aligns names, colors and date session; invalid import or game id preserves current state',()=>{
  const a=mount();a.click('[data-mode="personal"]');a.$('[data-player="0"]').value='甲';a.$('[data-player="0"]').fire('input');
  a.$('#session-offset').value='8';a.$('#session-offset').fire('input');a.click('[data-mode="personal"]');
  const b=mount();b.click('[data-mode="personal"]');b.$('#join-settings').value=a.$('#share-settings').value;b.click('[data-action="load-settings"]');
  assert.deepEqual(b.state().names,a.state().names.map((name,i)=>name||`玩家 ${i+1}`));assert.equal(b.state().offset,8);
  const before=b.state();b.$('#join-settings').value='{broken';b.click('[data-action="load-settings"]');assert.deepEqual(b.state().names,before.names);assert.equal(b.state().offset,8);
  b.$('#setup-self').value='1';b.$('#setup-self').fire('change');b.submit();const active=b.state();b.$('#personal-offset').value='-1';b.$('#personal-round-form').fire('submit');assert.equal(b.state().offset,active.offset);assert.ok(b.$('#round-error').textContent);
  b.win.fire('pagehide');assert.equal(b.state().stage,'setup');b.submit();assert.equal(b.state().offset,8);assert.deepEqual(b.state().cards,active.cards);
});

test('personal link loads the exact setup, requires a player choice and reproduces the current deal',()=>{
  const host=mount();host.click('[data-mode="personal"]');
  host.$('#session-date').value='2026-12-05';host.$('#session-date').fire('input');host.$('#session-offset').value='8';host.$('#session-offset').fire('input');
  host.$('[data-player="0"]').value='甲 & 🏦';host.$('[data-player="0"]').fire('input');
  const href=host.$('#share-link').value,guest=mount(new Map(),href);
  assert.equal(guest.state().deviceMode,'personal');assert.equal(guest.state().offset,8);assert.equal(guest.state().names[0],'甲 & 🏦');assert.equal(guest.state().self,-1);
  assert.equal(guest.win.location.hash,'');guest.submit();assert.equal(guest.state().stage,'setup');assert.ok(guest.$('#setup-error').textContent.includes('选择'));
  guest.$('#setup-self').value='2';guest.$('#setup-self').fire('change');guest.submit();host.submit();
  assert.deepEqual(guest.state().cards,host.state().cards);assert.equal(guest.state().signature,host.state().signature);assert.equal(guest.state().self,2);
  const reopened=mount(guest.storage,guest.win.location.href);assert.equal(reopened.state().stage,'setup');assert.equal(reopened.state().offset,8);
});
test('wrong or malformed personal link does not replace settings, and hash navigation accepts a valid setup',()=>{
  const L=require('../lib/session-link.js'),base='https://example.test/project/topten/';
  const host=mount();host.click('[data-mode="personal"]');host.$('[data-player="0"]').value='朋友';host.$('[data-player="0"]').fire('input');
  const initial=mount(),wrong=mount(initial.storage,L.create(base,'codenames','x'));
  assert.deepEqual(wrong.state().names,initial.state().names);assert.ok(wrong.$('#setup-error').textContent.includes('失败'));
  wrong.win.location=new URL(host.$('#share-link').value);wrong.win.fire('hashchange');
  assert.equal(wrong.state().names[0],'朋友');assert.equal(wrong.state().self,-1);assert.equal(wrong.win.location.hash,'');
});

test('sharing from an active personal game includes the current skipped game id',()=>{
  const host=personalPage(0);host.click('[data-action="skip"]');
  const link=host.$('[data-share-current]');assert.ok(link);
  const guest=mount(new Map(),link.getAttribute('href'));assert.equal(guest.state().offset,4);
  guest.$('#setup-self').value='1';guest.$('#setup-self').fire('change');guest.submit();
  assert.deepEqual(guest.state().cards,host.state().cards);assert.equal(guest.state().question.id,host.state().question.id);
});

test('confirming reveal is required before displaying numbers and starting the next round',()=>{
  for(const device of ['shared','personal']){
    const page=device==='shared'?mount():personalPage(1);
    if(device==='shared')reachDiscussion(page,false);
    const {stage,cards}=page.state();
    assert.equal(page.$('[data-action="next-round"]'),null);
    page.click('[data-action="reveal-round"]');assert.equal(page.$('#reveal-dialog').open,true);
    assert.equal(page.$('.result-number'),null);
    page.click('#cancel-reveal');assert.equal(page.state().stage,stage);assert.deepEqual(page.state().cards,cards);
    page.click('[data-action="reveal-round"]');page.$('#reveal-dialog').fire('cancel');page.$('#reveal-dialog').close();page.click('#confirm-reveal');
    assert.equal(page.state().stage,stage);assert.equal(page.$('.result-number'),null);
    page.click('[data-action="reveal-round"]');page.click('#confirm-reveal');assert.equal(page.state().stage,'result');
    assert.deepEqual(page.root.querySelectorAll('.result-number').map(n=>Number(n.textContent)),cards.map(card=>card.number));
    assert.ok(page.$('[data-action="next-round"]'));
  }
});
test('leaving a game dismisses a pending reveal so later clicks cannot expose another game',()=>{
  const page=mount();reachDiscussion(page);page.click('[data-action="reveal-round"]');page.win.fire('pagehide');
  assert.equal(page.$('#reveal-dialog').open,false);assert.equal(page.state().stage,'setup');
  page.click('#confirm-reveal');assert.equal(page.state().stage,'setup');assert.equal(page.$('.result-number'),null);
});

test('new preparation uses today across midnight while active and shared sessions keep their date',()=>{
  let date='2026-12-05';const today=()=>date;
  const page=mount(new Map(),undefined,today);
  page.click('[data-mode="personal"]');
  page.$('#session-offset').value='3';page.$('#session-offset').fire('input');
  const link=page.$('#share-link').value;
  page.submit();
  const active=page.state();
  date='2026-12-06';page.doc.fire('visibilitychange');
  assert.equal(page.state().date,active.date);assert.equal(page.state().offset,3);
  const reopened=mount(new Map(page.storage),undefined,today);
  assert.equal(reopened.state().date,date);assert.equal(reopened.state().offset,0);
  page.click('[data-action="exit"]');page.click('#confirm-exit');
  assert.equal(page.state().date,date);assert.equal(page.state().offset,0);
  assert.deepEqual(page.state().names,active.names);assert.equal(page.state().self,active.self);
  const guest=mount(new Map(),link,today);
  assert.equal(guest.state().date,active.date);assert.equal(guest.state().offset,3);
  date='2026-12-07';guest.doc.fire('visibilitychange');
  assert.equal(guest.state().date,date);assert.equal(guest.state().offset,0);
});
