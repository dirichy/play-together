const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const path = require('node:path');
const base = path.resolve(__dirname, '..') + path.sep;
const { Node } = require('../../topten/test-support/node.cjs');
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
  disabled:{get(){return this.hasAttribute('disabled');},set(value){if(value)this.setAttribute('disabled','');else this.removeAttribute('disabled');}},
  hidden:{get(){return this.hasAttribute('hidden');},set(value){if(value)this.setAttribute('hidden','');else this.removeAttribute('hidden');}},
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
function mount(storage=new Map(), failStorage=false,href='https://example.test/games/codenames/',today) {
  const doc=parse(fs.readFileSync(base+'index.html','utf8'));
  doc.createElement=tag=>new Node(tag);
  const win=new Node('window');win.location=new URL(href);win.history={replaceState:(_state,_title,url)=>{win.location=new URL(url,win.location.href);}};
  const context=vm.createContext({window:win,document:doc,URL,URLSearchParams,TextEncoder,TextDecoder,btoa,atob,crypto:require('node:crypto').webcrypto,localStorage:{
    getItem:k=>{if(failStorage)throw new Error('storage blocked');return storage.get(k)||null;},
    setItem:(k,v)=>{if(failStorage)throw new Error('storage blocked');storage.set(k,v);},
  },console});
  const files=['../lib/confirm.js','../lib/session-link.js','../lib/sha256.js','../lib/random.js','../data/catalog.js','../data/words/common-zh.js','core.js','app.js'];
  for(const file of files){
    win.PartyConfirm=context.PartyConfirm;win.PartyLink=context.PartyLink;win.PartyData=context.PartyData;win.PartyRandom=context.PartyRandom;win.Codenames=context.Codenames;
    if(file==='app.js'&&today)win.PartyRandom.localDate=today;
    vm.runInContext(fs.readFileSync(base+file,'utf8'),context,{filename:file});
  }
  const $=s=>doc.querySelector(s), click=s=>{const el=$(s);assert.ok(el,`Missing ${s}`);if(!el.disabled)el.fire('click');};
  const input=(selector,value)=>{const el=$(selector);assert.ok(el,`Missing ${selector}`);el.value=String(value);el.fire('input');};
  return {doc,win,$,click,input,storage,state:()=>JSON.parse(storage.get('codenames-local')||'null')};
}
module.exports={mount};
