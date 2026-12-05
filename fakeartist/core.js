/* Rules for the shared-phone variant: the page deals, everyone draws. */
(function(root){
  'use strict';
  const R=typeof module!=='undefined'&&module.exports?require('../lib/random.js'):root.PartyRandom;
  function newRound(words,count,previousWord=null,pick=R.secureInt){
    if(!Number.isInteger(count)||count<4||count>10)throw new Error('需要 4～10 位玩家。');
    const pool=[...new Set(words)].filter(word=>typeof word==='string'&&word.trim());
    if(!pool.length)throw new Error('词库为空。');
    const fresh=pool.filter(word=>word!==previousWord),choices=fresh.length?fresh:pool;
    return {word:choices[pick(choices.length)],fake:pick(count),order:R.shuffle(Array.from({length:count},(_,id)=>id),pick)};
  }
  function artist(round,turn){return round.order[turn%round.order.length];}
  function secret(round,id){return id===round.fake?'你是冒牌艺术家':round.word;}
  const api={newRound,artist,secret};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FakeArtist=api;
})(globalThis);
