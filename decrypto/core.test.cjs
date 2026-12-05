const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('./core.js'),words=require('../data/words/common-zh.js').map(text=>({text,group:'zinklu'}));
test('all 24 permutations exist exactly once and parse as three unique digits',()=>{
  assert.equal(D.CODES.length,24);assert.equal(new Set(D.CODES.map(c=>c.join(''))).size,24);
  D.CODES.forEach(code=>assert.deepEqual(D.parseCode(code.join('-')),code));
  for(const invalid of ['111','1234','012','125','1x2x3','12',''])assert.throws(()=>D.parseCode(invalid));
  assert.equal(D.parseCode('',true),null);assert.deepEqual(D.parseCode('3，1，4'),[3,1,4]);
});
test('ZinkLu vocabulary matches the pinned upstream list after Chinese-only deduplication',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const source=fs.readFileSync(path.join(__dirname,'../data/sources/zinklu/words.txt'),'utf8');
  const expected=[...new Set(source.split(/\r?\n/).filter(s=>s.trim()).map(s=>s.replace(/\[[^\]]*\]\s*$/,'').trim()))];
  assert.equal(expected.length,747);assert.deepEqual(words.map(w=>w.text),expected);
  assert.equal(new Set(words.map(w=>w.text)).size,words.length);
  assert.ok(words.every(w=>!/[\[\]]/.test(w.text)));
  const license=fs.readFileSync(path.join(__dirname,'../data/sources/zinklu/LICENSE.txt'),'utf8');
  const js=fs.readFileSync(path.join(__dirname,'../data/words/common-zh.js'),'utf8');
  assert.ok(license.includes('Copyright (c) 2023 Lu'));
  assert.ok(js.includes(license.trim().split('\n').map(line=>' * '+line).join('\n')));
  const machine=D.makeMachine(words,3,()=>0);assert.equal(new Set(machine.words).size,4);
});
test('word replacement changes only its slot, excludes seen words, consumes points, and locks after start',()=>{
  let machine=D.makeMachine(words,3,()=>0);
  const original=[...machine.words];
  for(let i=0;i<3;i++){
    const before=[...machine.words],seen=[...machine.seen];
    machine=D.replaceWord(machine,1,words,()=>0);
    assert.equal(machine.points,2-i);assert.ok(!seen.includes(machine.words[1]));
    assert.deepEqual(machine.words.filter((_,i)=>i!==1),before.filter((_,i)=>i!==1));
  }
  machine=D.replaceWord(machine,0,words,()=>0);assert.equal(machine.points,-1);
  machine=D.replaceWord(machine,0,words,()=>0);assert.equal(machine.points,-2);
  assert.throws(()=>D.replaceWord({...machine,phase:'active',points:3},0,words));
  assert.equal(D.makeMachine(words,0,()=>0).points,0);
  for(const points of [-1,1.5,100])assert.throws(()=>D.makeMachine(words,points));
  assert.notEqual(machine.words[1],original[1]);
});
test('truth maps original clue sequence to columns; wrong guesses never change the mapping',()=>{
  const r=D.validateRecord({round:7,clues:['宝藏','存款','中秋'],correct:'314',sender:'314',interceptor:'134'});
  assert.deepEqual(D.columns(r),['存款','','宝藏','中秋']);
  assert.equal(D.result(r.correct,r.sender),'正确');assert.equal(D.result(r.correct,r.interceptor),'错误');
  const pending=D.validateRecord({round:2,clues:['线索','',''],correct:'',sender:'123',interceptor:''});
  assert.deepEqual(D.columns(pending),['','','','']);assert.equal(D.result(null,pending.sender),'待核对');
  assert.throws(()=>D.validateRecord({round:1,clues:['a','','c'],correct:'123'}));
});
test('sparse round entry, edits and collision detection are independent for both teams',()=>{
  const record=round=>D.validateRecord({round,clues:['a','b','c'],correct:'123'});
  let records=D.upsert([],record(8));records=D.upsert(records,record(2));
  assert.deepEqual(records.map(r=>r.round),[2,8]);
  records=D.upsert(records,record(3),8);assert.deepEqual(records.map(r=>r.round),[2,3]);
  assert.throws(()=>D.upsert(records,record(2),3));
  assert.deepEqual(D.upsert([],record(2)).map(r=>r.round),[2]);
  assert.throws(()=>record(0));assert.throws(()=>record(1.5));
});

test('random sampler rejects the biased tail and can select every code index',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const values=[0xffffffff,...Array.from({length:24},(_,i)=>i)];let calls=0;
  const context=vm.createContext({crypto:{getRandomValues:array=>{array[0]=values[calls++];return array;}}});
  vm.runInContext(fs.readFileSync(require.resolve('../lib/sha256.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(require.resolve('../lib/random.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(require.resolve('./core.js'),'utf8'),context);
  assert.equal(context.Decrypto.randomIndex(24),0);assert.equal(calls,2);
  for(let i=1;i<24;i++)assert.equal(context.Decrypto.randomIndex(24),i);
});

test('wrong code adds light clues only to guessed columns while preserving actual 123 columns',()=>{
  const make=(sender,interceptor)=>D.validateRecord({round:1,clues:['a','b','c'],correct:'123',sender,interceptor});
  for(const record of [make('124',''),make('','124'),make('124','124')]){
    const [{cells}]=D.intelRows([record]);
    assert.deepEqual(cells.map(c=>c.clue),['a','b','c','']);
    assert.deepEqual(cells.map(c=>c.extra),[[],[],[],['c']]);
  }
  const [{cells}]=D.intelRows([make('213','')]);
  assert.deepEqual(cells.map(c=>c.extra),[['b'],['a'],[],[]]);
});
test('interception intensity counts per-position enemy hits chronologically and recomputes after edits',()=>{
  const record=(round,code)=>D.validateRecord({round,clues:['a','b','c'],correct:'123',interceptor:code});
  const first=record(1,'124'),second=record(2,'123'),third=record(3,'143');
  const rows=D.intelRows([third,first,second]);
  assert.deepEqual(rows.map(r=>r.cells.map(c=>c.interceptHits)),[[1,1,0,0],[2,2,1,0],[3,0,2,0]]);
  assert.deepEqual(D.intelRows([second])[0].cells.map(c=>c.interceptHits),[1,1,1,0]);
  assert.deepEqual(D.intelRows([{...first,correct:null}])[0].cells.map(c=>c.extra),[[],[],[],[]]);
  assert.deepEqual(D.intelRows([{...first,interceptor:null}])[0].cells.map(c=>c.interceptHits),[0,0,0,0]);
});
