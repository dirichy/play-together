/* Actions reference the numbered Markdown chapters; narration is generated at build time. */
(function(root){
  'use strict';
  const names=['小王','小李','小周','小陈','小林'];
  const click=(c,s)=>c.click(s),fillNames=async(c,count)=>{for(let i=0;i<count;i++)await c.input(`[data-player="${i}"]`,names[i]);};
  const step=(id,run)=>({id,run});
  const arc=(cx,cy,rx,ry,start,end,count=20)=>Array.from({length:count},(_,i)=>{const a=start+(end-start)*i/(count-1);return [cx+Math.cos(a)*rx,cy+Math.sin(a)*ry];});
  const lines=[arc(.48,.52,.23,.28,Math.PI*1.45,Math.PI*.5),arc(.48,.52,.23,.28,-Math.PI*.45,Math.PI*.5),[[.42,.56],[.45,.59],[.48,.57]],[[.49,.27],[.51,.18],[.55,.13]],[[.52,.22],[.63,.13],[.67,.18],[.52,.22]],[[.33,.48],[.32,.54]],[[.61,.48],[.63,.55]],[[.44,.64],[.48,.65]],[[.51,.2],[.5,.13]],[[.57,.19],[.62,.17]]];
  async function finishStroke(c,points){await c.draw(points);c.check('[data-action="next-artist"]',node=>!node.disabled,'画完应能交接');await c.click('[data-action="next-artist"]');}
  function checkArtistColors(c){
    const colors=['#356bb3','#b65d20','#32694d','#b34b7d','#8053a8'];
    c.check('.player-legend',node=>{
      const badges=[...node.querySelectorAll('.player-badge')];
      return badges.length===names.length&&badges.every((badge,i)=>badge.textContent===names[i]&&badge.style.getPropertyValue('--player-color')===colors[i]);
    },'画布旁应保留每位玩家的名字和颜色');
  }
  async function record(c,team,clues,correct,sender=''){
    await c.click(`#tab-${team}`);for(let i=0;i<3;i++)await c.input(`#clue-${i}`,clues[i]);await c.input('#record-correct',correct);
    if(sender){if(!c.node('#optional-guesses').open)await c.click('#optional-guesses summary');await c.input('#record-sender',sender);}
    await c.submit('#record-form');
  }
  const scenarios={
    fakeartist:{title:'冒牌艺术家',url:'../fakeartist/',captionGame:'fakeartist',devices:{phone:{label:'传阅的同一部手机',url:'../fakeartist/',game:'fakeartist'}},steps:[
      step('0',async c=>{c.check('#setup-form',()=>true,'准备页可用');}),
      step('1',async c=>{await fillNames(c,5);await click(c,'[data-color-player="0"]');await click(c,'[data-color="blue"]');await c.submit('#setup-form');c.check('#deal-progress',n=>n.textContent.includes('1 / 5'),'轮到小王');}),
      step('2',async c=>{await c.hold('[data-hold-secret]','#secret-content','苹果');await c.hold('[data-hold-secret]','#secret-content','苹果');await click(c,'[data-action="previous-reader"]');await c.hold('[data-hold-secret]','#secret-content','苹果');c.check('#reader-name',n=>n.textContent.includes('小周'),'补看后轮到小周');}),
      step('3',async c=>{await c.hold('[data-hold-secret]','#secret-content','你是冒牌艺术家');await c.hold('[data-hold-secret]','#secret-content','苹果');await c.hold('[data-hold-secret]','#secret-content','苹果');c.check('#drawing',()=>true,'最后一人松手进入画布');}),
      step('4',async c=>{await c.draw(lines[0]);await click(c,'[data-action="undo"]');c.check('[data-action="next-artist"]',n=>n.disabled,'撤回后需要重画');await finishStroke(c,lines[0]);}),
      step('5',async c=>{for(let i=1;i<10;i++)await finishStroke(c,lines[i]);c.check('#suspect',()=>true,'十笔后进入讨论');checkArtistColors(c);}),
      step('6',async c=>{await c.input('#suspect','2');await click(c,'[data-action="reveal-identity"]');await click(c,'#cancel-confirm');c.check('#suspect',()=>true,'取消仍可投票');await click(c,'[data-action="reveal-identity"]');await click(c,'#accept-confirm');c.check('main',n=>n.textContent.includes('抓到了')&&!n.textContent.includes('苹果'),'只揭晓身份');checkArtistColors(c);}),
      step('7',async c=>{await click(c,'[data-action="reveal-word"]');await click(c,'#accept-confirm');c.check('main h2',n=>n.textContent.includes('苹果'),'显示正确答案');checkArtistColors(c);c.view('main h2');})
    ]},
    topten:{title:'脑洞量表 · 手机传阅',url:'../topten/',captionGame:'topten',devices:{phone:{label:'大家轮流使用的手机',url:'../topten/',game:'topten'}},steps:[
      step('A0',async c=>{c.check('#setup-form',()=>true,'准备页可用');}),
      step('A1',async c=>{await fillNames(c,4);await click(c,'[data-color-player="0"]');await click(c,'[data-color="blue"]');await c.submit('#setup-form');c.check('.question-id',n=>n.textContent==='A002','使用约会地点题');}),
      step('A2',async c=>{await c.hold('[data-hold-secret]','.secret-number','2');c.check('.progress-text',n=>n.textContent.includes('2 / 4'),'松手交给小李');}),
      step('A3',async c=>{await c.hold('[data-hold-secret]','.secret-number','8');await click(c,'[data-action="previous-reader"]');await c.hold('[data-hold-secret]','.secret-number','8');await c.hold('[data-hold-secret]','.secret-number','4');await c.hold('[data-hold-secret]','.secret-number','6');c.check('.discussion-panel',n=>!n.ownerDocument.querySelector('.secret-number'),'进入回答页，数字隐藏');}),
      step('A4',async c=>{c.check('.question-id',n=>n.textContent==='A002','回答时保留题目');c.check('[data-action="previous-reader"]',()=>true,'还能补看数字');await c.wait(1800);}),
      step('A5',async c=>{await click(c,'[data-action="reveal-round"]');c.check('#reveal-dialog',n=>n.open,'公开前确认');await click(c,'#cancel-reveal');c.check('.discussion-panel',n=>!n.ownerDocument.querySelector('.result-list'),'取消后数字仍隐藏');}),
      step('A6',async c=>{await click(c,'[data-action="reveal-round"]');await click(c,'#confirm-reveal');c.check('.result-list',n=>[...n.children].map(row=>row.innerText.replace(/\s+/g,'')).join(',')==='小王2,小李8,小周4,小陈6','显示每位玩家的数字');c.check('[data-action="next-round"]',()=>true,'可以进入下一局');})
    ]},
    decrypto:{title:'谍报风云',url:'../decrypto/',captionGame:'decrypto',devices:{machine:{label:'甲队密码机 · 只给甲队看',url:'../decrypto/machine.html',game:'decrypto'},board:{label:'甲队情报记录板',url:'../decrypto/board.html',game:'board'},enemyMachine:{label:'乙队密码机 · 只给乙队看',url:'../decrypto/machine.html',game:'decrypto',team:'enemy'},enemyBoard:{label:'乙队情报记录板',url:'../decrypto/board.html',game:'board'}},steps:[
      step('0',async c=>{c.check('#new-dialog',n=>n.open,'首次建立密码本');}),
      step('1',async c=>{for(const actor of ['machine','enemyMachine']){c.actor(actor);await c.submit('#new-form');await click(c,'#start-game');c.check('#prepare-controls',n=>n.hidden,'开始后锁词');}c.actor('machine');}),
      step('2',async c=>{await c.hold('[data-code="draw"]','.secret-code','3-1-4');await c.hold('[data-code="review"]','.secret-code','3-1-4');}),
      step('3',async c=>{c.actor('board');await record(c,'own',['宝藏','存款','中秋'],'');c.check('#intel-body',n=>n.textContent.includes('待公布'),'密码未公布可以暂存');}),
      step('4',async c=>{c.actor('machine');await click(c,'[data-code="check"]');c.check('#words',n=>n.hidden&&n.children.length===0,'核对时不显示关键词');await c.wait(1300);await click(c,'[data-code="finish-check"]');c.actor('board');await c.input('#record-correct','314');await click(c,'#optional-guesses summary');await c.input('#record-sender','324');await c.submit('#record-form');c.check('#record-count',n=>n.textContent.includes('1 轮'),'补录更新同一轮');}),
      step('5',async c=>{c.actor('board');await click(c,'[aria-label="己方通信失败加一"]');c.actor('enemyBoard');c.check('[aria-label="敌方通信失败次数"]',n=>n.textContent==='0','设备没有自动同步');await click(c,'[aria-label="敌方通信失败加一"]');}),
      step('6',async c=>{c.actor('enemyMachine');await c.hold('[data-code="draw"]','.secret-code','2-4-1');await click(c,'[data-code="check"]');await c.wait(1000);await click(c,'[data-code="finish-check"]');c.actor('board');await record(c,'enemy',['胡须','烘焙','站台'],'241','241');c.actor('enemyBoard');await record(c,'own',['胡须','烘焙','站台'],'241','241');await record(c,'enemy',['宝藏','存款','中秋'],'314','324');c.actor('board');c.check('#intel-body',n=>n.textContent.includes('胡须')&&n.textContent.includes('站台'),'敌方线索已归档');})
    ]},
    codenames:{title:'行动代号',url:'../codenames/',captionGame:'codenames',devices:{table:{label:'桌面手机 · 队友翻牌',url:'../codenames/',game:'codenames'},key:{label:'队长手机 · 身份图仅队长可见',url:'../codenames/',game:'codenames'}},steps:[
      step('0',async c=>{await c.input('#seed-date','2026-12-05');await c.input('#seed-offset','0');await c.submit('#daily-form');c.check('[data-card="19"] .word',n=>n.textContent==='烧烤','同局样例正确');}),
      step('1',async c=>{await click(c,'#start-game');const link=c.value('#game-link');await c.open('key',link);c.check('[data-view-button="table"]',n=>n.getAttribute('aria-pressed')==='true','打开链接默认桌面');}),
      step('2',async c=>{await click(c,'[data-view-button="key"]');await click(c,'#cancel-restart');c.check('body',n=>n.dataset.view==='table','取消不显示身份');await click(c,'[data-view-button="key"]');await click(c,'#confirm-restart');c.check('[data-card="19"]',n=>n.dataset.identity==='red','队长能看身份');}),
      step('3',async c=>{c.check('[data-card="19"]',n=>n.dataset.revealed==='false','讨论时尚未翻牌');c.check('#red-left',n=>n.textContent==='9','红队尚未找到特工');await c.wait(1600);}),
      step('4',async c=>{c.actor('table');await click(c,'[data-card="7"]');await click(c,'#undo');await click(c,'[data-card="19"]');c.check('#red-left',n=>n.textContent==='8','找到第一个红队特工');c.actor('key');c.check('[data-card="19"]',n=>n.dataset.revealed==='false','队长需手动记录');await click(c,'[data-card="19"]');c.check('#red-left',n=>n.textContent==='8','队长已记录第一张牌');c.check('[data-card="19"]',n=>n.dataset.covered==='true','默认盖住已翻的词');await click(c,'#show-revealed');c.check('[data-card="19"] .word',n=>n.textContent==='烧烤','可查看已翻的词');await click(c,'#show-revealed');c.check('[data-card="19"]',n=>n.dataset.covered==='true','关闭后恢复色块');}),
      step('5',async c=>{c.actor('table');await click(c,'[data-card="21"]');c.check('#red-left',n=>n.textContent==='7','找到第二个特工');c.actor('key');c.check('#red-left',n=>n.textContent==='8','队长图保留本机进度');await click(c,'[data-card="21"]');c.check('#red-left',n=>n.textContent==='7','队长已记录第二张牌');await c.wait(1000);c.actor('table');c.view('#board');})
    ]}
  };
  root.PartyDemoScenarios=scenarios;
})(globalThis);
