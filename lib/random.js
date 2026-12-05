/* Shared synchronous SHA-256 randomness and date/state-derived choices. */
(function(root){
  'use strict';
  const RANGE=0x100000000;
  const sha256=typeof module!=='undefined'&&module.exports?require('./sha256.js'):root.PartySHA256;
  function countCheck(count){if(!Number.isInteger(count)||count<1||count>RANGE)throw new Error('随机范围需要为 1～2^32 的整数。');}
  function sample(count,next){countCheck(count);const limit=Math.floor(RANGE/count)*count;let value;do{value=next();}while(value>=limit);return value%count;}
  function stateText(value,stack=new Set()){
    if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
    if(typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
    if(typeof value!=='object'||stack.has(value))throw new Error('状态只支持无循环的 JSON 数据。');
    stack.add(value);
    let text;
    if(Array.isArray(value))text='['+Array.from(value,item=>stateText(item,stack)).join(',')+']';
    else if(Object.prototype.toString.call(value)==='[object Object]')text='{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stateText(value[key],stack)).join(',')+'}';
    else throw new Error('状态只支持无循环的 JSON 数据。');
    stack.delete(value);return text;
  }
  function secureInt(count){const value=new Uint32Array(1);return sample(count,()=>{root.crypto.getRandomValues(value);return value[0];});}
  function shuffle(items,pick=secureInt){
    const result=[...items];for(let i=result.length-1;i>0;i--){const j=pick(i+1);if(!Number.isInteger(j)||j<0||j>i)throw new Error('随机索引无效。');[result[i],result[j]]=[result[j],result[i]];}return result;
  }
  function dailySeed(date,offset=0){
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('日期格式应为 YYYY-MM-DD。');
    const [year,month,day]=date.split('-').map(Number),parsed=new Date(date+'T12:00:00Z');
    if(year<1||!Number.isFinite(parsed.getTime())||parsed.getUTCFullYear()!==year||parsed.getUTCMonth()+1!==month||parsed.getUTCDate()!==day)throw new Error('日期无效。');
    if(!Number.isSafeInteger(offset)||offset<0)throw new Error('偏移需要为非负安全整数。');
    return `${date}#${offset}`;
  }
  function stateIndex(state,count,domain='state-index'){
    countCheck(count);
    const text=stateText([domain,state]),limit=Math.floor(RANGE/count)*count;
    for(let nonce=0;;nonce++){
      const bytes=sha256(text+'|'+nonce),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      for(let offset=0;offset<32;offset+=4){const value=view.getUint32(offset,false);if(value<limit)return value%count;}
    }
  }
  function create(seed){
    const text=stateText(['random-stream',seed]);
    let counter=0,block=null,offset=32;
    function next(){
      if(offset===32){const bytes=sha256(text+'|'+counter++);block=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);offset=0;}
      const value=block.getUint32(offset,false);offset+=4;return value;
    }
    return {uint32:next,float:()=>next()/RANGE,int:count=>sample(count,next)};
  }
  function dailyRandom(date,offset=0,domain='daily-random'){return create([domain,dailySeed(date,offset)]);}
  function dailyIndex(date,offset,state,count,domain='daily-state'){
    return stateIndex({session:dailySeed(date,offset),state},count,domain);
  }
  function localDate(date=new Date()){return `${String(date.getFullYear()).padStart(4,'0')}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
  const api={sha256,create,stateIndex,secureInt,shuffle,dailySeed,dailyRandom,dailyIndex,localDate};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PartyRandom=api;
})(globalThis);
