const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('./random.js');
test('single state draw is key-order independent, stateless and bounded',()=>{
  const a={board:['银行','钢琴'],target:0},b={target:0,board:['银行','钢琴']};
  assert.equal(R.stateIndex(a,747),R.stateIndex(b,747));
  const value=R.stateIndex(a,747);for(let i=0;i<100;i++)R.stateIndex({i},17);
  assert.equal(R.stateIndex(a,747),value);
  for(const count of [1,2,24,747,0x100000000]){
    const value=R.stateIndex(a,count);assert.ok(Number.isInteger(value)&&value>=0&&value<count);
  }
  assert.notEqual(R.stateIndex(a,0x100000000,'game-a'),R.stateIndex(a,0x100000000,'game-b'));
  const cycle={};cycle.self=cycle;
  for(const state of [undefined,NaN,Infinity,cycle,new Date(),()=>0,[undefined]])assert.throws(()=>R.stateIndex(state,10));
});
test('date session and state combine in the shared library, independent of call counts',()=>{
  const state={board:['银行','钢琴'],target:0};
  const draw=(date,offset)=>R.dailyIndex(date,offset,state,747,'test');
  assert.equal(R.dailySeed('2026-12-05',0),'2026-12-05#0');assert.equal(draw('2026-12-05',0),R.dailyIndex('2026-12-05',0,state,747,'test'));
  assert.notEqual(draw('2026-12-05',0),draw('2026-12-05',1));assert.notEqual(draw('2026-12-05',0),draw('2026-12-06',0));
  assert.equal(draw('2026-12-05',0),R.dailyIndex('2026-12-05',0,state,747,'test'));
  assert.equal(R.dailySeed('2024-02-29',2),'2024-02-29#2');
  for(const date of ['2026-02-29','2026-13-01','2026-04-31','2026-2-01','0000-01-01','bad'])assert.throws(()=>R.dailySeed(date,0));
  for(const offset of [-1,1.5,'1',Number.MAX_SAFE_INTEGER+1])assert.throws(()=>R.dailySeed('2026-12-05',offset));
  assert.equal(R.localDate(new Date(2026,11,5,23,59)),'2026-12-05');
});
test('shuffle does not mutate input; rejection sampling skips biased tails',()=>{
  const source=['a','b','c','d'];const a=R.shuffle(source,R.create('cards').int),b=R.shuffle(source,R.create('cards').int);
  assert.deepEqual(a,b);assert.deepEqual(source,['a','b','c','d']);assert.equal(new Set(a).size,4);
  const fs=require('node:fs'),vm=require('node:vm');let calls=0;
  const values=[0xffffffff,0,1,2];
  const context=vm.createContext({crypto:{getRandomValues:array=>{array[0]=values[calls++];return array;}}});
  vm.runInContext(fs.readFileSync(require.resolve('./random.js'),'utf8'),context);
  assert.equal(context.PartyRandom.secureInt(24),0);assert.equal(calls,2);assert.equal(context.PartyRandom.secureInt(24),1);
});

test('synchronous SHA-256 matches standard vectors and native digest at padding boundaries',()=>{
  const native=require('node:crypto');
  assert.equal(Buffer.from(R.sha256('abc')).toString('hex'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const messages=['','银行🏦钢琴','\u0000\u0000','\ud800'];
  for(const length of [1,2,31,55,56,63,64,65,119,120,127,128,129,1024,7181])messages.push('a'.repeat(length));
  for(let i=0;i<40;i++)messages.push(native.randomBytes(i*31).toString('hex'));
  for(const text of messages)assert.equal(Buffer.from(R.sha256(text)).toString('hex'),native.createHash('sha256').update(text).digest('hex'));
  const state={a:1,b:['银行','钢琴']},domain='vector:v2';
  const digest=native.createHash('sha256').update(JSON.stringify([domain,state])+'|0').digest();
  const expected=digest.readUInt32BE(0)%747;
  assert.equal(typeof R.stateIndex(state,747,domain),'number');
  assert.equal(R.stateIndex(state,747,domain),expected);
  assert.equal(R.stateIndex({b:['银行','钢琴'],a:1},747,domain),expected);
  for(let i=0;i<20;i++)R.stateIndex({i},24);
  assert.equal(R.stateIndex(state,747,domain),expected);
  for(const count of [1,2,24,747,0x100000000]){const value=R.stateIndex(state,count);assert.ok(Number.isInteger(value)&&value>=0&&value<count);}
  assert.throws(()=>R.stateIndex(state,0));assert.throws(()=>R.stateIndex(undefined,10));
  const a=R.dailyIndex('2026-12-05',0,state,0x100000000);
  assert.notEqual(a,R.dailyIndex('2026-12-05',1,state,0x100000000));
  assert.notEqual(a,R.dailyIndex('2026-12-06',0,state,0x100000000));
  assert.throws(()=>R.dailyIndex('invalid',0,state,10));
});
test('SHA-256 streams and daily shuffles are synchronous and deterministic',()=>{
  const a=R.create(['date','offset',0]),b=R.create(['date','offset',0]);
  const first=Array.from({length:40},()=>a.int(747));
  const second=Array.from({length:40},()=>b.int(747));assert.deepEqual(first,second);
  assert.equal(typeof R.dailyRandom('2026-12-05',0).int(25),'number');
  const x=R.shuffle([1,2,3,4,5],R.dailyRandom('2026-12-05',0).int);
  const y=R.shuffle([1,2,3,4,5],R.dailyRandom('2026-12-05',0).int);assert.deepEqual(x,y);
});
test('SHA-256 rejection sampling advances digest blocks and does not need browser crypto',()=>{
  const vm=require('node:vm'),fs=require('node:fs');let calls=0;
  const context=vm.createContext({PartySHA256:()=>{const bytes=new Uint8Array(32);if(calls++===0)bytes.fill(255);return bytes;}});
  vm.runInContext(fs.readFileSync(require.resolve('./random.js'),'utf8'),context);
  assert.equal(context.PartyRandom.stateIndex({},3),0);assert.equal(calls,2);
  const pure=vm.createContext({TextEncoder});
  for(const file of ['./sha256.js','./random.js'])vm.runInContext(fs.readFileSync(require.resolve(file),'utf8'),pure);
  assert.equal(pure.PartyRandom.stateIndex({text:'银行'},747),R.stateIndex({text:'银行'},747));
});
