const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'frame.js'),'utf8');
function mount(config){
  const storage=new Map([['real-save','keep']]);
  const context=vm.createContext({frameElement:config?{partyDemo:config}:null,localStorage:storage,sessionStorage:storage,URL,URLSearchParams,history:{replaceState(){}},Element:class Element{},document:{addEventListener(){}}});
  vm.runInContext('window=globalThis',context);vm.runInContext(source,context);if(config)vm.runInContext('PartyDemoFrame.install(frameElement.partyDemo)',context);return {context,storage};
}
function script(context,file){vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});}
function data(context){script(context,'lib/random.js');script(context,'data/catalog.js');}
test('normal game pages keep their real storage and random source',()=>{
 const {context,storage}=mount();assert.equal(context.localStorage,storage);assert.equal(context.PartyRandom,undefined);assert.equal(context.sessionStorage,storage);
});
test('every replay frame has private, resettable temporary storage and synthetic pointer capture',()=>{
 const a=mount({game:'fakeartist'}),b=mount({game:'fakeartist'});
 a.context.localStorage.setItem('real-save','demo');assert.equal(a.storage.get('real-save'),'keep');assert.equal(b.context.localStorage.getItem('real-save'),null);
 assert.equal(a.context.sessionStorage.getItem('real-save'),null);assert.equal(a.context.localStorage.getItem('real-save'),'demo');assert.equal(a.context.localStorage.length,1);a.context.localStorage.removeItem('real-save');assert.equal(a.context.localStorage.length,0);
 vm.runInContext('const el=new Element();el.setPointerCapture(701);if(!el.hasPointerCapture(701))throw Error();el.releasePointerCapture(701);if(el.hasPointerCapture(701))throw Error()',a.context);
});
test('fake artist demo fixes only the random source and still uses the real deal',()=>{
 const {context}=mount({game:'fakeartist'});data(context);script(context,'data/words/drawing-zh.js');script(context,'fakeartist/core.js');
 const round=vm.runInContext("FakeArtist.newRound(PartyData.select(['words/drawing-zh']),5)",context);
 assert.equal(round.word,'苹果');assert.equal(round.fake,2);assert.deepEqual([...round.order],[0,1,2,3,4]);
});
test('both Decrypto machines use shared words and independently selected codes',()=>{
 for(const team of ['own','enemy']){
  const {context}=mount({game:'decrypto',team});data(context);script(context,'data/words/common-zh.js');script(context,'decrypto/core.js');
  const result=vm.runInContext("({machine:Decrypto.makeMachine(PartyData.select(['words/common-zh']).map(text=>({text,group:'zinklu'}))),code:Decrypto.CODES[Decrypto.randomIndex(24)]})",context);
  assert.deepEqual([...result.machine.words],team==='own'?['银行','苹果','海盗','月亮']:['火车','猫','火山','面包']);assert.equal(result.code.join(''),team==='own'?'314':'241');
 }
});
test('Top Ten demo preserves real shuffle/deal/question selection with fixed random inputs',()=>{
 const {context}=mount({game:'topten'});data(context);script(context,'lib/players.js');script(context,'topten/game.js');script(context,'data/questions/scale/general.js');
 const result=vm.runInContext("(()=>{TopTenGame.deal(4,0,true);TopTenGame.shuffle([0,1,2,3]);const question=TopTenGame.shuffle(PartyData.select(['scale/general']))[0];const cards=TopTenGame.deal(4,0,true);return {question,cards,order:TopTenGame.shuffle([0,1,2,3])};})()",context);
 assert.equal(result.question.id,'A002');assert.deepEqual(Array.from(result.cards,c=>c.number),[2,8,4,6]);assert.deepEqual([...result.order],[1,0,3,2]);
});
test('each executable chapter has a title and narration in the editable game script',()=>{
 const context=vm.createContext({});script(context,'demos/scenarios.js');
 for(const plan of Object.values(context.PartyDemoScenarios)){
  const markdown=fs.readFileSync(path.join(__dirname,'..',plan.captionGame,'demo.md'),'utf8');
  const ids=plan.steps.map(step=>step.id);assert.equal(new Set(ids).size,ids.length);
  const headings=[...markdown.matchAll(/^## ([A-Z]?\d+)\. .+$/gm)];
  for(const step of plan.steps){
   assert.equal(typeof step.run,'function');const position=headings.findIndex(h=>h[1]===step.id);assert.ok(position>=0,`${plan.title}: missing ${step.id}`);
   const section=markdown.slice(headings[position].index,headings[position+1]?.index??markdown.length);assert.match(section,/^旁白：.+$/m);
  }
 }
});

test('temporary srcdoc pages share real game URLs and consume an imported link once',()=>{
 const L=require('../lib/session-link.js'),base='https://example.test/friends/games/codenames/';
 const {context}=mount({game:'codenames',url:L.create(base,'codenames','known')});script(context,'lib/session-link.js');
 assert.equal(vm.runInContext("PartyLink.read('', 'codenames')",context),'known');
 assert.equal(vm.runInContext("PartyLink.read('', 'codenames')",context),null);
 const linked=vm.runInContext("PartyLink.create('about:srcdoc','codenames','next')",context);
 assert.ok(linked.startsWith(base+'#'));assert.equal(L.read(new URL(linked).hash,'codenames'),'next');
});
