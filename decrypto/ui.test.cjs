const {test}=require('node:test'),assert=require('node:assert/strict');
const {mount}=require('./test-support/browser.cjs');
function newMachine(points=3,storage){const page=mount('machine',storage);page.input('#initial-points',points);page.submit();return page;}
function press(page,action='review',extra={}){page.$(`[data-code="${action}"]`).fire('pointerdown',{pointerId:1,isPrimary:true,button:0,...extra});}
function release(page,extra={}){page.doc.fire('pointerup',{pointerId:1,...extra});}
function record(page,{team='own',round=1,clues=['宝藏','存款','中秋'],correct='314',sender='314',interceptor='134'}={}){
  page.click(`[data-team="${team}"]`);page.input('#record-round',round);
  clues.forEach((c,i)=>page.input(`#clue-${i}`,c));
  page.input('#record-correct',correct);page.input('#record-sender',sender);page.input('#record-interceptor',interceptor);page.submit();
}
test('machine prepares, replaces words, locks and keeps all four words visible with secret',()=>{
  const page=newMachine(2),initial=page.state().words;
  page.click('[data-replace="2"]');assert.equal(page.state().points,1);assert.notEqual(page.state().words[2],initial[2]);
  assert.deepEqual(page.state().words.filter((_,i)=>i!==2),initial.filter((_,i)=>i!==2));
  page.click('#start-game');assert.equal(page.state().phase,'active');assert.equal(page.$('[data-replace="0"]'),null);assert.equal(page.$('#prepare-controls').hidden,true);
  press(page,'draw');assert.ok(page.$('.secret-code'));assert.equal(page.$('#words').querySelectorAll('strong').length,4);
  const code=page.state().lastCode;release(page);assert.equal(page.$('.secret-code'),null);
  press(page,'review');assert.deepEqual(page.state().lastCode,code);assert.ok(page.$('.secret-code'));
  page.doc.hidden=true;page.doc.fire('visibilitychange');assert.equal(page.$('.secret-code'),null);
  const reopened=mount('machine',page.storage);assert.equal(reopened.$('.secret-code'),null);assert.deepEqual(reopened.state().lastCode,code);
  press(reopened,'review');reopened.win.fire('pageshow',{persisted:true});assert.equal(reopened.$('.secret-code'),null);
  reopened.click('#new-machine');assert.equal(reopened.state().phase,'active');reopened.click('#cancel-new');assert.equal(reopened.state().phase,'active');
  reopened.click('#new-machine');reopened.input('#initial-points',5);reopened.submit();assert.equal(reopened.state().points,5);assert.equal(reopened.state().lastCode,null);
});
test('board synchronizes inline to the active team with truth-based columns and independent scores',()=>{
  const page=mount('board');assert.equal(page.$('#record-dialog'),null);assert.equal(page.$('#record-team'),null);
  record(page,{round:3});
  assert.deepEqual(page.state().rounds.own[0].correct,[3,1,4]);
  const cells=page.$('#intel-body').querySelectorAll('.confirmed-clue').map(span=>span.textContent);
  assert.ok(cells.indexOf('存款')<cells.indexOf('宝藏'));assert.ok(page.$('#intel-body').textContent.includes('错误'));
  assert.equal(page.$('#record-round').value,'4');assert.equal(page.$('#clue-0').value,'');
  record(page,{team:'enemy',round:1,correct:'123',sender:'132',interceptor:''});
  assert.equal(page.state().rounds.enemy[0].round,1);assert.equal(page.state().rounds.own[0].round,3);
  assert.equal(page.state().scores.own.intercept,0);
  for(let i=0;i<2;i++)page.click('[data-score-team="own"][data-metric="intercept"][data-delta="1"]');
  assert.ok(page.$('#scores').textContent.includes('胜利条件'));record(page,{team:'enemy',round:7});assert.equal(page.state().rounds.enemy.length,2);
  page.click('[data-score-team="own"][data-metric="intercept"][data-delta="-1"]');assert.equal(page.state().scores.own.intercept,1);
});
test('each team keeps an independent inline draft across tabs and reloads, without opening a dialog',()=>{
  let page=mount('board');page.input('#clue-0','我方草稿');page.input('#record-round',4);
  const input=page.$('#clue-0');page.input('#clue-1','继续写');assert.equal(page.$('#clue-0'),input);
  page.click('[data-team="enemy"]');assert.equal(page.$('#clue-0').value,'');page.input('#clue-0','敌方草稿');page.input('#record-round',2);
  page=mount('board',page.storage);assert.equal(page.$('#clue-0').value,'敌方草稿');assert.equal(page.$('#record-round').value,'2');
  page.click('[data-team="own"]');assert.equal(page.$('#clue-0').value,'我方草稿');assert.equal(page.$('#record-round').value,'4');
  assert.equal(page.$('#confirm-dialog').open,undefined);
  page.submit();assert.equal(page.state().rounds.own[0].correct,null);assert.equal(page.state().rounds.enemy.length,0);
  page.click('[data-team="enemy"]');assert.equal(page.$('#clue-0').value,'敌方草稿');
});
test('unpublished records keep their draft for completing the correct code; history edits preserve the next draft',()=>{
  let page=mount('board');record(page,{correct:'',sender:'',interceptor:''});
  assert.equal(page.state().rounds.own[0].correct,null);assert.ok(page.$('#intel-body').textContent.includes('待公布'));
  assert.equal(page.$('#clue-0').value,'宝藏');page.input('#record-correct','314');page.submit();
  assert.equal(page.state().rounds.own.length,1);assert.deepEqual(page.state().rounds.own[0].correct,[3,1,4]);
  page.input('#clue-0','下一轮的线索');page.input('#record-round',7);
  page.click('[data-edit="1"]');page.input('#clue-1','修正存款');page.input('#record-round',5);
  page.click('[data-team="enemy"]');page.input('#clue-0','敌方未同步');page.click('[data-team="own"]');
  assert.equal(page.$('#clue-1').value,'修正存款');page.submit();
  assert.equal(page.state().rounds.own[0].round,5);assert.equal(page.$('#clue-0').value,'下一轮的线索');assert.equal(page.$('#record-round').value,'7');
  page=mount('board',page.storage);assert.equal(page.state().rounds.own[0].clues[1],'修正存款');
  page.input('[data-guess="0"]','银行？');page.click('[data-team="enemy"]');page.click('[data-team="own"]');assert.equal(page.$('[data-guess="0"]').value,'银行？');
});
test('history collisions do not overwrite; deletion preserves the other team, draft and manual score',()=>{
  const page=mount('board');record(page,{round:2});record(page,{round:6});record(page,{team:'enemy',round:2});
  page.click('[data-team="own"]');page.input('#clue-0','未归档草稿');page.click('[data-edit="6"]');page.input('#record-round',2);page.submit();
  assert.ok(page.$('#record-error').textContent.includes('已有记录'));assert.equal(page.state().rounds.own.length,2);
  page.input('#record-round',9);page.submit();assert.deepEqual(page.state().rounds.own.map(r=>r.round),[2,9]);
  for(let i=0;i<2;i++)page.click('[data-score-team="own"][data-metric="failure"][data-delta="1"]');
  page.click('[data-edit="9"]');page.click('#delete-record');page.click('#cancel-confirm');assert.equal(page.state().rounds.own.length,2);
  page.click('#delete-record');page.click('#accept-confirm');assert.equal(page.state().rounds.own.length,1);
  assert.equal(page.state().rounds.enemy.length,1);assert.equal(page.state().scores.own.failure,2);assert.equal(page.$('#clue-0').value,'未归档草稿');
});
test('invalid codes cannot corrupt records, text is escaped, and reset is confirmed and tool-local',()=>{
  const machine=newMachine();const page=mount('board',machine.storage);
  record(page,{clues:['<img src=x>','b','c'],correct:'112'});assert.ok(page.$('#record-error').textContent.includes('不重复'));assert.equal(page.state().rounds.own.length,0);
  page.input('#record-correct','123');page.submit();assert.equal(page.$('#intel-body').querySelector('img'),null);
  page.click('#reset-board');page.click('#cancel-confirm');assert.equal(page.state().rounds.own.length,1);
  page.click('#reset-board');page.click('#accept-confirm');assert.equal(page.state().rounds.own.length,0);assert.equal(page.$('#clue-0').value,'');
  assert.ok(page.storage.get('decrypto-machine-v1'));
});
test('storage failures are shown explicitly for both tools',()=>{
  const board=mount('board',new Map(),true);assert.equal(board.$('#storage-warning').hidden,false);
  const machine=mount('machine',new Map(),true);machine.input('#initial-points',3);machine.submit();assert.equal(machine.$('#storage-warning').hidden,false);
});
test('team colors change independently, follow the active tab and persist without touching draft inputs',()=>{
  let page=mount('board');page.input('#clue-0','颜色不要影响草稿');const input=page.$('#clue-0');
  page.input('[data-team-color="own"]','#993388');assert.equal(page.state().colors.own,'#993388');
  assert.equal(page.$('#clue-0'),input);assert.ok(page.$('body').getAttribute('style').includes('#993388'));
  page.click('[data-team="enemy"]');assert.ok(page.$('body').getAttribute('style').includes('#4e73a7'));
  page.input('[data-team-color="enemy"]','#993388');assert.equal(page.state().colors.own,'#4e73a7');
  page=mount('board',page.storage);assert.equal(page.state().colors.enemy,'#993388');
  page.click('[data-team="own"]');assert.equal(page.$('#clue-0').value,'颜色不要影响草稿');
});
test('old board records and modal drafts migrate to the correct inline team draft',()=>{
  const record={round:2,clues:['a','b','c'],correct:[1,2,3],sender:null,interceptor:null};
  const old={version:1,active:'enemy',rounds:{own:[record],enemy:[]},guesses:{own:['推测','','',''],enemy:['','','','']},scores:{own:{intercept:1,failure:0},enemy:{intercept:0,failure:1}},draft:{team:'own',round:'4',clues:['旧草稿','',''],correct:'',sender:'',interceptor:'',oldTeam:null,oldRound:null}};
  const page=mount('board',new Map([['decrypto-board-v1',JSON.stringify(old)]]));
  assert.equal(page.state().version,2);assert.equal(page.state().rounds.own.length,1);assert.equal(page.state().scores.own.intercept,1);
  page.click('[data-team="own"]');assert.equal(page.$('#clue-0').value,'旧草稿');assert.equal(page.$('#record-round').value,'4');
});
test('opponent check hides keywords, gives a hand-back reminder and returns directly without a protection page',()=>{
  let page=newMachine();page.click('#start-game');press(page,'draw');
  const code=page.state().lastCode,words=page.state().words;
  release(page);page.click('[data-code="check"]');
  assert.equal(page.$('.secret-code').textContent,code.join('-'));assert.deepEqual(page.state().lastCode,code);
  assert.equal(page.$('#words').hidden,true);assert.equal(page.$('#words').textContent,'');
  assert.ok(page.$('#secret-box').textContent.includes('先交回本队'));
  page.click('[data-code="finish-check"]');assert.equal(page.$('[data-code="return-team"]'),null);
  assert.deepEqual(page.$('#words').querySelectorAll('strong').map(n=>n.textContent),words);assert.equal(page.$('.secret-code'),null);
  page.click('[data-code="check"]');page.win.fire('blur');assert.equal(page.$('.secret-code'),null);
  assert.equal(page.$('#words').textContent,'');page.click('[data-code="show-check"]');assert.equal(page.$('.secret-code').textContent,code.join('-'));
  page=mount('machine',page.storage);assert.equal(page.$('.secret-code'),null);
  assert.deepEqual(page.$('#words').querySelectorAll('strong').map(n=>n.textContent),words);
  const old=page.state();old.covered=true;page.storage.set('decrypto-machine-v1',JSON.stringify(old));
  page=mount('machine',page.storage);assert.equal(page.$('[data-code="return-team"]'),null);assert.equal(page.$('#words').hidden,false);
});
test('vocabulary replacement preserves existing books and draws from ZinkLu only when changing a word or restarting',()=>{
  const old={phase:'prepare',words:['旧词甲','旧词乙','旧词丙','旧词丁'],seen:['旧词甲','旧词乙','旧词丙','旧词丁'],points:3,initialPoints:3,lastCode:null};
  const storage=new Map([['decrypto-machine-v1',JSON.stringify(old)]]);
  const page=mount('machine',storage),vocabulary=new Set(require('../data/words/common-zh.js'));
  assert.deepEqual(page.$('#words').querySelectorAll('strong').map(n=>n.textContent),old.words);
  page.click('[data-replace="0"]');assert.ok(vocabulary.has(page.state().words[0]));assert.deepEqual(page.state().words.slice(1),old.words.slice(1));
  page.click('#start-game');press(page,'draw');
  const reopened=mount('machine',storage);assert.equal(reopened.$('.secret-code'),null);assert.equal(reopened.$('#words').querySelectorAll('strong')[1].textContent,'旧词乙');
  reopened.click('#new-machine');reopened.submit();assert.ok(reopened.state().words.every(w=>vocabulary.has(w)));
});

