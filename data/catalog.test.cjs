const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {catalog}=require('./catalog.js');

test('every catalog type has complete, unique data matching its declared format and count',()=>{
  assert.equal(new Set(catalog.map(type=>type.id)).size,catalog.length);
  const questionIds=new Set();
  for(const type of catalog){
    const items=require('./'+type.file);
    assert.equal(items.length,type.count,type.id);
    assert.ok(type.tags.length && type.source.license && (type.source.file || type.source.url));
    if(type.source.file)assert.ok(fs.existsSync(path.join(__dirname,type.source.file)));
    if(type.format==='word'){
      assert.ok(items.every(word=>typeof word==='string' && word.trim()===word && word.length>0));
      assert.equal(new Set(items).size,items.length);
    }else{
      for(const item of items){
        for(const key of ['id','category','text','low','high'])assert.ok(typeof item[key]==='string' && item[key].trim(),`${type.id}: ${key}`);
        assert.ok(!questionIds.has(item.id),item.id);questionIds.add(item.id);
      }
    }
  }
  assert.equal(questionIds.size,1200);
  assert.equal(catalog.find(type=>type.id==='scale/adult').adult,true);
});

test('two independent games can select the same browser packs without game-specific globals',()=>{
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'catalog.js'),'utf8'),context);
  const api=context.PartyData;
  assert.throws(()=>api.select(['words/common-zh']),/请先加载/);
  assert.throws(()=>api.register('unknown',[]),/未知数据/);
  for(const type of catalog){
    vm.runInContext(fs.readFileSync(path.join(__dirname,type.file),'utf8'),context);
    assert.deepEqual(JSON.parse(JSON.stringify(api.select([type.id]))),require('./'+type.file));
  }
  const gameOne=api.select(['scale/general','scale/acting']);
  const gameTwo=api.select(['scale/general']);
  assert.equal(gameOne.length,630);assert.equal(gameTwo.length,400);
  assert.equal(api.select(['scale/general','scale/general']).length,400);
  gameOne.reverse();assert.equal(api.select(['scale/general'])[0].id,'A001');
  assert.equal(api.select(['words/common-zh']).length,747);
  assert.throws(()=>api.register('scale/general',[]),/重复加载/);
  assert.equal(context.TOP_TEN_QUESTIONS,undefined);assert.equal(context.DECRYPTO_WORDS,undefined);
});
