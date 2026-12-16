/* Shared, dependency-free game rules. */
(function (root) {
  'use strict';
  const P=typeof module!=='undefined'&&module.exports?require('../lib/players.js'):root.PartyPlayers;
  const {normalizeColors}=P;
  const R=typeof module!=='undefined'&&module.exports?require('../lib/random.js'):root.PartyRandom;
  function shuffle(values,random=Math.random){return R.shuffle(values,count=>Math.floor(random()*count));}
  function deal(playerCount, captain, captainPlays = false) {
    if (!Number.isInteger(playerCount) || playerCount < 3 || playerCount > 10) throw new Error('需要 3～10 位玩家');
    if (!Number.isInteger(captain) || captain < 0 || captain >= playerCount) throw new Error('队长无效');
    const numbers = shuffle(Array.from({ length: 10 }, (_, i) => i + 1));
    return Array.from({ length: playerCount }, (_, offset) => (captain + offset) % playerCount).filter(id => captainPlays || id !== captain).map((id, i) => ({ id, number: numbers[i] }));
  }
  function personalRound(questions,{date,offset=0,playerCount,categories,names=[]}){
    const session=R.dailySeed(date,offset);
    if(!Number.isInteger(playerCount)||playerCount<3||playerCount>10)throw new Error('需要 3～10 位玩家。');
    const selected=[...new Set(categories)].sort();
    const pool=questions.filter(question=>selected.includes(question.category));
    if(!pool.length)throw new Error('请至少选择一个有题目的分类。');
    const poolHash=Array.from(R.sha256(JSON.stringify(pool)),byte=>byte.toString(16).padStart(2,'0')).join('');
    const cycle=Math.floor(offset/pool.length);
    const questionOrder=R.shuffle(pool,R.create({date,categories:selected,poolHash,cycle,domain:'topten:questions'}).int);
    const question=questionOrder[offset%pool.length];
    const numbers=R.shuffle(Array.from({length:10},(_,i)=>i+1),R.create({session,playerCount,domain:'topten:numbers'}).int);
    const cards=Array.from({length:playerCount},(_,id)=>({id,number:numbers[id]}));
    const signature=Array.from(R.sha256(JSON.stringify({session,playerCount,poolHash,names})).slice(0,4),byte=>byte.toString(16).padStart(2,'0')).join('');
    return {question,cards,signature};
  }
  function personalConfig(input,availableCategories){
    const data=typeof input==='string'?JSON.parse(input):input;
    if(!data||!Array.isArray(data.names)||data.names.length<3||data.names.length>10||data.names.some(name=>typeof name!=='string'||!name.trim()||name.length>16)||new Set(data.names.map(name=>name.trim())).size!==data.names.length)throw new Error('设置需要 3～10 个不重复的玩家名字。');
    R.dailySeed(data.date,data.offset);
    if(!Array.isArray(data.categories)||!data.categories.length||data.categories.some(category=>!availableCategories.includes(category)))throw new Error('题库分类无效。');
    return {date:data.date,offset:data.offset,names:data.names.map(name=>name.trim()),colors:normalizeColors(data.names.length,Array.isArray(data.colors)?data.colors:[]),categories:[...new Set(data.categories)]};
  }
  const api = { shuffle, deal, personalRound, personalConfig };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TopTenGame = api;
})(globalThis);
