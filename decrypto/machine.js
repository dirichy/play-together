(() => {
  'use strict';
  const $ = s=>document.querySelector(s), D=window.Decrypto, words=window.DECRYPTO_WORDS;
  const KEY='decrypto-machine-v1';
  const escapeHTML=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let machine=null, visible=false,screen='team',hold=null;
  try {
    const saved=JSON.parse(localStorage.getItem(KEY));
    if(saved && ['prepare','active'].includes(saved.phase) && Array.isArray(saved.words) && saved.words.length===4 && new Set(saved.words).size===4 && saved.words.every(w=>typeof w==='string' && w.trim().length>0 && w.length<=80) && Number.isInteger(saved.points) && saved.points>=0 && Number.isInteger(saved.initialPoints) && saved.initialPoints>=saved.points && saved.initialPoints<=99 && Array.isArray(saved.seen) && saved.seen.every(w=>typeof w==='string')) {
      machine=saved;
      machine.lastCode=saved.lastCode ? D.parseCode(saved.lastCode.join('')) : null;
    }
  } catch { /* Invalid or unavailable storage starts a fresh book without showing a secret. */ }
  if(machine?.covered)screen='covered';
  function save() { try{localStorage.setItem(KEY,JSON.stringify(machine));}catch{$('#storage-warning').hidden=false;} }
  function render() {
    if(!machine)return;
    $('#phase-label').textContent=screen==='check'?'对方核对 / 词库已隐藏':screen==='covered'?'交接中 / 全部已隐藏':machine.phase==='prepare'?'准备中 / 可换词':'已锁定 / 本队机密';
    $('#machine-hint').textContent=screen!=='team'?'请在手机回到本队后，再返回密码本。':machine.phase==='prepare'?'一起检查词语。开始后整局不能再换词。':'四个编号整局不变。请勿让敌方看到关键词。';
    $('#words').hidden=screen!=='team';
    $('#new-machine').disabled=screen!=='team';
    $('#words').innerHTML=screen!=='team'?'':machine.words.map((word,i)=>`<article class="word-card"><span class="number">${i+1}</span><strong>${escapeHTML(word)}</strong>${machine.phase==='prepare'?`<button data-replace="${i}" ${machine.points?'':'disabled'} aria-label="替换 ${i+1} 号词 ${escapeHTML(word)}">换词 · 1 点</button>`:''}</article>`).join('');
    $('#points').textContent=machine.points;
    $('#prepare-controls').hidden=machine.phase!=='prepare';
    $('#code-controls').hidden=machine.phase!=='active';
    renderSecret();
  }
  function renderSecret(){
    const box=$('#secret-box'), buttons=$('#code-buttons');
    if(screen==='check'){
      box.innerHTML=`<span class="tiny">本次密码 · 请对方核对</span><div class="secret-code">${D.formatCode(machine.lastCode)}</div><span class="tiny">四个关键词已隐藏 · 密码未重新抽取</span>`;
      buttons.innerHTML='<button class="primary" data-code="finish-check">核对结束，隐藏全部</button>';
      return;
    }
    if(screen==='covered'){
      box.innerHTML='<p class="mono">交接保护 / 全部已隐藏</p><p class="muted">手机回到本队后，再打开密码本。</p>';
      buttons.innerHTML='<button class="primary" data-code="return-team">返回本队密码本</button>';
      return;
    }
    box.innerHTML=visible&&machine?.lastCode?`<span class="tiny">仅供本轮传密者查看</span><div class="secret-code">${D.formatCode(machine.lastCode)}</div><span class="tiny">松手即隐藏 · 四个关键词始终保留</span>`:'<p class="mono">SECRET CODE / 密码已隐藏</p><p class="muted">传密者拿起手机，按住下方按钮查看。</p>';
    // Keep the pressed button mounted: replacing it would cancel the gesture.
    if(!buttons.querySelector('[data-code="draw"]'))buttons.innerHTML='<button class="primary hold-secret" data-code="draw">按住抽取密码</button><button class="hold-secret" data-code="review">按住查看上次密码</button><button class="check-button" data-code="check">给对方核对</button>';
    buttons.querySelector('[data-code="draw"]').textContent=`按住抽取${machine?.lastCode?'新':''}密码`;
    buttons.querySelector('[data-code="review"]').disabled=!machine?.lastCode;
    buttons.querySelector('[data-code="check"]').disabled=!machine?.lastCode;
  }
  function conceal(){hold=null;visible=false;if(screen==='check'){screen='covered';render();}else renderSecret();}
  function startHold(event,kind){
    const button=event.target.closest('[data-code]');
    if(hold||!button||button.disabled||screen!=='team'||machine?.phase!=='active'||!['draw','review'].includes(button.dataset.code))return;
    if(kind==='pointer'&&(event.isPrimary===false||(event.button!==undefined&&event.button!==0)))return;
    if(kind==='key'&&(![' ','Enter'].includes(event.key)||event.repeat))return;
    event.preventDefault();
    hold={button,kind,id:kind==='pointer'?event.pointerId:event.key};
    if(button.dataset.code==='draw'){machine.lastCode=[...D.CODES[D.randomIndex(D.CODES.length)]];save();}
    visible=true;renderSecret();
  }
  const controls=$('#code-buttons');
  controls.addEventListener('pointerdown',event=>startHold(event,'pointer'));
  controls.addEventListener('keydown',event=>startHold(event,'key'));
  document.addEventListener('pointerup',event=>{if(hold?.kind==='pointer'&&hold.id===event.pointerId)conceal();});
  document.addEventListener('pointercancel',event=>{if(hold?.kind==='pointer'&&hold.id===event.pointerId)conceal();});
  document.addEventListener('keyup',event=>{if(hold?.kind==='key'&&hold.id===event.key){event.preventDefault();conceal();}});
  // Touch browsers implicitly capture the pointer; geometry catches a finger sliding off.
  document.addEventListener('pointermove',event=>{
    if(hold?.kind!=='pointer'||hold.id!==event.pointerId)return;
    const r=hold.button.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.left+r.width||event.clientY<r.top||event.clientY>r.top+r.height)conceal();
  });
  controls.addEventListener('pointerout',event=>{if(hold?.kind==='pointer'&&event.target===hold.button&&!hold.button.contains(event.relatedTarget))conceal();});
  controls.addEventListener('focusout',()=>{if(hold)conceal();});
  controls.addEventListener('contextmenu',event=>{if(event.target.closest('.hold-secret'))event.preventDefault();});
  $('#words').addEventListener('click',e=>{
    const button=e.target.closest('[data-replace]');if(!button)return;
    try{machine=D.replaceWord(machine,Number(button.dataset.replace),words);save();render();$('#machine-error').textContent='';}catch(error){$('#machine-error').textContent=error.message;}
  });
  $('#start-game').addEventListener('click',()=>{machine.phase='active';save();render();});
  $('#code-buttons').addEventListener('click',e=>{
    const button=e.target.closest('[data-code]');if(!button||button.disabled||machine?.phase!=='active')return;
    const action=button.dataset.code;
    if(action==='return-team'&&screen==='covered'){screen='team';machine.covered=false;visible=false;save();render();return;}
    if(action==='finish-check'&&screen==='check'){screen='covered';visible=false;render();return;}
    if(screen!=='team')return;
    if(action==='check'&&machine.lastCode){hold=null;screen='check';machine.covered=true;visible=true;save();render();return;}
    // A release can generate a click; it must never reveal or draw again.
    if(['draw','review'].includes(action))return;
    renderSecret();
  });
  function newDialog(){if(screen!=='team')return;conceal();$('#initial-points').value=machine?.initialPoints??3;$('#new-error').textContent='';$('#new-title').textContent=machine?'重新开始游戏？':'建立密码本';$('#new-dialog').showModal();}
  $('#new-machine').addEventListener('click',newDialog);
  $('#cancel-new').addEventListener('click',()=>$('#new-dialog').close());
  $('#new-form').addEventListener('submit',e=>{e.preventDefault();try{machine=D.makeMachine(words,Number($('#initial-points').value));visible=false;screen='team';save();render();$('#new-dialog').close();}catch(error){$('#new-error').textContent=error.message;}});
  $('#help-button').addEventListener('click',()=>{conceal();$('#help-dialog').showModal();});
  $('#close-help').addEventListener('click',()=>$('#help-dialog').close());
  document.addEventListener('visibilitychange',conceal);window.addEventListener('blur',conceal);window.addEventListener('pagehide',conceal);window.addEventListener('pageshow',conceal);
  if(machine)render();else newDialog();
})();
