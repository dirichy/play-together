const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('./core.js'),words=require('../data/words/common-zh.js');
test('random identities follow 9/8/7/1 for either first team and all 25 words are distinct',()=>{
  for(const first of ['red','blue'])for(let n=0;n<30;n++){
    const game=D.makeGame(words,first);assert.equal(game.cards.length,25);assert.equal(new Set(game.cards.map(c=>c.word)).size,25);
    assert.equal(game.cards.filter(c=>c.identity===first).length,9);
    assert.equal(game.cards.filter(c=>c.identity===(first==='red'?'blue':'red')).length,8);
    assert.equal(game.cards.filter(c=>c.identity==='neutral').length,7);assert.equal(game.cards.filter(c=>c.identity==='assassin').length,1);
    assert.ok(game.cards.every(c=>words.includes(c.word)&&!c.revealed));assert.ok(D.restore(JSON.parse(JSON.stringify(game))));
  }
  assert.throws(()=>D.makeGame(['a','b']));assert.throws(()=>D.makeGame(words,'unknown'));
});
test('replacement changes only one word, preserves identities and locks at start',()=>{
  const game=D.makeGame(words,'red',()=>0),old=game.cards.map(c=>({...c}));
  D.replaceWord(game,3,words,()=>0);assert.notEqual(game.cards[3].word,old[3].word);assert.equal(game.cards[3].identity,old[3].identity);
  assert.deepEqual(game.cards.filter((_,i)=>i!==3),old.filter((_,i)=>i!==3));
  game.phase='active';assert.throws(()=>D.replaceWord(game,3,words));
});
test('reveal is idempotent, undo restores even an assassin, invalid saves are rejected',()=>{
  const game=D.makeGame(words,'blue');D.reveal(game,0);assert.equal(game.history.length,0);
  game.phase='active';const assassin=game.cards.findIndex(c=>c.identity==='assassin');
  D.reveal(game,assassin);D.reveal(game,assassin);assert.deepEqual(game.history,[assassin]);assert.ok(D.restore(game));
  D.undo(game);assert.equal(game.cards[assassin].revealed,false);assert.deepEqual(game.history,[]);D.undo(game);
  for(const change of [g=>g.cards.pop(),g=>g.cards[0].word=g.cards[1].word,g=>g.history.push(99),g=>g.cards[0].revealed=true,g=>g.cards[0].identity='secret',g=>g.first='other']){
    const corrupt=JSON.parse(JSON.stringify(game));change(corrupt);assert.equal(D.restore(corrupt),null);
  }
});
test('complete codes contain Unicode words, order, identities and first team without needing a dictionary',()=>{
  const game=D.makeGame(words,'blue');game.cards[0].word='银行🏦';game.cards[24].word='新词“星河”';
  const code=D.gameCode(game),parts=code.split('.');assert.equal(parts[0],'CN');
  const snapshot=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
  assert.equal(snapshot.first,'blue');assert.equal(snapshot.words[0],'银行🏦');assert.equal(snapshot.words[24],'新词“星河”');
  const restored=D.fromCode(code);assert.deepEqual(restored.cards,game.cards);assert.equal(D.gameCode(restored),code);
  assert.throws(()=>D.fromCode(code.slice(0,-1)+'!'),/校验/);assert.throws(()=>D.fromCode('broken'),/格式/);
});
test('encoded invalid boards are rejected after checksum verification',()=>{
  const crypto=require('node:crypto');
  function encode(snapshot){const body='CN.'+Buffer.from(JSON.stringify(snapshot)).toString('base64url');return body+'.'+crypto.createHash('sha256').update(body).digest('hex');}
  const original=JSON.parse(Buffer.from(D.gameCode(D.makeGame(words)).split('.')[1],'base64url').toString('utf8'));
  for(const change of [x=>x.words[0]=x.words[1],x=>x.identities='0'.repeat(25),x=>x.words.pop(),x=>x.first='green',x=>x.words[0]=null,x=>x.words[0]='x'.repeat(81),x=>x.date='bad']){
    const snapshot=JSON.parse(JSON.stringify(original));change(snapshot);assert.throws(()=>D.fromCode(encode(snapshot)));
  }
});
test('SHA-256 date layouts and stateless swaps reproduce across calls, reloads and snapshots',()=>{
  const a=D.dailyGame(words,'blue','2026-12-05',0),b=D.dailyGame(words,'blue','2026-12-05',0);
  assert.deepEqual(a,b);assert.notDeepEqual(a.cards,D.dailyGame(words,'blue','2026-12-05',1).cards);
  assert.notDeepEqual(a.cards,D.dailyGame(words,'blue','2026-12-06',0).cards);
  for(const index of [0,24,0,7]){D.dailyReplace(a,index,words);D.dailyReplace(b,index,words);assert.deepEqual(a.cards,b.cards);}
  const restored=JSON.parse(JSON.stringify(a));assert.ok(D.restore(restored));
  D.dailyReplace(a,2,words);D.dailyReplace(restored,2,words);assert.deepEqual(a.cards,restored.cards);
  const imported=D.fromCode(D.gameCode(a));assert.deepEqual(imported.daily,a.daily);
  imported.phase='prepare';D.dailyReplace(a,5,words);D.dailyReplace(imported,5,words);assert.deepEqual(a.cards,imported.cards);
  const invalid=JSON.parse(JSON.stringify(a));invalid.daily.date='bad';assert.equal(D.restore(invalid),null);
});
