const {test}=require('node:test'),assert=require('node:assert/strict');
const {mount}=require('./test-support/browser.cjs');
function newMachine(points=3,storage){const page=mount('machine',storage);page.input('#initial-points',points);page.submit();return page;}
function record(page,{team='own',round=1,clues=['宝藏','存款','中秋'],correct='314',sender='314',interceptor='134'}={}){
  page.click('#add-round');page.input('#record-team',team);page.input('#record-round',round);
  clues.forEach((c,i)=>page.input(`#clue-${i}`,c));
  page.input('#record-correct',correct);page.input('#record-sender',sender);page.input('#record-interceptor',interceptor);page.submit();
}
test('machine prepares, replaces words, locks and keeps all four words visible with secret',()=>{
  const page=newMachine(2),initial=page.state().words;
  page.click('[data-replace="2"]');assert.equal(page.state().points,1);assert.notEqual(page.state().words[2],initial[2]);
  assert.deepEqual(page.state().words.filter((_,i)=>i!==2),initial.filter((_,i)=>i!==2));
  page.click('#start-game');assert.equal(page.state().phase,'active');assert.equal(page.$('[data-replace="0"]'),null);assert.equal(page.$('#prepare-controls').hidden,true);
  page.click('[data-code="draw"]');assert.ok(page.$('.secret-code'));assert.equal(page.$('#words').querySelectorAll('strong').length,4);
  const code=page.state().lastCode;page.click('[data-code="hide"]');assert.equal(page.$('.secret-code'),null);
  page.click('[data-code="review"]');assert.deepEqual(page.state().lastCode,code);assert.ok(page.$('.secret-code'));
  page.doc.hidden=true;page.doc.fire('visibilitychange');assert.equal(page.$('.secret-code'),null);
  const reopened=mount('machine',page.storage);assert.equal(reopened.$('.secret-code'),null);assert.deepEqual(reopened.state().lastCode,code);
  reopened.click('[data-code="review"]');reopened.win.fire('pageshow',{persisted:true});assert.equal(reopened.$('.secret-code'),null);
  reopened.click('#new-machine');assert.equal(reopened.state().phase,'active');reopened.click('#cancel-new');assert.equal(reopened.state().phase,'active');
  reopened.click('#new-machine');reopened.input('#initial-points',5);reopened.submit();assert.equal(reopened.state().points,5);assert.equal(reopened.state().lastCode,null);
});
test('board stores truth-based columns, both wrong/correct guesses, sparse rounds and manual scores',()=>{
  const page=mount('board');record(page,{round:3});
  assert.deepEqual(page.state().rounds.own[0].correct,[3,1,4]);
  const cells=page.$('#intel-body').querySelectorAll('td').map(td=>td.textContent);
  assert.ok(cells.indexOf('存款')<cells.indexOf('宝藏'));assert.ok(page.$('#intel-body').textContent.includes('错误'));
  record(page,{team:'enemy',round:1,correct:'123',sender:'132',interceptor:''});
  assert.equal(page.state().rounds.enemy[0].round,1);assert.equal(page.state().rounds.own[0].round,3);
  assert.equal(page.state().scores.own.intercept,0);
  page.click('[data-score-team="own"][data-metric="intercept"][data-delta="1"]');page.click('[data-score-team="own"][data-metric="intercept"][data-delta="1"]');
  assert.ok(page.$('#scores').textContent.includes('胜利条件'));record(page,{team:'enemy',round:7});assert.equal(page.state().rounds.enemy.length,2);
  page.click('[data-score-team="own"][data-metric="intercept"][data-delta="-1"]');assert.equal(page.state().scores.own.intercept,1);
});
test('drafts survive close and reload; unpublished records can be confirmed, renumbered, corrected and deleted',()=>{
  let page=mount('board');page.click('#add-round');page.input('#clue-0','提前记');page.click('#close-record');
  page=mount('board',page.storage);assert.equal(page.$('#add-round').textContent,'继续录入草稿');page.click('#add-round');assert.equal(page.$('#clue-0').value,'提前记');
  page.submit();assert.equal(page.state().rounds.own[0].correct,null);assert.ok(page.$('#intel-body').textContent.includes('待公布'));
  page.click('[data-edit="1"]');page.input('#clue-1','第二条');page.input('#clue-2','第三条');page.input('#record-correct','241');page.input('#record-round',5);page.submit();
  assert.equal(page.state().rounds.own[0].round,5);assert.deepEqual(page.state().rounds.own[0].correct,[2,4,1]);
  page.input('[data-guess="0"]','银行？');page.click('[data-team="enemy"]');page.click('[data-team="own"]');assert.equal(page.$('[data-guess="0"]').value,'银行？');
  record(page,{round:8});page.click('[data-edit="8"]');page.input('#record-round',5);page.submit();assert.ok(page.$('#record-error').textContent.includes('已有记录'));assert.equal(page.state().rounds.own.length,2);
  page.click('#delete-record');page.click('#accept-confirm');assert.equal(page.state().rounds.own.length,1);
  page=mount('board',page.storage);assert.equal(page.state().rounds.own[0].round,5);assert.equal(page.state().guesses.own[0],'银行？');
});
test('invalid codes cannot corrupt records, text is escaped, and reset is confirmed and tool-local',()=>{
  const machine=newMachine();const page=mount('board',machine.storage);
  record(page,{clues:['<img src=x>','b','c'],correct:'112'});assert.ok(page.$('#record-error').textContent.includes('不重复'));assert.equal(page.state().rounds.own.length,0);
  page.input('#record-correct','123');page.submit();assert.equal(page.$('#intel-body').querySelector('img'),null);
  page.click('#reset-board');page.click('#cancel-confirm');assert.equal(page.state().rounds.own.length,1);
  page.click('#reset-board');page.click('#accept-confirm');assert.equal(page.state().rounds.own.length,0);
  assert.ok(page.storage.get('decrypto-machine-v1'));
});
test('storage failures are shown explicitly for both tools',()=>{
  const board=mount('board',new Map(),true);assert.equal(board.$('#storage-warning').hidden,false);
  const machine=mount('machine',new Map(),true);machine.input('#initial-points',3);machine.submit();assert.equal(machine.$('#storage-warning').hidden,false);
});

