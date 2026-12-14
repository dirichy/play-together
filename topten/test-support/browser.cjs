const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const path = require('node:path');
const base = path.resolve(__dirname, '..') + path.sep;
const { Node } = require('./node.cjs');
const decode = value => value.replace(/&(amp|lt|gt|quot|#39);/g,(_,s)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[s]);
function parse(html) {
  const fragment = new Node('fragment'), stack = [fragment];
  for (const token of html.match(/<[^>]*>|[^<]+/g) || []) {
    if (token.startsWith('</')) { stack.pop(); continue; }
    if (token.startsWith('<!')) continue;
    if (token.startsWith('<')) {
      const [,tag,raw] = token.match(/^<([\w-]+)([^>]*)>/);
      const attrs = {};
      for (const [,key,val] of raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[key] = decode(val ?? '');
      const node = new Node(tag, attrs); stack.at(-1).appendChild(node);
      if (!['input','meta','link','br','hr'].includes(tag)) stack.push(node);
    } else { const node = new Node('#text'); node.nodeValue = decode(token); stack.at(-1).appendChild(node); }
  }
  return fragment;
}
Object.defineProperties(Node.prototype,{
  id:{get(){return this.getAttribute('id')||'';}},
  dataset:{get(){const ds={}; for(const [k,v] of Object.entries(this.attrs)) if(k.startsWith('data-')) ds[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v; return ds;}},
  disabled:{get(){return this.hasAttribute('disabled');}},
  textContent:{get(){return this.nodeType===3?this.nodeValue:this.childNodes.map(c=>c.textContent).join('');},set(v){this.childNodes=[];const text=new Node('#text');text.nodeValue=v;this.appendChild(text);}},
  innerHTML:{set(v){const tree=parse(v);if(this.nodeName==='TEMPLATE')this.content=tree;else{this.childNodes=[];for(const child of [...tree.childNodes])this.appendChild(child);}}},
  classList:{get(){return {add:(...cs)=>{this.attrs.class=[...new Set([...(this.attrs.class||'').split(' '),...cs])].join(' ');}, remove:(...cs)=>{this.attrs.class=(this.attrs.class||'').split(' ').filter(x=>!cs.includes(x)).join(' ');}};}}
});
Node.prototype.matches=function(selector){
  if(this.nodeType!==1)return false;
  const notDisabled=selector.includes(':not(:disabled)'); selector=selector.replace(':not(:disabled)','');
  if(notDisabled&&this.disabled)return false;
  if(selector.startsWith('#'))return this.id===selector.slice(1);
  if(selector.startsWith('.'))return (this.attrs.class||'').split(' ').includes(selector.slice(1));
  if(selector.startsWith('['))return [...selector.matchAll(/\[([^=\]]+)(?:="([^"]*)")?\]/g)].every(([,k,v])=>this.hasAttribute(k)&&(v===undefined||this.getAttribute(k)===v));
  return this.nodeName===selector.toUpperCase();
};
Node.prototype.querySelectorAll=function(selector){return this.childNodes.flatMap(child=>[...(child.matches(selector)?[child]:[]),...child.querySelectorAll(selector)]);};
Node.prototype.querySelector=function(selector){return this.querySelectorAll(selector)[0]||null;};
Node.prototype.closest=function(selector){return this.matches(selector)?this:this.parentNode?.closest(selector)||null;};
Node.prototype.contains=function(other){return !!other&&(this===other||this.childNodes.some(child=>child.contains(other)));};
Node.prototype.addEventListener=function(type,fn){this.listeners||={};(this.listeners[type]||=[]).push(fn);};
Node.prototype.fire=function(type,extra={}){const event={target:this,preventDefault(){},...extra};for(let node=this;node;node=node.parentNode)for(const fn of node.listeners?.[type]||[])fn(event);};
Node.prototype.focus=function(){};
Node.prototype.showModal=function(){this.open=true;};
Node.prototype.close=function(){this.open=false;};
function mount(storage=new Map(),href='https://example.test/games/topten/',today) {
  const doc=parse(fs.readFileSync(base+'index.html','utf8'));
  doc.createElement=tag=>new Node(tag);
  const win=new Node('window');win.location=new URL(href);win.history={replaceState:(_state,_title,url)=>{win.location=new URL(url,win.location.href);}};let scrolls=0;win.scrollTo=()=>scrolls++;
  doc.defaultView=win;doc.body=doc.querySelector('body');
  const root=doc.querySelector('#app');root.ownerDocument=doc;
  const frames=new Map();let nextFrame=0;win.innerHeight=600;win.scrollY=0;
  win.requestAnimationFrame=callback=>{frames.set(++nextFrame,callback);return nextFrame;};
  win.cancelAnimationFrame=id=>frames.delete(id);
  win.scrollBy=(x,y)=>{win.scrollY=Math.max(0,win.scrollY+y);};
  const context=vm.createContext({window:win,document:doc,URL,URLSearchParams,TextEncoder,TextDecoder,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},console});
  for(const file of ['../lib/confirm.js','../lib/session-link.js','../lib/sha256.js','../lib/random.js','../data/catalog.js','../data/questions/scale/general.js','../data/questions/scale/acting.js','../data/questions/scale/adult.js','../data/questions/scale/improv.js','../lib/players.js','../lib/secret.js','game.js','dom.js','sort.js','app.js']){
    win.PartyPlayers=context.PartyPlayers;win.PartySecret=context.PartySecret;win.PartyConfirm=context.PartyConfirm;win.PartyLink=context.PartyLink;win.PartyData=context.PartyData;win.PartyRandom=context.PartyRandom;
    if(file==='app.js'){win.TopTenGame=context.TopTenGame;win.TopTenDOM=context.TopTenDOM;win.TopTenSort=context.TopTenSort;}
    if(file==='app.js'&&today)win.PartyRandom.localDate=today;
    let source=fs.readFileSync(base+file,'utf8');
    if(file==='app.js')source=source.replace(/\}\)\(\);\s*$/, 'window.__testState = () => state; })();');
    vm.runInContext(source,context,{filename:file});
  }
  const $=s=>doc.querySelector(s), click=s=>{const el=$(s);assert.ok(el,`Missing ${s}`);el.fire('click');};
  return {doc,win,$,click,storage,root,state:()=>JSON.parse(JSON.stringify(win.__testState())),submit:()=>$('#setup-form').fire('submit'),scrolls:()=>scrolls,
    frame:()=>{const [id,callback]=frames.entries().next().value||[];if(callback){frames.delete(id);callback();}},
    pointer:(type,target,y,extra={})=>target.fire(type,{pointerId:1,clientX:20,clientY:y,button:0,isPrimary:true,pointerType:'touch',...extra}),
  };
}

Node.prototype.setPointerCapture=function(id){this.pointers||=new Set();this.pointers.add(id);};
Node.prototype.hasPointerCapture=function(id){return !!this.pointers?.has(id);};
Node.prototype.releasePointerCapture=function(id){this.pointers?.delete(id);};
Node.prototype.remove=function(){this.parentNode?.removeChild(this);};
Node.prototype.getBoundingClientRect=function(){
  const siblings=this.parentNode?.childNodes.filter(child=>child.hasAttribute('data-sortable'))||[];
  let page=this;while(page&&!page.ownerDocument)page=page.parentNode;
  const scroll=page?.ownerDocument?.defaultView.scrollY||0;
  return {top:100+Math.max(0,siblings.indexOf(this))*74-scroll,height:64,left:10,width:340};
};
Object.defineProperty(Node.prototype,'style',{get(){return this.styleObject||=(Object.create(null));}});
module.exports={mount};
