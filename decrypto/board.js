(() => {
  'use strict';
  const $=s=>document.querySelector(s), D=window.Decrypto, KEY='decrypto-board-v1';
  const e=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const teamName=team=>team==='own'?'己方':'敌方', other=team=>team==='own'?'enemy':'own';
  let board=D.blankBoard(), editing=null, confirmAction=null;
  try {
    const saved=JSON.parse(localStorage.getItem(KEY));
    if(saved?.version===1) {
      const restored=D.blankBoard();
      restored.active=saved.active==='enemy'?'enemy':'own';
      for(const team of ['own','enemy']) {
        if(Array.isArray(saved.guesses?.[team])&&saved.guesses[team].length===4) restored.guesses[team]=saved.guesses[team].map(s=>String(s).slice(0,80));
        if(Array.isArray(saved.rounds?.[team])) {
          for(const record of saved.rounds[team]) {
            const normalized=D.validateRecord({...record,correct:record.correct?.join('')||'',sender:record.sender?.join('')||'',interceptor:record.interceptor?.join('')||''});
            restored.rounds[team]=D.upsert(restored.rounds[team],normalized);
          }
        }
        for(const metric of ['intercept','failure']) {
          const value=saved.scores?.[team]?.[metric];
          if(Number.isSafeInteger(value)&&value>=0)restored.scores[team][metric]=value;
        }
      }
      if(saved.draft&&['own','enemy'].includes(saved.draft.team)&&Array.isArray(saved.draft.clues)&&saved.draft.clues.length===3)restored.draft=saved.draft;
      board=restored;
    }
  } catch { $('#board-message').textContent='本机存档无法读取，已打开空白记录板。'; }
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(board));$('#save-state').textContent='已自动保存在本机';$('#storage-warning').hidden=true;return true;}
    catch{$('#storage-warning').hidden=false;$('#save-state').textContent='保存失败，请勿关闭页面';return false;}
  }
  function scoreView(){
    $('#scores').innerHTML=['own','enemy'].map(team=>{
      const s=board.scores[team], notices=[];
      if(s.intercept>=2)notices.push('✓ 两次截获：达到胜利条件');
      if(s.failure>=2)notices.push('! 两次通信失败：达到失败条件');
      return `<section class="score-team"><h2>${teamName(team)}队伍</h2>${[['intercept','截获成功'],['failure','通信失败']].map(([metric,label])=>`<div class="score-line"><span>${label}</span><div class="score-buttons"><button data-score-team="${team}" data-metric="${metric}" data-delta="-1" aria-label="${teamName(team)}${label}减一" ${s[metric]===0?'disabled':''}>−</button><output aria-label="${teamName(team)}${label}次数">${s[metric]}</output><button data-score-team="${team}" data-metric="${metric}" data-delta="1" aria-label="${teamName(team)}${label}加一">+</button></div></div>`).join('')}${notices.map(n=>`<p class="score-notice">${n}</p>`).join('')}</section>`;
    }).join('');
  }
  function guessDetails(record,guess,label){
    const status=D.result(record.correct,guess),cls=status==='正确'?'guess-ok':status==='错误'?'guess-wrong':'guess-pending';
    return `<p>${label}：<span class="mono">${D.formatCode(guess)}</span>${guess?` <span class="${cls}">${status==='正确'?'✓ ':status==='错误'?'✕ ':''}${status}</span>`:''}</p>`;
  }
  function tableView(){
    const team=board.active;
    for(const t of ['own','enemy']) { const tab=$(`#tab-${t}`);tab.setAttribute('aria-selected',String(t===team));tab.tabIndex=t===team?0:-1; }
    $('#intel-panel').setAttribute('aria-labelledby',`tab-${team}`);
    $('#table-caption').textContent=`${teamName(team)}情报：按正确密码归类的历史线索`;
    $('#intel-body').innerHTML=`<tr class="hypothesis"><th scope="row">推测</th>${board.guesses[team].map((guess,i)=>`<td><input data-guess="${i}" maxlength="80" value="${e(guess)}" aria-label="${teamName(team)} ${i+1} 号推测关键词" placeholder="待推测" autocomplete="off"></td>`).join('')}</tr>`+
      (board.rounds[team].length?board.rounds[team].map(record=>{
        const summary=record.correct?`正确 ${D.formatCode(record.correct)} · 传密${D.result(record.correct,record.sender)} / 截获${D.result(record.correct,record.interceptor)}`:'待公布密码 · 线索未归列';
        return `<tr><th scope="row"><button class="round-button" data-edit="${record.round}" aria-label="编辑${teamName(team)}第 ${record.round} 轮">${record.round}<small>编辑</small></button></th>${record.correct?D.columns(record).map(clue=>`<td>${e(clue)}</td>`).join(''):'<td colspan="4" class="unconfirmed">待公布 · '+record.clues.map(c=>e(c||'未填')).join(' / ')+'</td>'}</tr><tr class="detail-row"><td colspan="5"><details><summary>${e(summary)} · 详情</summary><div class="round-details"><p>原始顺序：${record.clues.map((clue,i)=>`${i+1}. ${e(clue||'未填')}`).join(' / ')}</p><p>正确密码：<strong class="mono">${record.correct?D.formatCode(record.correct):'待公布'}</strong></p>${guessDetails(record,record.sender,`传密方（${teamName(team)}）猜测`)}${guessDetails(record,record.interceptor,`截获方（${teamName(other(team))}）猜测`)}<button class="text-button" data-edit="${record.round}">编辑这轮</button></div></details></td></tr>`;
      }).join(''):'<tr><td colspan="5" class="empty-cell">还没有情报。<br>点「录入回合」，从任意轮开始记录。</td></tr>');
    $('#add-round').textContent=board.draft?'继续录入草稿':'录入回合';
  }
  function render(){scoreView();tableView();}
  function formValue(){return {team:$('#record-team').value,oldTeam:editing?.oldTeam??null,oldRound:editing?.oldRound??null,round:$('#record-round').value,clues:[0,1,2].map(i=>$(`#clue-${i}`).value),correct:$('#record-correct').value,sender:$('#record-sender').value,interceptor:$('#record-interceptor').value};}
  function saveDraft(){board.draft=formValue();$('#draft-status').textContent=save()?'草稿已自动保存':'草稿保存失败，请勿关闭';}
  function updateLabels(){const team=$('#record-team').value;$('#sender-label').textContent=`传密方（${teamName(team)}）猜测`;$('#interceptor-label').textContent=`截获方（${teamName(other(team))}）猜测`;}
  function fillForm(draft){
    editing={oldTeam:draft.oldTeam,oldRound:draft.oldRound};
    $('#record-title').textContent=draft.oldRound?'编辑回合':'录入回合';
    $('#record-team').value=draft.team;$('#record-round').value=draft.round;
    [0,1,2].forEach(i=>{$(`#clue-${i}`).value=draft.clues[i]||'';});
    for(const field of ['correct','sender','interceptor'])$(`#record-${field}`).value=draft[field]||'';
    $('#record-error').textContent='';$('#delete-row').hidden=!draft.oldRound;
    updateLabels();$('#record-dialog').showModal();
  }
  function newDraft(){
    const team=board.active, next=board.rounds[team].length?Math.max(...board.rounds[team].map(r=>r.round))+1:1;
    return {team,oldTeam:null,oldRound:null,round:Math.min(next,999),clues:['','',''],correct:'',sender:'',interceptor:''};
  }
  function openNew(){fillForm(board.draft||newDraft());saveDraft();}
  function confirm(title,text,callback){confirmAction=callback;$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;$('#confirm-dialog').showModal();}
  function editRound(round){
    const team=board.active,record=board.rounds[team].find(r=>r.round===round);
    const open=()=>{fillForm({team,oldTeam:team,oldRound:round,round,clues:record.clues,correct:record.correct?.join('')||'',sender:record.sender?.join('')||'',interceptor:record.interceptor?.join('')||''});saveDraft();};
    if(board.draft && !(board.draft.oldTeam===team&&board.draft.oldRound===round))confirm('替换未完成的草稿？','当前录入草稿将被替换，已经保存的回合记录不会改变。',open);
    else if(board.draft)fillForm(board.draft);else open();
  }
  document.querySelectorAll('[data-team]').forEach(button=>{
    button.addEventListener('click',()=>{board.active=button.dataset.team;save();tableView();});
    button.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const target=event.key==='Home'?'own':event.key==='End'?'enemy':other(board.active);$(`#tab-${target}`).click();$(`#tab-${target}`).focus();}});
  });
  $('#scores').addEventListener('click',event=>{const button=event.target.closest('[data-score-team]');if(!button||button.disabled)return;const score=board.scores[button.dataset.scoreTeam];score[button.dataset.metric]=Math.max(0,score[button.dataset.metric]+Number(button.dataset.delta));save();scoreView();});
  $('#intel-body').addEventListener('input',event=>{if(!event.target.matches('[data-guess]'))return;board.guesses[board.active][Number(event.target.dataset.guess)]=event.target.value;save();});
  $('#intel-body').addEventListener('click',event=>{const button=event.target.closest('[data-edit]');if(button)editRound(Number(button.dataset.edit));});
  $('#add-round').addEventListener('click',openNew);
  $('#close-record').addEventListener('click',()=>{$('#record-dialog').close();tableView();});
  $('#record-dialog').addEventListener('close',tableView);
  $('#record-form').addEventListener('input',saveDraft);
  $('#record-team').addEventListener('change',()=>{updateLabels();saveDraft();});
  $('#record-form').addEventListener('submit',event=>{
    event.preventDefault();const draft=formValue();
    try{
      const record=D.validateRecord(draft),old=editing;
      const records=D.upsert(board.rounds[draft.team],record,old?.oldTeam===draft.team?old.oldRound:null);
      if(old?.oldRound&&old.oldTeam!==draft.team)board.rounds[old.oldTeam]=board.rounds[old.oldTeam].filter(r=>r.round!==old.oldRound);
      board.rounds[draft.team]=records;board.active=draft.team;board.draft=null;save();$('#record-dialog').close();render();
      $('#board-message').textContent=`${teamName(draft.team)}第 ${record.round} 轮已保存${record.correct?'':'，等待补充正确密码'}。`;
    }catch(error){$('#record-error').textContent=error.message;}
  });
  $('#discard-draft').addEventListener('click',()=>confirm('放弃这份草稿？','只删除未确认的编辑内容，原有回合记录保持不变。',()=>{board.draft=null;save();$('#record-dialog').close();tableView();}));
  $('#delete-record').addEventListener('click',()=>{
    if(!editing?.oldRound)return;
    const {oldTeam,oldRound}=editing;
    confirm('删除这轮记录？',`将删除${teamName(oldTeam)}第 ${oldRound} 轮的线索和双方猜测。手动分数保持不变。`,()=>{board.rounds[oldTeam]=board.rounds[oldTeam].filter(r=>r.round!==oldRound);board.draft=null;save();$('#record-dialog').close();render();});
  });
  $('#reset-board').addEventListener('click',()=>confirm('清空整张记录板？','双方历史线索、推测、草稿和手动分数都会清空。密码机保持不变。',()=>{board=D.blankBoard();save();render();$('#board-message').textContent='记录板已清空。';}));
  $('#cancel-confirm').addEventListener('click',()=>{$('#confirm-dialog').close();confirmAction=null;});
  $('#accept-confirm').addEventListener('click',()=>{const callback=confirmAction;confirmAction=null;$('#confirm-dialog').close();callback?.();});
  $('#board-help').addEventListener('click',()=>$('#help-dialog').showModal());$('#close-help').addEventListener('click',()=>$('#help-dialog').close());
  render();save();
})();
