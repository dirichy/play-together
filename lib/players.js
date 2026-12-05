/* Shared player names, unique colors and setup markup; game state stays with callers. */
(function(root){
  'use strict';
  const PLAYER_COLORS = [
    { id: 'green', name: '森林绿', color: '#32694d', tint: '#e6f0e8' },
    { id: 'orange', name: '橘子橙', color: '#b65d20', tint: '#fbecdf' },
    { id: 'blue', name: '海洋蓝', color: '#356bb3', tint: '#e6eefb' },
    { id: 'pink', name: '莓果粉', color: '#b34b7d', tint: '#f9e6ef' },
    { id: 'purple', name: '葡萄紫', color: '#8053a8', tint: '#eee6f7' },
    { id: 'gold', name: '蜂蜜金', color: '#97700d', tint: '#f8f0d3' },
    { id: 'teal', name: '湖水青', color: '#217b7b', tint: '#def1ef' },
    { id: 'red', name: '番茄红', color: '#bb4444', tint: '#fbe6e3' },
    { id: 'slate', name: '石板灰', color: '#536477', tint: '#e8edf1' },
    { id: 'olive', name: '橄榄绿', color: '#6c762e', tint: '#eff1dd' },
  ];
  function normalizeColors(count, preferred = []) {
    const available = PLAYER_COLORS.map(c => c.id);
    // Reserve valid existing choices before filling empty or duplicate slots.
    const used = new Set();
    const result = Array.from({ length: count }, (_, i) => {
      const id = preferred[i];
      if (available.includes(id) && !used.has(id)) { used.add(id); return id; }
      return null;
    });
    return result.map(id => {
      if (id) return id;
      const free = available.find(candidate => !used.has(candidate));
      used.add(free); return free;
    });
  }

  const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const name = (names,id) => names[id].trim() || `玩家 ${id+1}`;
  const color = (colors,id) => PLAYER_COLORS.find(c=>c.id===colors[id]);
  const colorStyle = (colors,id) => {const c=color(colors,id);return `--player-color:${c.color};--player-tint:${c.tint}`;};
  function chooseColor(colors,id,chosen){
    if(!Number.isInteger(id)||id<0||id>=colors.length||!PLAYER_COLORS.some(c=>c.id===chosen))return colors;
    const result=[...colors],owner=result.indexOf(chosen);
    if(owner>=0)result[owner]=result[id];result[id]=chosen;return result;
  }
  function fields(names,colors){return names.map((n,i)=>`<div class="player-input" style="${colorStyle(colors,i)}"><button type="button" class="player-color-button" data-color-player="${i}" aria-label="为${escape(name(names,i))}选择颜色，当前${color(colors,i).name}" title="选择颜色：${color(colors,i).name}">${i+1}</button><input name="player-${i}" data-player="${i}" aria-label="玩家 ${i+1} 的名字" placeholder="玩家 ${i+1}" maxlength="16" autocomplete="off" value="${escape(n)}"></div>`).join('');}
  function resize(names,colors,count){return {names:Array.from({length:count},(_,i)=>names[i]||''),colors:normalizeColors(count,colors)};}
  function attachColorPicker({dialog,title,options,close,getPlayers,onChange}){
    let selected=null;
    close.addEventListener('click',()=>dialog.close());
    options.addEventListener('click',event=>{
      const button=event.target.closest('[data-color]');if(!button||selected===null)return;
      const {colors}=getPlayers();onChange(chooseColor(colors,selected,button.dataset.color));dialog.close();
    });
    return {show(id){
      const {names,colors}=getPlayers();selected=id;title.textContent=`给${name(names,id)}选个颜色`;
      options.innerHTML=PLAYER_COLORS.map(c=>{const owner=colors.indexOf(c.id);return `<button type="button" class="color-choice" data-color="${c.id}" style="--player-color:${c.color};--player-tint:${c.tint}" aria-pressed="${colors[id]===c.id}"><span class="color-swatch" aria-hidden="true"></span><strong>${c.name}</strong><small>${owner===id?'当前颜色':owner>=0?`与${escape(name(names,owner))}交换`:'可选择'}</small></button>`;}).join('');dialog.showModal();
    }};
  }
  const api={PLAYER_COLORS,normalizeColors,escape,name,color,colorStyle,chooseColor,fields,resize,attachColorPicker};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PartyPlayers=api;
})(globalThis);
