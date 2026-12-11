/* Runs only inside an isolated replay frame, before the game's own scripts. */
(function(root){
  'use strict';
  function install(config){
  if(!config)return;
  function temporaryStorage(){
    const memory=new Map();
    return {getItem:key=>memory.get(String(key))??null,setItem:(key,value)=>memory.set(String(key),String(value)),removeItem:key=>memory.delete(String(key)),clear:()=>memory.clear(),key:index=>[...memory.keys()][index]??null,get length(){return memory.size;}};
  }
  Object.defineProperty(window,'localStorage',{value:temporaryStorage(),configurable:true});
  Object.defineProperty(window,'sessionStorage',{value:temporaryStorage(),configurable:true});
  // Synthetic replay gestures have no browser-owned pointer to capture.
  const captures=new WeakMap();
  Element.prototype.setPointerCapture=function(id){let ids=captures.get(this);if(!ids)captures.set(this,ids=new Set());ids.add(id);};
  Element.prototype.hasPointerCapture=function(id){return !!captures.get(this)?.has(id);};
  Element.prototype.releasePointerCapture=function(id){captures.get(this)?.delete(id);};
  document.addEventListener('click',event=>{if(event.target.closest('a'))event.preventDefault();},true);
  document.addEventListener('submit',event=>event.preventDefault(),true);
  // srcdoc uses a temporary URL; share the real game address and imported hash.
  if(config.url){
    let linkedHash=new URL(config.url).hash;
    window.history.replaceState=()=>{};
    Object.defineProperty(window,'PartyLink',{configurable:true,set(link){
      const create=link.create,read=link.read;
      link.create=(_base,...args)=>create(config.url,...args);
      link.read=(hash,...args)=>{const value=read(hash||linkedHash,...args);linkedHash='';return value;};
      Object.defineProperty(window,'PartyLink',{value:link,writable:true,configurable:true});
    }});
  }
  if(config.game==='topten'){
    function permutation(values,target){const pool=[...values],out=[];for(let i=pool.length-1;i>0;i--){const j=pool.indexOf(target[i]);out.push((j+.5)/(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}return out;}
    const numbers=permutation([1,2,3,4,5,6,7,8,9,10],[2,8,4,6,1,3,5,7,9,10]);
    const order=permutation([0,1,2,3],[1,0,3,2]);
    const questions=Array.from({length:399},(_,i)=>{const count=400-i;return ((count===2?0:count-1)+.5)/count;});
    const sequence=[...numbers,...order,...questions,...numbers,...order];let at=0;
    Math.random=()=>sequence[at++]??.5;
  }
  if(config.game==='fakeartist'||config.game==='decrypto'){
    let at=0;
    Object.defineProperty(window,'PartyRandom',{configurable:true,set(random){
      random.secureInt=count=>{
        const n=at++;
        if(config.game==='fakeartist'){
          if(n===0)return window.PartyData.select(['words/drawing-zh']).indexOf('苹果');
          if(n===1)return 2;
          return count-1;
        }
        const targets=config.team==='enemy'?['火车','猫','火山','面包']:['银行','苹果','海盗','月亮'];
        if(n<4)return window.PartyData.select(['words/common-zh']).filter(word=>!targets.slice(0,n).includes(word)).indexOf(targets[n]);
        const code=config.team==='enemy'?'241':'314';
        return window.Decrypto.CODES.findIndex(value=>value.join('')===code);
      };
      Object.defineProperty(window,'PartyRandom',{value:random,writable:true,configurable:true});
    }});
  }
  }
  root.PartyDemoFrame={install};
})(globalThis);
