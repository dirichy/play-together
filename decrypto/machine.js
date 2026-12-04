(() => {
  'use strict';
  const $ = s=>document.querySelector(s), D=window.Decrypto, words=window.DECRYPTO_WORDS;
  const KEY='decrypto-machine-v1';
  const escapeHTML=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let machine=null, visible=false,screen='team';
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
    box.innerHTML=visible&&machine?.lastCode?`<span class="tiny">仅供本轮传密者查看</span><div class="secret-code">${D.formatCode(machine.lastCode)}</div><span class="tiny">看完先隐藏，再把手机放回桌面</span>`:'<p class="mono">SECRET CODE / 密码已隐藏</p><p class="muted">传密者拿起手机后，再查看密码。</p>';
    buttons.innerHTML=(visible?'<button class="primary" data-code="hide">隐藏密码</button>':`<button class="primary" data-code="draw">抽取${machine?.lastCode?'新':''}密码</button><button data-code="review" ${machine?.lastCode?'':'disabled'}>查看上次密码</button>`)+(machine?.lastCode?'<button class="check-button" data-code="check">给对方核对</button>':'');
  }
  function conceal(){visible=false;if(screen==='check'){screen='covered';render();}else renderSecret();}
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
    if(action==='check'&&machine.lastCode){screen='check';machine.covered=true;visible=true;save();render();return;}
    if(button.dataset.code==='draw'){machine.lastCode=[...D.CODES[D.randomIndex(D.CODES.length)]];visible=true;save();}
    if(button.dataset.code==='review'&&machine.lastCode)visible=true;
    if(button.dataset.code==='hide')visible=false;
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
