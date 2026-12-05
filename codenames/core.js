(function(root){
  'use strict';
  const R=typeof module!=='undefined'&&module.exports?require('../lib/random.js'):root.PartyRandom;
  const randomIndex=R.secureInt,shuffle=R.shuffle,kinds=['red','blue','neutral','assassin'];
  function makeGame(words,first='red',pick=randomIndex){
    if(!['red','blue'].includes(first))throw new Error('请选择红队或蓝队先手。');
    const pool=[...new Set(words)];
    if(pool.length<25)throw new Error('词库至少需要 25 个不同词语。');
    const identities=shuffle([...Array(9).fill(first),...Array(8).fill(first==='red'?'blue':'red'),...Array(7).fill('neutral'),'assassin'],pick);
    return {phase:'prepare',first,cards:shuffle(pool,pick).slice(0,25).map((word,i)=>({word,identity:identities[i],revealed:false})),daily:null,history:[]};
  }
  function replaceWord(game,index,words,pick=randomIndex){
    if(game.phase!=='prepare')throw new Error('词阵已锁定；可重开一局。');
    if(!Number.isInteger(index)||!game.cards[index])throw new Error('词语编号无效。');
    const candidates=words.filter(word=>!game.cards.some(card=>card.word===word));
    if(!candidates.length)throw new Error('没有可替换的词。');
    game.cards[index].word=candidates[pick(candidates.length)];
  }
  function dailyGame(words,first,date,offset=0){
    const game=makeGame(words,first,R.dailyRandom(date,offset,'codenames:layout').int);
    game.daily={date,offset};return game;
  }
  function dailyReplace(game,index,words){
    const date=game.daily?.date||R.localDate(),offset=game.daily?.offset??0;
    const state={first:game.first,board:game.cards.map(card=>card.word),target:index,vocabulary:words};
    replaceWord(game,index,words,count=>R.dailyIndex(date,offset,state,count,'codenames:replace'));
    game.daily={date,offset};
  }
  function reveal(game,index){
    if(game.phase!=='active'||!Number.isInteger(index)||!game.cards[index]||game.cards[index].revealed)return;
    game.cards[index].revealed=true;game.history.push(index);
  }
  function undo(game){const index=game.history.pop();if(index!==undefined)game.cards[index].revealed=false;}
  function restore(saved){
    if(!saved||!['prepare','active'].includes(saved.phase)||!['red','blue'].includes(saved.first)||!Array.isArray(saved.cards)||saved.cards.length!==25)return null;
    if(saved.cards.some(c=>!c||typeof c.word!=='string'||!c.word.trim()||c.word.length>80||typeof c.revealed!=='boolean')||new Set(saved.cards.map(c=>c.word)).size!==25)return null;
    for(const [identity,count] of [[saved.first,9],[saved.first==='red'?'blue':'red',8],['neutral',7],['assassin',1]])if(saved.cards.filter(c=>c.identity===identity).length!==count)return null;
    if(!Array.isArray(saved.history)||new Set(saved.history).size!==saved.history.length||saved.history.some(i=>!Number.isInteger(i)||!saved.cards[i]?.revealed))return null;
    if(saved.cards.filter(c=>c.revealed).length!==saved.history.length||saved.phase==='prepare'&&saved.history.length)return null;
    if(saved.daily!==null){
      if(!saved.daily)return null;
      try{R.dailySeed(saved.daily.date,saved.daily.offset);}catch{return null;}
    }
    return saved;
  }
  const checksum=text=>Array.from(R.sha256(text),byte=>byte.toString(16).padStart(2,'0')).join('');
  function gameCode(game){
    if(!restore(game))throw new Error('本局数据无效，无法生成局号。');
    const snapshot={first:game.first,words:game.cards.map(card=>card.word),identities:game.cards.map(card=>kinds.indexOf(card.identity)).join(''),date:game.daily?.date??null,offset:game.daily?.offset??null};
    const bytes=new TextEncoder().encode(JSON.stringify(snapshot));
    const body='CN.'+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    return body+'.'+checksum(body);
  }
  function fromCode(input){
    const code=String(input).trim(),parts=code.split('.');
    if(code.length>16000||parts.length!==3||parts[0]!=='CN')throw new Error('局号格式无效，请完整复制 CN 开头的局号。');
    const body=parts.slice(0,2).join('.');
    if(parts[2]!==checksum(body))throw new Error('局号校验失败，请检查是否漏字或多字。');
    let snapshot;
    try{
      if(!/^[A-Za-z0-9_-]+$/.test(parts[1])||parts[1].length%4===1)throw new Error();
      const encoded=parts[1].replace(/-/g,'+').replace(/_/g,'/');
      const binary=atob(encoded+'='.repeat((4-encoded.length%4)%4));
      snapshot=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,char=>char.charCodeAt(0))));
    }catch{throw new Error('局号内容无效，无法读取完整词阵。');}
    if(!snapshot||!Array.isArray(snapshot.words)||snapshot.words.length!==25||typeof snapshot.identities!=='string'||!/^[0-3]{25}$/.test(snapshot.identities))throw new Error('局号词阵或身份格式无效。');
    const game={phase:'active',first:snapshot.first,cards:snapshot.words.map((word,i)=>({word,identity:kinds[Number(snapshot.identities[i])],revealed:false})),daily:snapshot.date===null&&snapshot.offset===null?null:{date:snapshot.date,offset:snapshot.offset},history:[]};
    if(!restore(game))throw new Error('局号内的词语、日期或身份数量无效。');
    return game;
  }
  const api={randomIndex,shuffle,makeGame,replaceWord,reveal,undo,restore,dailyGame,dailyReplace,gameCode,fromCode};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Codenames=api;
})(globalThis);
