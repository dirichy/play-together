const {test}=require('node:test'),assert=require('node:assert/strict');
const {mount}=require('./test-support/browser.cjs');
const D=require('./core.js'),words=require('../data/words/common-zh.js');
function join(page,code){page.input('#join-code',code);page.$('#join-form').fire('submit');}
test('prepare replacements and first team are encoded, active reveals and undo persist on the table',()=>{
  let page=mount();assert.equal(page.$('#board').querySelectorAll('.card').length,25);
  const before=page.state().cards.map(c=>c.word),code=page.$('#game-code').value;page.click('[data-card="2"]');
  assert.notEqual(page.state().cards[2].word,before[2]);assert.notEqual(page.$('#game-code').value,code);
  assert.deepEqual(page.state().cards.filter((_,i)=>i!==2).map(c=>c.word),before.filter((_,i)=>i!==2));
  page.$('#first-team').value='blue';page.$('#first-team').fire('change');assert.equal(page.state().first,'blue');
  assert.equal(page.state().cards.filter(c=>c.identity==='blue').length,9);
  assert.deepEqual(D.fromCode(page.$('#game-code').value).cards,page.state().cards);
  page.click('#start-game');assert.equal(page.$('#prepare').hidden,true);
  const activeCode=page.$('#game-code').value;page.click('[data-card="0"]');assert.equal(page.state().history.length,1);
  const card=page.$('[data-card="0"]');
  assert.equal(card.getAttribute('data-covered'),'true');assert.equal(card.querySelector('.word').textContent,'');
  const toggle=page.$('#show-revealed');toggle.checked=true;toggle.fire('change');
  assert.equal(card.getAttribute('data-covered'),'false');assert.equal(card.querySelector('.word').textContent,page.state().cards[0].word);
  toggle.checked=false;toggle.fire('change');assert.equal(card.getAttribute('data-covered'),'true');
  assert.equal(page.$('#game-code').value,activeCode);
  page.click('[data-card="0"]');assert.equal(page.state().history.length,1);page.click('#undo');assert.equal(page.state().history.length,0);
  assert.equal(page.$('[data-card="0"]').getAttribute('data-identity'),null);
  page=mount(page.storage);assert.equal(page.state().phase,'active');assert.equal(page.$('[data-card="0"]').getAttribute('data-identity'),null);
});
test('captain marks and undoes reveals locally while keeping identities visible',()=>{
  const table=mount();table.click('[data-card="0"]');table.click('[data-card="10"]');table.click('#start-game');
  let captain=mount();join(captain,table.$('#game-code').value);assert.deepEqual(captain.state().cards,table.state().cards);
  captain.click('[data-view-button="key"]');captain.click('#confirm-restart');
  const cards=captain.$('#board').querySelectorAll('.card');cards.forEach((card,i)=>assert.equal(card.getAttribute('data-identity'),table.state().cards[i].identity));
  const red=table.state().cards.findIndex(card=>card.identity==='red'),selector=`[data-card="${red}"]`;
  captain.click(selector);captain.click(selector);assert.deepEqual(captain.state().history,[red]);
  assert.equal(captain.$(selector).getAttribute('data-revealed'),'true');
  assert.equal(captain.$(selector).getAttribute('data-covered'),'true');
  assert.equal(captain.$('#red-left').textContent,'8');assert.equal(table.$('#red-left').textContent,'9');
  captain.win.fire('blur');captain.doc.fire('visibilitychange');assert.ok(cards[0].getAttribute('data-identity'));
  captain=mount(captain.storage);assert.equal(captain.$(selector).getAttribute('data-revealed'),'true');
  assert.equal(captain.$(selector).getAttribute('data-identity'),'red');
  captain.click('#undo');assert.deepEqual(captain.state().history,[]);
  assert.equal(captain.$(selector).getAttribute('data-covered'),'false');
  assert.equal(captain.$(selector).getAttribute('data-identity'),'red');
  assert.equal(captain.$('#red-left').textContent,'9');
  table.click(selector);assert.deepEqual(table.state().history,[red]);assert.deepEqual(captain.state().history,[]);
  captain.click('[data-view-button="table"]');assert.equal(captain.$(selector).getAttribute('data-identity'),null);
  table.click('#new-game');table.click('#confirm-restart');assert.notEqual(table.$('#game-code').value,captain.$('#game-code').value);
});
test('captain can start a date-generated board from the identity view',()=>{
  const captain=mount();const initial=captain.state();
  captain.click('[data-view-button="key"]');captain.click('#confirm-restart');
  captain.click('[data-card="0"]');assert.deepEqual(captain.state(),initial);
  assert.equal(captain.$('#prepare').hidden,false);
  captain.click('#start-game');captain.click('[data-card="0"]');
  assert.equal(captain.state().phase,'active');assert.deepEqual(captain.state().history,[0]);
});
test('joining same code preserves marks, changed code confirms replacement, errors do not erase the game',()=>{
  const page=mount();page.click('#start-game');page.click('[data-card="0"]');const current=page.state(),ownCode=page.$('#game-code').value;
  join(page,ownCode);assert.deepEqual(page.state(),current);assert.ok(page.$('#share-message').textContent.includes('同一局'));
  join(page,'broken');assert.deepEqual(page.state(),current);assert.ok(page.$('#share-message').textContent.includes('无效'));
  const next=D.dailyGame(words,'blue','2026-12-05',67),code=D.gameCode(next);
  join(page,code);assert.equal(page.$('#restart-dialog').open,true);page.click('#cancel-restart');assert.deepEqual(page.state(),current);
  join(page,code);page.click('#confirm-restart');assert.deepEqual(page.state().cards,next.cards);assert.equal(page.state().history.length,0);
  page.click('#copy-code');assert.ok(page.$('#share-message').textContent.includes('复制'));
});
test('assassin can be corrected; new game confirms; corrupt saves and blocked storage are handled',()=>{
  const page=mount();page.click('#start-game');const assassin=page.state().cards.findIndex(c=>c.identity==='assassin');
  page.click(`[data-card="${assassin}"]`);assert.ok(page.$('#message').textContent.includes('刺客'));page.click('#undo');assert.equal(page.$('#message').textContent,'');
  const before=page.state();page.click('#new-game');page.click('#cancel-restart');assert.deepEqual(page.state(),before);
  page.click('#new-game');page.click('#confirm-restart');assert.equal(page.state().phase,'prepare');assert.equal(page.state().history.length,0);
  const blocked=mount(new Map(),true);assert.equal(blocked.$('#storage-warning').hidden,false);
  const corrupt=mount(new Map([['codenames-local','{"invalid":true}']]));assert.equal(corrupt.state().cards.length,25);
});