test('history editing a pending round clears the matching pending draft after confirming the code',()=>{
  const page=mount('board');record(page,{round:4,correct:'',sender:'',interceptor:''});
  page.click('[data-edit="4"]');page.input('#record-correct','314');page.submit();
  assert.equal(page.state().rounds.own.length,1);assert.equal(page.state().drafts.own.oldRound,null);
  assert.equal(page.$('#record-round').value,'5');assert.equal(page.$('#clue-0').value,'');
});
test('clearing one team draft preserves the other draft and does not delete a pending history entry',()=>{
  const page=mount('board');record(page,{round:3,correct:'',sender:'',interceptor:''});
  page.click('[data-team="enemy"]');page.input('#clue-0','敌方随手记');
  page.click('[data-team="own"]');page.click('#new-draft');page.click('#accept-confirm');
  assert.equal(page.$('#clue-0').value,'');assert.equal(page.state().rounds.own.length,1);
  page.click('[data-team="enemy"]');assert.equal(page.$('#clue-0').value,'敌方随手记');
});

test('table shows 123 truth plus a light c under 4 for guess 124, with no inline text markers',()=>{
  const page=mount('board');record(page,{clues:['a','b','c'],correct:'123',sender:'124',interceptor:'124'});
  const rows=page.$('#intel-body').querySelectorAll('tr'),cells=rows[1].querySelectorAll('td');
  assert.deepEqual(cells.map(c=>c.textContent),['a','b','c','c']);
  assert.equal(cells[2].querySelector('.confirmed-clue').textContent,'c');
  assert.equal(cells[3].querySelector('.extra-clue').textContent,'c');
  assert.equal(cells[3].querySelectorAll('.extra-clue').length,1);
  assert.equal(cells[0].getAttribute('class'),'intercept-hit');
  assert.equal(cells[2].getAttribute('class'),null);
  assert.equal(cells[3].getAttribute('class'),null);
  assert.equal(page.state().scores.own.intercept,0);
});
test('repeated hits deepen backgrounds; editing removes stale wrong guesses and deleting recalculates strength',()=>{
  const page=mount('board');record(page,{round:1,clues:['a','b','c'],correct:'123',sender:'',interceptor:'124'});
  record(page,{round:2,clues:['d','e','f'],correct:'123',sender:'',interceptor:'123'});
  let rows=page.$('#intel-body').querySelectorAll('tr');
  assert.equal(rows[1].querySelectorAll('td')[0].getAttribute('style'),'--intercept-strength:0.08');
  assert.equal(rows[3].querySelectorAll('td')[0].getAttribute('style'),'--intercept-strength:0.14');
  page.click('[data-edit="1"]');page.input('#record-interceptor','');page.submit();
  rows=page.$('#intel-body').querySelectorAll('tr');
  assert.equal(rows[1].querySelectorAll('.extra-clue').length,0);
  assert.equal(rows[3].querySelectorAll('td')[0].getAttribute('style'),'--intercept-strength:0.08');
  page.click('[data-edit="1"]');page.input('#record-interceptor','124');page.submit();
  page.click('[data-edit="1"]');page.click('#delete-record');page.click('#accept-confirm');
  rows=page.$('#intel-body').querySelectorAll('tr');
  assert.equal(rows[1].querySelectorAll('td')[0].getAttribute('style'),'--intercept-strength:0.08');
});

