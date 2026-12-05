const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('./session-link.js');
test('Unicode game data round trips in fragments at root, project and file hosting paths',()=>{
  const payload=JSON.stringify({names:['甲 & 乙','丙#丁','玩家🏦'],offset:4});
  for(const base of ['https://example.test/topten/','https://example.test/project/games/topten/index.html?test=1#old','file:///tmp/games/topten/index.html']){
    const link=L.create(base,'topten',payload),url=new URL(link),original=new URL(base);
    assert.equal(url.origin,original.origin);assert.equal(url.pathname,original.pathname);assert.equal(url.search,original.search);
    assert.equal(L.read(url.hash,'topten'),payload);assert.ok(!url.search.includes('names'));
    assert.equal(new URL(L.clear(link)).hash,'');
  }
});
test('malformed links are rejected, unrelated anchors are ignored',()=>{
  assert.equal(L.read('','topten'),null);assert.equal(L.read('#help','topten'),null);
  for(const hash of ['#game=codenames&data=x','#game=topten','#data=x','#game=topten&game=topten&data=x','#game=topten&data=x&data=y'])assert.throws(()=>L.read(hash,'topten'));
  assert.throws(()=>L.create('https://example.test/','topten',''));
  assert.throws(()=>L.read('#game=topten&data='+'a'.repeat(16001),'topten'));
});