test('editing team or round rejects collisions without changing either original; scores remain independent',()=>{
  const page=mount('board');record(page,{round:2});record(page,{team:'enemy',round:2});
  page.click('[data-team="own"]');page.click('[data-edit="2"]');page.input('#record-team','enemy');page.submit();
  assert.ok(page.$('#record-error').textContent.includes('已有记录'));
  assert.equal(page.state().rounds.own.length,1);assert.equal(page.state().rounds.enemy.length,1);
  page.input('#record-round',6);page.submit();
  assert.equal(page.state().rounds.own.length,0);assert.deepEqual(page.state().rounds.enemy.map(r=>r.round),[2,6]);
  for(let i=0;i<2;i++)page.click('[data-score-team="enemy"][data-metric="failure"][data-delta="1"]');
  assert.ok(page.$('#scores').textContent.includes('失败条件'));
  page.click('[data-edit="6"]');page.click('#delete-record');page.click('#accept-confirm');
  assert.equal(page.state().scores.enemy.failure,2);assert.equal(page.state().rounds.enemy.length,1);
});

test('vocabulary replacement preserves existing books and draws from ZinkLu only when changing a word or restarting',()=>{
  const old={phase:'prepare',words:['旧词甲','旧词乙','旧词丙','旧词丁'],seen:['旧词甲','旧词乙','旧词丙','旧词丁'],points:3,initialPoints:3,lastCode:null};
  const storage=new Map([['decrypto-machine-v1',JSON.stringify(old)]]);
  const page=mount('machine',storage),vocabulary=new Set(require('./words.js').map(w=>w.text));
  assert.deepEqual(page.$('#words').querySelectorAll('strong').map(n=>n.textContent),old.words);
  page.click('[data-replace="0"]');assert.ok(vocabulary.has(page.state().words[0]));
  assert.deepEqual(page.state().words.slice(1),old.words.slice(1));
  page.click('#start-game');page.click('[data-code="draw"]');
  const reopened=mount('machine',storage);assert.equal(reopened.$('.secret-code'),null);
  assert.equal(reopened.$('#words').querySelectorAll('strong')[1].textContent,'旧词乙');
  reopened.click('#new-machine');reopened.submit();assert.ok(reopened.state().words.every(w=>vocabulary.has(w)));
});