test('private code is visible only while held; release, cancellation and slide-off conceal without redrawing',()=>{
  const page=newMachine();page.click('#start-game');
  page.click('[data-code="draw"]');assert.equal(page.state().lastCode,null);assert.equal(page.$('.secret-code'),null);
  const draw=page.$('[data-code="draw"]');press(page,'draw');const code=page.state().lastCode;
  assert.ok(page.$('.secret-code'));assert.equal(page.$('[data-code="draw"]'),draw);
  press(page,'draw');assert.deepEqual(page.state().lastCode,code);
  release(page,{pointerId:2});assert.ok(page.$('.secret-code'));
  release(page);assert.equal(page.$('.secret-code'),null);
  page.click('[data-code="draw"]');assert.deepEqual(page.state().lastCode,code);assert.equal(page.$('.secret-code'),null);
  press(page);assert.ok(page.$('.secret-code'));assert.deepEqual(page.state().lastCode,code);
  page.doc.fire('pointercancel',{pointerId:1});assert.equal(page.$('.secret-code'),null);
  const review=page.$('[data-code="review"]');
  review.getBoundingClientRect=()=>({left:10,top:10,width:100,height:40});
  press(page);page.doc.fire('pointermove',{pointerId:1,clientX:50,clientY:25});assert.ok(page.$('.secret-code'));
  page.doc.fire('pointermove',{pointerId:1,clientX:200,clientY:25});assert.equal(page.$('.secret-code'),null);
  page.doc.fire('pointermove',{pointerId:1,clientX:50,clientY:25});assert.equal(page.$('.secret-code'),null);
  press(page);page.win.fire('blur');assert.equal(page.$('.secret-code'),null);
  press(page);page.doc.hidden=true;page.doc.fire('visibilitychange');assert.equal(page.$('.secret-code'),null);
  press(page);review.fire('focusout');assert.equal(page.$('.secret-code'),null);
});
test('keyboard hold reveals once, repeated keys and synthesized clicks do not redraw or leave code visible',()=>{
  const page=newMachine();page.click('#start-game');const draw=page.$('[data-code="draw"]');
  draw.fire('keydown',{key:'Enter'});assert.ok(page.$('.secret-code'));const code=page.state().lastCode;
  draw.fire('keydown',{key:'Enter',repeat:true});draw.fire('click');assert.deepEqual(page.state().lastCode,code);
  page.doc.fire('keyup',{key:'Enter'});assert.equal(page.$('.secret-code'),null);
  draw.fire('click');assert.equal(page.$('.secret-code'),null);assert.deepEqual(page.state().lastCode,code);
  const review=page.$('[data-code="review"]');review.fire('keydown',{key:' '});assert.ok(page.$('.secret-code'));
  page.doc.fire('keyup',{key:' '});review.fire('click');assert.equal(page.$('.secret-code'),null);assert.deepEqual(page.state().lastCode,code);
  press(page,'draw',{button:2});assert.equal(page.$('.secret-code'),null);
  press(page,'draw',{isPrimary:false});assert.equal(page.$('.secret-code'),null);
  page.click('[data-code="check"]');assert.ok(page.$('.secret-code'));release(page);assert.ok(page.$('.secret-code'));
});

