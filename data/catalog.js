/* Shared type catalog. Entries describe content, not the game that consumes it. */
(function(root){
  'use strict';
  const scaleSource={file:'sources/scale-prompts/original.csv',license:'来源与许可待确认，沿用仓库原有题库，不代表可任意转载。'};
  const catalog=[
    {id:'scale/general',name:'普通量表题',format:'scale-prompt',file:'questions/scale/general.js',count:400,adult:false,tags:['口头回答','程度排序'],source:scaleSource},
    {id:'scale/acting',name:'台词表演量表题',format:'scale-prompt',file:'questions/scale/acting.js',count:230,adult:false,tags:['表演','台词','程度排序'],source:scaleSource},
    {id:'scale/adult',name:'欲语还休量表题',format:'scale-prompt',file:'questions/scale/adult.js',count:270,adult:true,tags:['成人话题','私密话题','程度排序'],source:scaleSource},
    {id:'scale/improv',name:'大喜利量表题',format:'scale-prompt',file:'questions/scale/improv.js',count:300,adult:false,tags:['即兴创作','程度排序'],source:scaleSource},
    {id:'words/common-zh',name:'常用中文联想词',format:'word',file:'words/common-zh.js',count:747,adult:false,tags:['中文','联想','描述','绘画候选'],source:{url:'https://github.com/ZinkLu/decrypto-the-game/blob/9f990f173de3945e5ec232ffc4ac9d3cb20bd26e/server/internal/core/word_providers/words.txt',file:'sources/zinklu/words.txt',license:'MIT',licenseFile:'sources/zinklu/LICENSE.txt'}},
    {id:'words/drawing-zh',name:'就是多',format:'word',file:'words/drawing-zh.js',count:1267,adult:false,tags:['中文','绘画'],source:{url:'https://steamcommunity.com/sharedfiles/filedetails/?id=2499017147',license:'经作者 lsp 同意使用，保留来源。'}}
  ];
  const packs=new Map();
  function register(id,items){
    if(!catalog.some(entry=>entry.id===id))throw new Error(`未知数据类型：${id}`);
    if(packs.has(id))throw new Error(`数据类型重复加载：${id}`);
    packs.set(id,items);
  }
  function select(ids){
    return [...new Set(ids)].flatMap(id=>{
      if(!packs.has(id))throw new Error(`请先加载数据类型：${id}`);
      return packs.get(id);
    });
  }
  const api={catalog,register,select};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.PartyData=api;
})(globalThis);