test('independent phones use date sessions and matching swaps; offset advances and invalid inputs preserve the game',()=>{
  let a=mount(),b=mount();
  for(const page of [a,b]){
    page.input('#seed-date','2026-12-05');page.input('#seed-offset','3');page.$('#daily-form').fire('submit');
    assert.equal(page.state().daily.offset,3);assert.ok(page.$('#daily-state').textContent.includes('2026-12-05#3'));
  }
  assert.deepEqual(a.state().cards,b.state().cards);
  for(const index of [3,9,3]){a.click(`[data-card="${index}"]`);b.click(`[data-card="${index}"]`);assert.deepEqual(a.state().cards,b.state().cards);}
  b=mount(b.storage);a.click('[data-card="7"]');b.click('[data-card="7"]');assert.deepEqual(a.state().cards,b.state().cards);
  b.click('[data-view-button="key"]');b.click('#confirm-restart');assert.ok(b.$('[data-card="0"]').getAttribute('data-identity'));
  const before=a.state();a.input('#seed-date','2026-02-29');a.$('#daily-form').fire('submit');assert.deepEqual(a.state(),before);
  a.input('#seed-date','2026-12-05');a.input('#seed-offset','-1');a.$('#daily-form').fire('submit');assert.deepEqual(a.state(),before);
  a.click('#shuffle-words');assert.equal(a.state().daily.offset,4);assert.notDeepEqual(a.state().cards,b.state().cards);
  a.click('#start-game');a.click('[data-card="0"]');const active=a.state();
  a.input('#seed-offset','5');a.$('#daily-form').fire('submit');a.click('#cancel-restart');assert.deepEqual(a.state(),active);
});

