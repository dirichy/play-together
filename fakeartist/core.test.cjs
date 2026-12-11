const test=require('node:test'),assert=require('node:assert/strict');
const G=require('./core.js'),R=require('../lib/random.js'),words=require('../data/words/drawing-zh.js');
test('all seats participate twice, with exactly one secret fake and an independently shuffled order',()=>{
  for(let count=4;count<=10;count++)for(let sample=0;sample<30;sample++){
    const round=G.newRound(words,count,null,R.create([count,sample]).int);
    assert.ok(words.includes(round.word));assert.equal(new Set(round.order).size,count);
    assert.deepEqual([...round.order].sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i));
    assert.equal(round.order.filter(id=>G.secret(round,id)==='你是冒牌艺术家').length,1);
    const visits=new Map();for(let turn=0;turn<count*2;turn++){const id=G.artist(round,turn);visits.set(id,(visits.get(id)||0)+1);}
    assert.ok([...visits.values()].every(n=>n===2));
    for(const id of round.order)if(id!==round.fake)assert.equal(G.secret(round,id),round.word);
  }
});
test('changing words avoids the previous word and keeps the shared source untouched',()=>{
  const pool=['苹果','苹果','香蕉'];assert.equal(G.newRound(pool,4,'苹果',()=>0).word,'香蕉');assert.deepEqual(pool,['苹果','苹果','香蕉']);
  assert.equal(G.newRound(['苹果'],4,'苹果',()=>0).word,'苹果');
  assert.throws(()=>G.newRound([],4),/词库为空/);
  for(const count of [3,11,4.5])assert.throws(()=>G.newRound(words,count),/4～10/);
});
