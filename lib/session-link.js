/* Static, fragment-only game links. No requests or server-side session storage. */
(function(root){
  'use strict';
  function create(base,game,data){
    if(typeof game!=='string'||!game||typeof data!=='string'||!data||data.length>16000)throw new Error('对局链接数据无效。');
    const url=new URL(base),params=new URLSearchParams({game,data});
    url.hash=params.toString();return url.href;
  }
  function read(fragment,game){
    if(!fragment)return null;
    if(fragment.length>100000)throw new Error('对局链接过长。');
    const params=new URLSearchParams(fragment.replace(/^#/,''));
    if(!params.has('game')&&!params.has('data'))return null;
    if(params.getAll('game').length!==1||params.getAll('data').length!==1||params.get('game')!==game)throw new Error('对局链接与当前游戏不匹配。');
    const data=params.get('data');
    if(!data||data.length>16000)throw new Error('对局链接内容无效。');
    return data;
  }
  function clear(base){const url=new URL(base);url.hash='';return url.href;}
  const api={create,read,clear};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PartyLink=api;
})(globalThis);