test('synchronous swaps apply in event order and keep controls mounted',()=>{
  const page=mount(),other=mount(),cards=page.$('#board').querySelectorAll('.card');
  page.click('[data-card="0"]');page.click('[data-card="1"]');
  other.click('[data-card="0"]');other.click('[data-card="1"]');assert.deepEqual(page.state().cards,other.state().cards);
  assert.equal(page.$('[data-card="0"]'),cards[0]);assert.equal(page.$('[data-card="1"]'),cards[1]);assert.equal(page.$('[data-card="1"]').disabled,false);
});

test('shared link opens the exact replacement board and does not restore old board on refresh',()=>{
  const host=mount();host.click('[data-card="0"]');host.click('[data-card="24"]');host.click('#start-game');
  const href=host.$('#game-link').value;
  const guest=mount(new Map(),false,href);
  assert.deepEqual(guest.state().cards,host.state().cards);assert.equal(guest.$('[data-card="0"]').getAttribute('data-identity'),null);
  assert.equal(!!guest.$('#restart-dialog').open,false);guest.click('[data-view-button="key"]');guest.click('#confirm-restart');assert.ok(guest.$('[data-card="0"]').getAttribute('data-identity'));
  assert.equal(guest.win.location.hash,'');assert.ok(guest.$('#share-message').textContent.includes('桌面'));
  guest.click('[data-view-button="table"]');guest.click('[data-card="0"]');
  const reopened=mount(guest.storage,false,guest.win.location.href);assert.equal(reopened.state().history.length,1);
  guest.click('#new-game');guest.click('#confirm-restart');assert.notEqual(guest.$('#game-link').value,href);
});
test('invalid link keeps existing game; same-game link preserves marks and hash navigation loads a new one',()=>{
  const L=require('../lib/session-link.js');
  const page=mount();page.click('#start-game');page.click('[data-card="0"]');const before=page.state();
  const bad=L.create(page.win.location.href,'codenames','{broken');const failed=mount(page.storage,false,bad);
  assert.deepEqual(failed.state(),before);assert.ok(failed.$('#share-message').textContent.includes('失败'));
  const same=mount(page.storage,false,page.$('#game-link').value);assert.equal(same.state().history.length,1);
  const host=mount();host.click('#shuffle-words');same.win.location=new URL(host.$('#game-link').value);same.win.fire('hashchange');
  assert.deepEqual(same.state().cards,host.state().cards);assert.equal(same.win.location.hash,'');
});

