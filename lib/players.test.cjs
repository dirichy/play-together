const test=require('node:test'),assert=require('node:assert/strict'),P=require('./players.js');
test('occupied colors swap without changing the caller or producing duplicates',()=>{
  const colors=P.normalizeColors(5),changed=P.chooseColor(colors,0,colors[3]);
  assert.equal(changed[0],colors[3]);assert.equal(changed[3],colors[0]);assert.equal(new Set(changed).size,5);assert.equal(colors[0],'green');
  assert.deepEqual(P.chooseColor(colors,0,'unknown'),colors);assert.deepEqual(P.chooseColor(colors,-1,'blue'),colors);
});
test('resizing preserves names and reserved colors, and setup fields escape player input',()=>{
  assert.deepEqual(P.resize(['小王','小李'],['blue','red'],3),{names:['小王','小李',''],colors:['blue','red','green']});
  assert.equal(P.name(['   '],0),'玩家 1');assert.equal(P.name([' 小王 '],0),'小王');
  const html=P.fields(['<img src=x onerror="alert(1)">'],['blue']);
  assert.ok(!html.includes('<img'));assert.ok(html.includes('&lt;img'));assert.ok(html.includes('&quot;'));
});