test('replacement can overdraw; debt survives reload and start, hides for opponents and resets only on confirmed restart',()=>{
  let page=newMachine(1);page.click('[data-replace="0"]');assert.equal(page.state().points,0);
  assert.equal(page.$('[data-replace="0"]').disabled,false);assert.ok(page.$('[data-replace="0"]').textContent.includes('透支'));
  const others=page.state().words.slice(1);
  page.click('[data-replace="0"]');page.click('[data-replace="0"]');
  assert.equal(page.state().points,-2);assert.deepEqual(page.state().words.slice(1),others);
  assert.equal(page.$('#debt-notice').hidden,false);assert.ok(page.$('#debt-notice').textContent.includes('本局本队需额外传密 2 次，时机自行安排'));
  const words=page.state().words;page=mount('machine',page.storage);
  assert.equal(page.state().points,-2);assert.deepEqual(page.state().words,words);assert.equal(page.$('#points').textContent,'-2');
  page.click('#start-game');assert.equal(page.$('[data-replace="0"]'),null);assert.equal(page.$('#debt-notice').hidden,false);
  press(page,'draw');release(page);page.click('[data-code="check"]');assert.equal(page.$('#debt-notice').hidden,true);
  page.click('[data-code="finish-check"]');assert.equal(page.$('#debt-notice').hidden,false);
  page.click('#new-machine');page.click('#cancel-new');assert.equal(page.state().points,-2);
  page.click('#new-machine');page.submit();assert.equal(page.state().points,1);assert.equal(page.$('#debt-notice').hidden,true);
  page=newMachine(0);page.click('[data-replace="1"]');assert.equal(page.state().points,-1);
});