test('entering captain view requires explicit confirmation; cancel and escape never reveal identities',()=>{
  const page=mount();page.click('#start-game');const before=page.state();
  page.click('[data-view-button="key"]');assert.equal(page.$('#restart-dialog').open,true);
  assert.ok(page.$('#restart-text').textContent.includes('刺客'));assert.equal(page.$('[data-view-button="table"]').getAttribute('aria-pressed'),'true');
  for(const card of page.$('#board').querySelectorAll('.card'))assert.equal(card.getAttribute('data-identity'),null);
  assert.equal(page.storage.get('codenames-view'),'table');page.click('#cancel-restart');assert.deepEqual(page.state(),before);
  page.click('[data-view-button="key"]');page.$('#restart-dialog').fire('cancel');page.$('#restart-dialog').close();
  page.click('#confirm-restart');assert.equal(page.$('[data-card="0"]').getAttribute('data-identity'),null);
  page.click('[data-view-button="key"]');page.click('#confirm-restart');assert.ok(page.$('[data-card="0"]').getAttribute('data-identity'));
  page.click('[data-view-button="table"]');assert.equal(page.$('#restart-dialog').open,false);assert.equal(page.$('[data-card="0"]').getAttribute('data-identity'),null);
});
test('links always open in table view, even on a captain device, and only switching views opens confirmation',()=>{
  const host=mount();host.click('#start-game');const guest=mount(new Map(),false,host.$('#game-link').value);
  assert.equal(!!guest.$('#restart-dialog').open,false);assert.equal(guest.$('[data-card="0"]').getAttribute('data-identity'),null);
  assert.equal(guest.storage.get('codenames-view'),'table');
  guest.click('[data-view-button="key"]');assert.equal(guest.$('#restart-dialog').open,true);guest.click('#confirm-restart');
  assert.ok(guest.$('[data-card="0"]').getAttribute('data-identity'));
  guest.win.location=new URL(host.$('#game-link').value);guest.win.fire('hashchange');
  assert.equal(guest.$('[data-card="0"]').getAttribute('data-identity'),null);assert.equal(!!guest.$('#restart-dialog').open,false);
  assert.equal(guest.storage.get('codenames-view'),'table');
});

test('restarting, regenerating, or joining another round clears captain view',()=>{
  const next=D.dailyGame(words,'red','2026-12-05',67);
  const generate=page=>{
    page.input('#seed-date',next.daily.date);page.input('#seed-offset',String(next.daily.offset));
    page.$('#daily-form').fire('submit');
  };
  for(const begin of [page=>page.click('#new-game'),generate,page=>join(page,D.gameCode(next))]){
    const page=mount();page.click('#start-game');page.click('[data-card="0"]');
    page.click('[data-view-button="key"]');page.click('#confirm-restart');
    const current=page.$('#game-code').value;
    join(page,current);assert.equal(page.storage.get('codenames-view'),'key');
    begin(page);page.click('#cancel-restart');
    assert.equal(page.$('#game-code').value,current);assert.equal(page.storage.get('codenames-view'),'key');
    begin(page);page.click('#confirm-restart');
    assert.notEqual(page.$('#game-code').value,current);assert.equal(page.storage.get('codenames-view'),'table');
    for(const device of [page,mount(page.storage)]){
      assert.equal(device.$('[data-view-button="table"]').getAttribute('aria-pressed'),'true');
      assert.ok(device.$('#board').querySelectorAll('.card').every(card=>card.getAttribute('data-identity')===null));
    }
    page.click('[data-view-button="key"]');assert.equal(page.$('#restart-dialog').open,true);
  }
});

test('date rollover refreshes preparation and restart while keeping active and linked boards',()=>{
  let date='2026-12-05';const today=()=>date;
  const prepare=mount(new Map(),false,undefined,today);
  prepare.click('#shuffle-words');
  const active=mount(new Map(),false,undefined,today);
  active.click('#start-game');active.click('[data-card="0"]');
  const previous=active.state(),link=active.$('#game-link').value;
  date='2026-12-06';
  const reopened=mount(prepare.storage,false,undefined,today);
  const expected={date,offset:0};
  assert.deepEqual(reopened.state().daily,expected);
  const resumed=mount(active.storage,false,undefined,today);
  resumed.doc.fire('visibilitychange');assert.deepEqual(resumed.state(),previous);
  resumed.click('#new-game');resumed.click('#confirm-restart');
  assert.deepEqual(resumed.state().daily,expected);assert.deepEqual(resumed.state().history,[]);
  resumed.click('#new-game');resumed.click('#confirm-restart');assert.equal(resumed.state().daily.offset,1);
  const guest=mount(new Map(),false,link,today);
  assert.deepEqual(guest.state().daily,previous.daily);
  assert.equal(guest.state().phase,'active');
  date='2026-12-07';reopened.doc.fire('visibilitychange');
  assert.deepEqual(reopened.state().daily,{date,offset:0});
});
