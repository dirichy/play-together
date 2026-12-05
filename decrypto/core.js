(function (root) {
  'use strict';
  // Rejection sampling keeps all 24 codes equally likely without modulo bias.
  function randomIndex(count) {
    const limit = Math.floor(0x100000000 / count) * count;
    const value = new Uint32Array(1);
    do { root.crypto.getRandomValues(value); } while (value[0] >= limit);
    return value[0] % count;
  }
  const CODES = [];
  for (let a=1;a<=4;a++) for(let b=1;b<=4;b++) for(let c=1;c<=4;c++) if(a!==b&&a!==c&&b!==c) CODES.push([a,b,c]);
  function parseCode(value, optional = false) {
    const raw = String(value || '').trim();
    if (!raw && optional) return null;
    const digits = raw.replace(/[\s,，、\-–—]/g, '');
    if (!/^[1-4]{3}$/.test(digits) || new Set(digits).size !== 3) throw new Error('密码需要三个不重复的数字（1～4），例如 3-1-4。');
    return [...digits].map(Number);
  }
  function formatCode(code) { return code ? code.join('-') : '未记录'; }
  function makeMachine(words, points = 3, pick = randomIndex) {
    if (!Number.isInteger(points) || points < 0 || points > 99) throw new Error('换词点数请填写 0～99 的整数。');
    const chosen = [];
    for (let i=0;i<4;i++) {
      const fresh = words.filter(w => !chosen.some(c => c.text===w.text));
      const diverse = fresh.filter(w => !chosen.some(c => c.group===w.group));
      const pool = diverse.length ? diverse : fresh;
      if (!pool.length) throw new Error('词库不足四个不同的词。');
      chosen.push(pool[pick(pool.length)]);
    }
    return { phase:'prepare', words:chosen.map(w=>w.text), seen:chosen.map(w=>w.text), points, initialPoints:points, lastCode:null };
  }
  function replaceWord(machine, index, words, pick = randomIndex) {
    if(machine.phase!=='prepare') throw new Error('密码本已锁定，不能换词。');
    if(!Number.isSafeInteger(machine.points)||machine.points<=Number.MIN_SAFE_INTEGER) throw new Error('换词点数无效。');
    if(!Number.isInteger(index)||index<0||index>3) throw new Error('关键词编号无效。');
    const candidates = words.filter(w=>!machine.words.includes(w.text));
    const fresh = candidates.filter(w=>!machine.seen.includes(w.text));
    const otherGroups = machine.words.filter((_,i)=>i!==index).map(text=>words.find(w=>w.text===text)?.group);
    const pool = fresh.length ? fresh : candidates;
    const diverse = pool.filter(w=>!otherGroups.includes(w.group));
    const available = diverse.length ? diverse : pool;
    if(!available.length) throw new Error('没有可替换的词。');
    const word = available[pick(available.length)].text;
    return { ...machine, words:machine.words.map((w,i)=>i===index?word:w), seen:[...new Set([...machine.seen,word])], points:machine.points-1 };
  }
  function blankBoard() {
    return { version:2, active:'own', colors:{own:'#34765b',enemy:'#4e73a7'}, guesses:{ own:['','','',''], enemy:['','','',''] }, rounds:{ own:[], enemy:[] }, scores:{ own:{ intercept:0, failure:0 }, enemy:{ intercept:0, failure:0 } }, drafts:{own:null,enemy:null}, edits:{own:null,enemy:null} };
  }
  function validateRecord(input) {
    const round = Number(input.round);
    if (!Number.isInteger(round)||round<1||round>999) throw new Error('轮次请填写 1～999 的整数。');
    const clues = input.clues.map(c=>String(c).trim());
    if(clues.length!==3 || clues.some(c=>c.length>80)) throw new Error('每个线索最多 80 字。');
    const correct = parseCode(input.correct,true);
    const sender = parseCode(input.sender,true);
    const interceptor = parseCode(input.interceptor,true);
    if(correct && clues.some(c=>!c)) throw new Error('填写正确密码时，需要同时填写三个线索。');
    if(!clues.some(Boolean) && !correct && !sender && !interceptor) throw new Error('请至少记录一条线索或一个猜测密码。');
    return { round, clues, correct, sender, interceptor };
  }
  function columns(record) {
    const cells = ['','','',''];
    if(record.correct) record.correct.forEach((digit,i)=>{cells[digit-1]=record.clues[i];});
    return cells;
  }
  // Derive display information from the original record; never store a second table.
  function intelRows(records) {
    const hits=[0,0,0,0];
    return [...records].sort((a,b)=>a.round-b.round).map(record=>{
      const cells=columns(record).map(clue=>({clue,extra:[],interceptHits:0}));
      if(record.correct){
        for(const guess of [record.sender,record.interceptor]){
          if(!guess)continue;
          guess.forEach((digit,i)=>{
            if(digit!==record.correct[i]){
              const extra=cells[digit-1].extra,clue=record.clues[i];
              if(!extra.includes(clue))extra.push(clue);
            }
          });
        }
        record.correct.forEach((digit,i)=>{
          if(record.interceptor?.[i]===digit)cells[digit-1].interceptHits=++hits[digit-1];
        });
      }
      return {record,cells};
    });
  }
  function upsert(records, record, oldRound = null) {
    if(records.some(r=>r.round===record.round && r.round!==oldRound)) throw new Error(`第 ${record.round} 轮已有记录，请编辑该轮或更换轮次。`);
    return [...records.filter(r=>r.round!==oldRound),record].sort((a,b)=>a.round-b.round);
  }
  function result(correct, guess) {
    return !guess ? '未记录' : !correct ? '待核对' : correct.join('')===guess.join('') ? '正确' : '错误';
  }
  const api={CODES,randomIndex,parseCode,formatCode,makeMachine,replaceWord,blankBoard,validateRecord,columns,intelRows,upsert,result};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.Decrypto=api;
})(globalThis);
