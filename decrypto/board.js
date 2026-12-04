(() => {
  'use strict';
  const $=s=>document.querySelector(s), D=window.Decrypto, KEY='decrypto-board-v1';
  const e=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const teamName=team=>team==='own'?'己方':'敌方', other=team=>team==='own'?'enemy':'own';
  let board=D.blankBoard(), confirmAction=null, messageTimer=null;
  function announce(message){
    window.clearTimeout?.(messageTimer);
    $('#board-message').textContent=message;
    messageTimer=window.setTimeout?.(()=>{$('#board-message').textContent='';},2800);
  }
  try {
    const saved=JSON.parse(localStorage.getItem(KEY));
    if(saved && [1,2].includes(saved.version)) {
      const restored=D.blankBoard();
      restored.active=saved.active==='enemy'?'enemy':'own';
      for(const team of ['own','enemy']) {
        if(/^#[0-9a-f]{6}$/i.test(saved.colors?.[team]))restored.colors[team]=saved.colors[team];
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
      function importDraft(draft) {
        if(!draft || !Array.isArray(draft.clues) || draft.clues.length!==3)return null;
        return {round:String(draft.round||1),clues:draft.clues.map(c=>String(c).slice(0,80)),correct:String(draft.correct||''),sender:String(draft.sender||''),interceptor:String(draft.interceptor||''),oldRound:Number.isInteger(draft.oldRound)?draft.oldRound:null};
      }
      if(saved.version===2)for(const team of ['own','enemy']){
        restored.drafts[team]=importDraft(saved.drafts?.[team]);
        restored.edits[team]=importDraft(saved.edits?.[team]);
      }
      else if(saved.draft && ['own','enemy'].includes(saved.draft.team)) {
        // Legacy drafts could be moving a record between teams; preserve their source
        // record and import as a new draft rather than deleting it during migration.
        const draft=importDraft(saved.draft),team=saved.draft.team;
        if(draft){
          if(draft.oldRound && saved.draft.oldTeam===team)restored.edits[team]=draft;
          else {draft.oldRound=null;restored.drafts[team]=draft;}
        }
      }
      board=restored;
    }
  } catch { $('#board-message').textContent='本机存档无法读取，已打开空白记录板。'; }
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(board));$('#save-state').textContent='已自动保存在本机';$('#storage-warning').hidden=true;return true;}
    catch{$('#storage-warning').hidden=false;$('#save-state').textContent='保存失败，请勿关闭页面';return false;}
  }
  function updateColors(){
    const color=board.colors[board.active],rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    const light=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
    document.querySelector('body').setAttribute('style',`--team-color:${color};--team-tint:${color}0d;--team-line:${color}35;--team-contrast:${light>.179?'#183c35':'#ffffff'}`);
    for(const team of ['own','enemy']){
      $(`[data-score-card="${team}"]`)?.setAttribute('style',`--team-color:${board.colors[team]}`);
      const picker=$(`[data-team-color="${team}"]`);if(picker)picker.value=board.colors[team];
      $(`#tab-${team}`).setAttribute('style',`--tab-color:${board.colors[team]}`);
    }
  }
  function scoreView(){
    $('#scores').innerHTML=['own','enemy'].map(team=>{
      const s=board.scores[team], notices=[];
      if(s.intercept>=2)notices.push('✓ 两次截获：达到胜利条件');
      if(s.failure>=2)notices.push('! 两次通信失败：达到失败条件');
      return `<section class="score-team" data-score-card="${team}"><h2><label class="team-color-label"><input type="color" data-team-color="${team}" value="${board.colors[team]}" aria-label="选择${teamName(team)}队伍颜色" title="选择队伍颜色"><span>${teamName(team)}队伍</span></label></h2>${[['intercept','截获成功'],['failure','通信失败']].map(([metric,label])=>`<div class="score-line"><span>${label}</span><div class="score-buttons"><button data-score-team="${team}" data-metric="${metric}" data-delta="-1" aria-label="${teamName(team)}${label}减一" ${s[metric]===0?'disabled':''}>−</button><output aria-label="${teamName(team)}${label}次数">${s[metric]}</output><button data-score-team="${team}" data-metric="${metric}" data-delta="1" aria-label="${teamName(team)}${label}加一">+</button></div></div>`).join('')}${notices.map(n=>`<p class="score-notice">${n}</p>`).join('')}</section>`;
    }).join('');
    updateColors();
  }
  function guessDetails(record,guess,label){
    const status=D.result(record.correct,guess),cls=status==='正确'?'guess-ok':status==='错误'?'guess-wrong':'guess-pending';
    return `<p>${label}：<span class="mono">${D.formatCode(guess)}</span>${guess?` <span class="${cls}">${status==='正确'?'✓ ':status==='错误'?'✕ ':''}${status}</span>`:''}</p>`;
  }
  function tableView(){
    updateColors();
    const team=board.active;
    for(const t of ['own','enemy']) { const tab=$(`#tab-${t}`);tab.setAttribute('aria-selected',String(t===team));tab.tabIndex=t===team?0:-1; }
    $('#intel-panel').setAttribute('aria-labelledby',`tab-${team}`);
    $('#table-caption').textContent=`${teamName(team)}情报：按正确密码归类的历史线索`;
    $('#intel-body').innerHTML=`<tr class="hypothesis"><th scope="row">推测</th>${board.guesses[team].map((guess,i)=>`<td><input data-guess="${i}" maxlength="80" value="${e(guess)}" aria-label="${teamName(team)} ${i+1} 号推测关键词" placeholder="待推测" autocomplete="off"></td>`).join('')}</tr>`+
      (board.rounds[team].length?D.intelRows(board.rounds[team]).map(({record,cells})=>{
        const summary=record.correct?`正确 ${D.formatCode(record.correct)} · 传密${D.result(record.correct,record.sender)} / 截获${D.result(record.correct,record.interceptor)}`:'待公布密码 · 线索未归列';
        return `<tr><th scope="row"><button class="round-button" data-edit="${record.round}" aria-label="编辑${teamName(team)}第 ${record.round} 轮">${record.round}<small>编辑</small></button></th>${record.correct?cells.map(cell=>`<td${cell.interceptHits?` class="intercept-hit" style="--intercept-strength:${Math.min(28,8+(cell.interceptHits-1)*6)/100}"`:''}>${cell.clue?`<span class="confirmed-clue">${e(cell.clue)}</span>`:''}${cell.extra.map(clue=>`<span class="extra-clue">${e(clue)}</span>`).join('')}</td>`).join(''):'<td colspan="4" class="unconfirmed">待公布 · '+record.clues.map(c=>e(c||'未填')).join(' / ')+'</td>'}</tr><tr class="detail-row"><td colspan="5"><details><summary>${e(summary)} · 详情</summary><div class="round-details"><p>原始顺序：${record.clues.map((clue,i)=>`${i+1}. ${e(clue||'未填')}`).join(' / ')}</p><p>正确密码：<strong class="mono">${record.correct?D.formatCode(record.correct):'待公布'}</strong></p>${guessDetails(record,record.sender,`传密方（${teamName(team)}）猜测`)}${guessDetails(record,record.interceptor,`截获方（${teamName(other(team))}）猜测`)}<button class="text-button" data-edit="${record.round}">编辑这轮</button></div></details></td></tr>`;
      }).join(''):'<tr><td colspan="5" class="empty-cell">还没有情报。<br>在草稿区写下线索，同步后就会归档在这里。</td></tr>');
    $('#record-count').textContent=`${board.rounds[team].length} 轮情报`;
    $('#notebook-title').textContent=`${teamName(team)}情报`;
  }
  function render(){scoreView();tableView();fillForm();}
  function newDraft(team=board.active){
    const next=board.rounds[team].length?Math.max(...board.rounds[team].map(r=>r.round))+1:1;
    return {round:String(Math.min(next,999)),clues:['','',''],correct:'',sender:'',interceptor:'',oldRound:null};
  }
  function currentDraft(){
    const team=board.active;
    if(!board.drafts[team])board.drafts[team]=newDraft(team);
    return board.edits[team]||board.drafts[team];
  }
  function formValue(){return {round:$('#record-round').value,clues:[0,1,2].map(i=>$(`#clue-${i}`).value),correct:$('#record-correct').value,sender:$('#record-sender').value,interceptor:$('#record-interceptor').value,oldRound:currentDraft().oldRound};}
  function saveDraft(){
    const team=board.active;
    if(board.edits[team])board.edits[team]=formValue();else board.drafts[team]=formValue();
    $('#draft-status').textContent=save()?'草稿已保存':'保存失败，请勿关闭';
    $('#record-error').textContent='';
  }
  function fillForm(){
    const draft=currentDraft(),team=board.active,isEdit=!!board.edits[team];
    $('#record-title').textContent=`${teamName(team)}${isEdit?' · 编辑历史':'草稿'}`;
    $('#record-round').value=draft.round;
    [0,1,2].forEach(i=>{$(`#clue-${i}`).value=draft.clues[i]||'';});
    for(const field of ['correct','sender','interceptor'])$(`#record-${field}`).value=draft[field]||'';
    $('#record-error').textContent='';$('#edit-controls').hidden=!isEdit;
    $('#new-draft').hidden=isEdit;
    $('#save-record').textContent=`同步到${teamName(team)}表`;
    $('#scratchpad').setAttribute('data-mode',isEdit?'edit':draft.oldRound?'pending':'new');
    $('#scratch-hint').textContent=isEdit?`正在修改第 ${draft.oldRound} 轮。新回合草稿已为你保留。`:draft.oldRound?'线索已暂存；公布密码后补上，再点同步。':'按原始顺序记下线索，公布密码后同步。';
    $('#sender-label').textContent=`传密方（${teamName(team)}）`;
    $('#interceptor-label').textContent=`截获方（${teamName(other(team))}）`;
    $('#optional-guesses').open=!!(draft.sender||draft.interceptor);
    $('#draft-status').textContent='草稿自动保存';
  }
  function confirm(title,text,callback){confirmAction=callback;$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;$('#confirm-dialog').showModal();}
  function hasInput(draft){return !!draft && (draft.clues.some(c=>c.trim())||draft.correct||draft.sender||draft.interceptor);}
  function editRound(round){
    const team=board.active,record=board.rounds[team].find(r=>r.round===round);
    const open=()=>{
      board.edits[team]={round:String(round),oldRound:round,clues:[...record.clues],correct:record.correct?.join('')||'',sender:record.sender?.join('')||'',interceptor:record.interceptor?.join('')||''};
      fillForm();save();$('#scratchpad').scrollIntoView?.({block:'nearest',behavior:'smooth'});
    };
    const edit=board.edits[team];
    if(edit?.oldRound===round){fillForm();$('#scratchpad').scrollIntoView?.({block:'nearest',behavior:'smooth'});return;}
    if(edit && editChanged(edit,team))confirm('替换历史编辑草稿？','这一轮尚未同步的修改会被替换；已归档记录和新回合草稿保持不变。',open);else open();
  }
  function editChanged(edit,team){
    const record=board.rounds[team].find(r=>r.round===edit.oldRound);
    if(!record)return true;
    return String(edit.round)!==String(record.round)||edit.clues.some((c,i)=>c!==record.clues[i])||['correct','sender','interceptor'].some(field=>edit[field].replace(/[\s,，、\-–—]/g,'')!==(record[field]?.join('')||''));
  }
  document.querySelectorAll('[data-team]').forEach(button=>{
    button.addEventListener('click',()=>{if(board.active===button.dataset.team)return;saveDraft();board.active=button.dataset.team;tableView();fillForm();save();});
    button.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const target=event.key==='Home'?'own':event.key==='End'?'enemy':other(board.active);$(`#tab-${target}`).click();$(`#tab-${target}`).focus();}});
  });
  $('#scores').addEventListener('input',event=>{
    const picker=event.target;
    if(!picker.matches('[data-team-color]')||!/^#[0-9a-f]{6}$/i.test(picker.value))return;
    const team=picker.dataset.teamColor,chosen=picker.value;
    if(chosen.toLowerCase()===board.colors[other(team)].toLowerCase())board.colors[other(team)]=board.colors[team];
    board.colors[team]=chosen;updateColors();save();
  });
  $('#scores').addEventListener('click',event=>{const button=event.target.closest('[data-score-team]');if(!button||button.disabled)return;const score=board.scores[button.dataset.scoreTeam];score[button.dataset.metric]=Math.max(0,score[button.dataset.metric]+Number(button.dataset.delta));save();scoreView();});
  $('#intel-body').addEventListener('input',event=>{if(!event.target.matches('[data-guess]'))return;board.guesses[board.active][Number(event.target.dataset.guess)]=event.target.value;save();});
  $('#intel-body').addEventListener('click',event=>{const button=event.target.closest('[data-edit]');if(button)editRound(Number(button.dataset.edit));});
  $('#record-form').addEventListener('input',saveDraft);
  $('#record-form').addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.isComposing)return;
    const sequence=['clue-0','clue-1','clue-2','record-correct'],index=sequence.indexOf(event.target.id);
    if(index>=0 && index<sequence.length-1){event.preventDefault();$(`#${sequence[index+1]}`).focus();}
  });
  $('#record-form').addEventListener('submit',event=>{
    event.preventDefault();const team=board.active,draft=formValue();
    try{
      const record=D.validateRecord(draft);
      board.rounds[team]=D.upsert(board.rounds[team],record,draft.oldRound);
      if(board.edits[team]){
        board.edits[team]=null;
        if(board.drafts[team]?.oldRound===draft.oldRound)board.drafts[team]=record.correct?newDraft(team):{...draft,oldRound:record.round};
      }
      else board.drafts[team]=record.correct?newDraft(team):{...draft,oldRound:record.round};
      tableView();fillForm();save();
      announce(`${teamName(team)}第 ${record.round} 轮已同步${record.correct?'':'，待补正确密码'}。`);
    }catch(error){$('#record-error').textContent=error.message;}
  });
  $('#new-draft').addEventListener('click',()=>{
    const clear=()=>{board.drafts[board.active]=newDraft();fillForm();save();};
    if(hasInput(currentDraft()))confirm('清空当前草稿？','只清空当前一方的草稿，不改变已归档情报或另一方的草稿。',clear);else clear();
  });
  $('#back-to-draft').addEventListener('click',()=>{
    // A confirmed record stays intact until the edited draft is synchronized.
    const team=board.active;
    const back=()=>{board.edits[team]=null;fillForm();save();};
    if(editChanged(board.edits[team],team))confirm('返回新回合草稿？','这次尚未同步的历史修改将被放弃，已归档的记录保持不变。',back);else back();
  });
  $('#delete-record').addEventListener('click',()=>{
    const team=board.active,round=board.edits[team]?.oldRound;
    if(!round)return;
    confirm('删除这轮记录？',`将删除${teamName(team)}第 ${round} 轮的线索和双方猜测。手动分数保持不变。`,()=>{
      board.rounds[team]=board.rounds[team].filter(r=>r.round!==round);board.edits[team]=null;
      if(board.drafts[team]?.oldRound===round)board.drafts[team]=newDraft(team);
      render();save();
    });
  });
  $('#reset-board').addEventListener('click',()=>{$('#help-dialog').close();confirm('清空整张记录板？','双方历史线索、推测、草稿和手动分数都会清空。密码机保持不变。',()=>{board=D.blankBoard();save();render();announce('记录板已清空。');});});
  $('#cancel-confirm').addEventListener('click',()=>{$('#confirm-dialog').close();confirmAction=null;});
  $('#accept-confirm').addEventListener('click',()=>{const callback=confirmAction;confirmAction=null;$('#confirm-dialog').close();callback?.();});
  $('#board-help').addEventListener('click',()=>$('#help-dialog').showModal());$('#close-help').addEventListener('click',()=>$('#help-dialog').close());
  render();save();
})();
