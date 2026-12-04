(() => {
  'use strict';
  const $ = s=>document.querySelector(s), D=window.Decrypto, words=window.DECRYPTO_WORDS;
  const KEY='decrypto-machine-v1';
  const escapeHTML=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let machine=null, visible=false;
  try {
    const saved=JSON.parse(localStorage.getItem(KEY));
    if(saved && ['prepare','active'].includes(saved.phase) && Array.isArray(saved.words) && saved.words.length===4 && new Set(saved.words).size===4 && saved.words.every(w=>typeof w==='string' && w.trim().length>0 && w.length<=80) && Number.isInteger(saved.points) && saved.points>=0 && Number.isInteger(saved.initialPoints) && saved.initialPoints>=saved.points && saved.initialPoints<=99 && Array.isArray(saved.seen) && saved.seen.every(w=>typeof w==='string')) {
      machine=saved;
      machine.lastCode=saved.lastCode ? D.parseCode(saved.lastCode.join('')) : null;
    }
  } catch { /* Invalid or unavailable storage starts a fresh book without showing a secret. */ }
  function save() { try{localStorage.setItem(KEY,JSON.stringify(machine));}catch{$('#storage-warning').hidden=false;} }
  function render() {
    if(!machine)return;
    $('#phase-label').textContent=machine.phase==='prepare'?'准备中 / 可换词':'已锁定 / 本队机密';
    $('#machine-hint').textContent=machine.phase==='prepare'?'一起检查词语。开始后整局不能再换词。':'四个编号整局不变。请勿让敌方看到关键词。';
    $('#words').innerHTML=machine.words.map((word,i)=>`<article class="word-card"><span class="number">${i+1}</span><strong>${escapeHTML(word)}</strong>${machine.phase==='prepare'?`<button data-replace="${i}" ${machine.points?'':'disabled'} aria-label="替换 ${i+1} 号词 ${escapeHTML(word)}">换词 · 1 点</button>`:''}</article>`).join('');
    $('#points').textContent=machine.points;
    $('#prepare-controls').hidden=machine.phase!=='prepare';
    $('#code-controls').hidden=machine.phase!=='active';
    renderSecret();
  }
  function renderSecret(){
    const box=$('#secret-box'), buttons=$('#code-buttons');
    box.innerHTML=visible&&machine?.lastCode?`<span class="tiny">仅供本轮传密者查看</span><div class="secret-code">${D.formatCode(machine.lastCode)}</div><span class="tiny">看完先隐藏，再把手机放回桌面</span>`:'<p class="mono">SECRET CODE / 密码已隐藏</p><p class="muted">传密者拿起手机后，再查看密码。</p>';
    buttons.innerHTML=visible?'<button class="primary" data-code="hide">隐藏密码</button>':`<button class="primary" data-code="draw">抽取${machine?.lastCode?'新':''}密码</button><button data-code="review" ${machine?.lastCode?'':'disabled'}>查看上次密码</button>`;
  }
  function conceal(){visible=false;renderSecret();}
  $('#words').addEventListener('click',e=>{
    const button=e.target.closest('[data-replace]');if(!button)return;
    try{machine=D.replaceWord(machine,Number(button.dataset.replace),words);save();render();$('#machine-error').textContent='';}catch(error){$('#machine-error').textContent=error.message;}
  });
  $('#start-game').addEventListener('click',()=>{machine.phase='active';save();render();});
  $('#code-buttons').addEventListener('click',e=>{
    const button=e.target.closest('[data-code]');if(!button||button.disabled||machine?.phase!=='active')return;
    if(button.dataset.code==='draw'){machine.lastCode=[...D.CODES[D.randomIndex(D.CODES.length)]];visible=true;save();}
    if(button.dataset.code==='review'&&machine.lastCode)visible=true;
    if(button.dataset.code==='hide')visible=false;
    renderSecret();
  });
  function newDialog(){conceal();$('#initial-points').value=machine?.initialPoints??3;$('#new-error').textContent='';$('#new-title').textContent=machine?'重新开始游戏？':'建立密码本';$('#new-dialog').showModal();}
  $('#new-machine').addEventListener('click',newDialog);
  $('#cancel-new').addEventListener('click',()=>$('#new-dialog').close());
  $('#new-form').addEventListener('submit',e=>{e.preventDefault();try{machine=D.makeMachine(words,Number($('#initial-points').value));visible=false;save();render();$('#new-dialog').close();}catch(error){$('#new-error').textContent=error.message;}});
  $('#help-button').addEventListener('click',()=>{conceal();$('#help-dialog').showModal();});
  $('#close-help').addEventListener('click',()=>$('#help-dialog').close());
  document.addEventListener('visibilitychange',conceal);window.addEventListener('blur',conceal);window.addEventListener('pagehide',conceal);window.addEventListener('pageshow',conceal);
  if(machine)render();else newDialog();
})();
