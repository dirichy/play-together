const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mount } = require('./test-support/browser.cjs');
const SAVE_KEY = 'topten-local-v1';

function reachSort(page, participate = true) {
  page.submit();
  page.click(`[data-action="${participate ? 'captain-draw' : 'captain-pass'}"]`);
  while (page.state().stage === 'deal') {
    if (!page.$('.secret-number')) page.click('[data-action="reveal"]');
    page.click('[data-action="hide-next"]');
  }
  assert.equal(page.state().stage, 'sort');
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
  reachSort(page);
  page = mount(page.storage);
  assert.equal(page.state().stage, 'setup');
  assert.deepEqual(page.state().colors, chosen);
  assert.equal(page.state().names.length, 10);
});

test('page leave, browser back and reload clear the game while keeping player settings', () => {
  let page = mount();
  const input = page.$('[data-player="0"]'); input.value = '小明'; input.fire('input');
  colorize(page, 0, 'purple');
  reachSort(page);
  page.click('[data-action="score"]'); page.click('[data-action="next-round"]');
  assert.equal(page.state().round, 2);
  const preferences = JSON.parse(page.storage.get(SAVE_KEY));
  assert.deepEqual(Object.keys(preferences).sort(), ['categories','colors','names']);
  page = mount(page.storage);
  assert.equal(page.state().stage, 'setup');assert.equal(page.state().round, 0);
  assert.equal(page.state().names[0], '小明');assert.equal(page.state().colors[0], 'purple');
  reachSort(page);page.win.fire('pagehide');
  assert.equal(page.state().stage, 'setup');assert.equal(page.state().cards.length, 0);
  page.win.fire('pageshow', {persisted:true});assert.equal(page.state().history.length, 0);
  page.submit(); page.click('[data-action="captain-draw"]');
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

test('touch handle sorting works in both directions, cleans the ghost and can be cancelled', () => {
  const page = mount();reachSort(page);
  const original = page.state().order;
  const first = page.$(`[data-id="${original[0]}"]`), handle = first.querySelector('[data-drag-handle]');
  page.pointer('pointerdown', handle, 120);
  page.pointer('pointermove', page.root, 370);
  assert.deepEqual(page.state().order, [...original.slice(1), original[0]]);
  assert.ok(page.$('.sort-ghost'));assert.equal(page.root.hasPointerCapture(1), true);
  page.pointer('pointerup', page.root, 370);
  assert.equal(page.$('.sort-ghost'), null);assert.equal(page.root.hasPointerCapture(1), false);
  assert.equal(page.$(`[data-id="${original[0]}"]`), first);
  page.pointer('pointerdown', first.querySelector('[data-drag-handle]'), 370);
  page.pointer('pointermove', page.root, 100);
  assert.deepEqual(page.state().order, original);
  page.pointer('pointercancel', page.root, 100);
  assert.deepEqual(page.state().order, [...original.slice(1), original[0]]);
  assert.equal(page.$('.sort-ghost'), null);
});

test('touching the player name permits scrolling; mouse and movement buttons still sort', () => {
  const page = mount();reachSort(page);
  const original = page.state().order;
  const name = page.$(`[data-id="${original[0]}"]`).querySelector('.player-name');
  page.pointer('pointerdown', name, 120);page.pointer('pointermove', page.root, 370);
  assert.deepEqual(page.state().order, original);assert.equal(page.root.hasPointerCapture(1), false);
  page.pointer('pointerdown', name, 120, {pointerType:'mouse'});
  page.pointer('pointermove', page.root, 370, {pointerType:'mouse'});
  page.pointer('pointerup', page.root, 370, {pointerType:'mouse'});
  assert.equal(page.state().order.at(-1), original[0]);
  page.click(`[data-move="${original[0]}"][data-direction="-1"]`);
  assert.equal(page.state().order.indexOf(original[0]), original.length-2);
});

test('touch sorting auto-scrolls near the viewport edge and stops after release', () => {
  const page = mount();reachSort(page);
  const handle = page.$(`[data-id="${page.state().order[0]}"]`).querySelector('[data-drag-handle]');
  page.pointer('pointerdown', handle, 120);page.pointer('pointermove', page.root, 590);
  page.frame();assert.ok(page.win.scrollY > 0);
  page.pointer('pointerup', page.root, 590);const scroll = page.win.scrollY;
  page.frame();assert.equal(page.win.scrollY, scroll);assert.equal(page.$('.sort-ghost'), null);
});

test('leaving during a touch drag removes floating cards, stops scrolling and clears the round', () => {
  const page = mount();reachSort(page);
  const handle = page.$(`[data-id="${page.state().order[0]}"]`).querySelector('[data-drag-handle]');
  page.pointer('pointerdown', handle, 120);page.pointer('pointermove', page.root, 590);
  assert.ok(page.$('.sort-ghost'));
  page.win.fire('pagehide');
  assert.equal(page.$('.sort-ghost'), null);assert.equal(page.state().stage, 'setup');
  assert.deepEqual(page.state().order, []);assert.deepEqual(page.state().cards, []);
  const scroll = page.win.scrollY;page.frame();assert.equal(page.win.scrollY, scroll);
});

test('twelve rounds keep rotating captains and player colors, then a fresh visit starts over', () => {
  const page = mount();page.submit();const colors = page.state().colors;
  for (let round=1;round<=12;round++) {
    assert.equal(page.state().round, round);
    page.click(`[data-action="${round%2 ? 'captain-draw' : 'captain-pass'}"]`);
    const expected = round%2 ? (round-1)%4 : round%4;
    assert.equal(page.state().cards[0].id, expected);
    while (page.state().stage === 'deal') {
      if (!page.$('.secret-number')) page.click('[data-action="reveal"]');
      page.click('[data-action="hide-next"]');
    }
    const target = [...page.state().cards].sort((a,b)=>a.number-b.number).map(c=>c.id);
    target.forEach((id,index)=>{while(page.state().order.indexOf(id)>index)page.click(`[data-move="${id}"][data-direction="-1"]`);});
    page.click('[data-action="score"]');
    assert.equal(page.state().history.at(-1).percent,100);
    page.click('[data-action="next-round"]');assert.equal(page.state().stage,'topic');
    assert.deepEqual(page.state().colors, colors);
  }
  assert.equal(page.state().round,13);assert.equal(page.state().history.length,12);
  const reopened = mount(page.storage);assert.equal(reopened.state().round,0);assert.deepEqual(reopened.state().colors,colors);
});
