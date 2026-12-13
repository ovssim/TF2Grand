'use strict';
const CASEBATTLE_DRAFT_KEY = 'tf2grand_casebattle_draft_v1';
const CASEBATTLE_ESCROW_KEY = 'tf2grand_casebattle_escrow_v1';
const CASEBATTLE_LAST_KEY = 'tf2grand_casebattle_last_v1';
const cbDraft = safeJSON(CASEBATTLE_DRAFT_KEY, {});
const CaseBattle = {
  queue: Array.isArray(cbDraft.queue) ? cbDraft.queue.filter(id => typeof id === 'string').slice(0, 600) : [],
  mode: ['regular','team2','team3'].includes(cbDraft.mode) ? cbDraft.mode : 'regular',
  bots: [1,2,3,4,5].includes(Number(cbDraft.bots)) ? Number(cbDraft.bots) : 1,
  shared: cbDraft.shared === true,
  cursed: cbDraft.cursed === true,
  fast: cbDraft.fast === true,
  running: false,
  participants: [],
  lineup: [],
  roundsPlayed: 0,
  entryCostCents: 0,
  poolCents: 0,
  payoutCents: 0,
  settled: false,
  lastConfig: safeJSON(CASEBATTLE_LAST_KEY, null)
};
function cbSaveDraft(){
  localStorage.setItem(CASEBATTLE_DRAFT_KEY,JSON.stringify({queue:CaseBattle.queue,mode:CaseBattle.mode,bots:CaseBattle.bots,shared:CaseBattle.shared,cursed:CaseBattle.cursed,fast:CaseBattle.fast}));
}
const cbSession=()=>window.TF2GRAND_ACCOUNT?.getSession();
const cbBalance=()=>cbSession()?(window.TF2GRAND_ECONOMY?.snapshot()?.wallet?.coinBalanceCents??0):cents(coins);
let cbPending=null,cbReceipt=null;
function cbMoney(c){return `⛃ ${money(fromCents(c))}`;}
function cbCaseById(id){return cases.find(entry => entry.id === id);}
function cbCostCents(){return CaseBattle.queue.reduce((sum,id)=>sum+cents(cbCaseById(id)?.price || 0),0);}
function cbBotCount(){return CaseBattle.mode==='regular' ? CaseBattle.bots : CaseBattle.mode==='team2' ? 3 : 5;}
function cbGroupSize(){return CaseBattle.mode==='team2' ? 2 : CaseBattle.mode==='team3' ? 3 : 1;}
function cbValidLineup(){return CaseBattle.queue.map(cbCaseById).filter(Boolean);}
function cbAtRisk(){return CaseBattle.running || isSpinning || isFlipping || Upgrader.upgrading || (typeof Champion!=='undefined'&&Champion.battleRunning) || (typeof Blackjack!=='undefined'&&Blackjack.running);}

function cbRecoverEscrow(){
  const receipt=safeJSON(CASEBATTLE_ESCROW_KEY,null);
  if(!receipt||typeof receipt!=='object'){localStorage.removeItem(CASEBATTLE_ESCROW_KEY);return;}
  const current=cents(coins);
  if(receipt.status==='pending' && Number.isSafeInteger(receipt.chargedCents) && Number.isSafeInteger(receipt.originalCents)){
   
    if(current===receipt.chargedCents){coins=fromCents(receipt.originalCents);updateCoins();}
  }else if(receipt.status==='settling' && Number.isSafeInteger(receipt.finalCents)){

    if(current===receipt.chargedCents){coins=fromCents(receipt.finalCents);updateCoins();}
  }
  localStorage.removeItem(CASEBATTLE_ESCROW_KEY);
}

function cbAddCases(id, quantity){
  if(CaseBattle.running)return;
  const item=cbCaseById(id);
  if(!item)return;
  const n=Number(quantity);
  if(!Number.isSafeInteger(n)||n<1||n>100)return siteAlert('Enter a whole number from 1 to 100 cases per add. You can add the same case more than once.');

  if(CaseBattle.queue.length+n>600)return siteAlert('A single browser-local case battle supports up to 600 rounds. Reduce your selection to continue.');
  for(let i=0;i<n;i++)CaseBattle.queue.push(id);
  cbSaveDraft();cbRenderQueue();
}
function cbRenderCatalog(){
  const box=$('cb-case-catalog');if(!box)return;
  const query=($('cb-case-search')?.value||'').trim().toLowerCase();
  const filtered=[...cases].filter(item=>item.name.toLowerCase().includes(query)).sort((a,b)=>a.price-b.price);
  const frag=document.createDocumentFragment();
  if(!filtered.length)frag.appendChild(createElement('div','empty-small',cases.length?'No cases found.':'Case catalog is loading...'));
  filtered.forEach(gameCase=>{
    const btn=createElement('button','cb-case-choice');btn.type='button';btn.disabled=CaseBattle.running;
    const image=itemImage(gameCase);image.className='cb-case-thumb';
    const info=createElement('span','cb-case-copy');info.append(createElement('strong','',gameCase.name),createElement('small','',`${money(gameCase.price)} ⛃ · ${gameCase.items.length} possible rewards`));
    const plus=createElement('span','cb-case-add','+ ADD');
    btn.append(image,info,plus);
    btn.onclick=()=>{
      const n=Number($('cb-add-qty')?.value || 1);
      cbAddCases(gameCase.id,n);
    };
    frag.appendChild(btn);
  });box.replaceChildren(frag);
}
function cbRenderQueue(){
  const box=$('cb-queue');if(!box)return;
  const frag=document.createDocumentFragment();
  if(!CaseBattle.queue.length)frag.appendChild(createElement('div','empty-small','No rounds selected. Add any case above.'));
  CaseBattle.queue.forEach((id,i)=>{
    const gameCase=cbCaseById(id);
    if(!gameCase)return;
    const row=createElement('div','cb-queue-row');
    row.append(createElement('span','cb-queue-number',String(i+1).padStart(2,'0')),itemImage(gameCase));
    const details=createElement('div','cb-queue-details');
    details.append(createElement('strong','',gameCase.name),createElement('small','',cbMoney(cents(gameCase.price))));
    row.appendChild(details);
    const actions=createElement('div','cb-queue-actions');
    const buttons=[
      ['↑','Move earlier',()=>cbMove(i,-1),i===0],
      ['↓','Move later',()=>cbMove(i,1),i===CaseBattle.queue.length-1],
      ['+','Duplicate this round',()=>cbAddAt(i,id),false],
      ['×','Remove this round',()=>cbRemove(i),false]
    ];
    buttons.forEach(([label,title,fn,disabled])=>{
      const b=createElement('button','cb-queue-button',label);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.disabled=Boolean(disabled)||CaseBattle.running;b.onclick=fn;actions.appendChild(b);
    });row.appendChild(actions);frag.appendChild(row);
  });
  box.replaceChildren(frag);
  $('cb-cost').textContent=cbMoney(cbCostCents());
  $('cb-round-count').textContent=`${CaseBattle.queue.length} ROUND${CaseBattle.queue.length===1?'':'S'}`;
  const team=cbGroupSize(),botCount=cbBotCount();
  $('cb-participants').textContent=cbSession()?`${botCount+1} SLOTS · PLAYERS OR BOTS`:`YOU + ${botCount} BOT${botCount===1?'':'S'}`;
  $('cb-team-preview').textContent=team===1?'REGULAR · FREE-FOR-ALL':`${team} vs ${team} · TEAMS`;
  $('cb-start').disabled=CaseBattle.running||!CaseBattle.queue.length||cbCostCents()>cbBalance()||!!cbSession()&&['waiting','playing'].includes(cbLobby?.phase);
  $('cb-start').textContent=cbCostCents()>cbBalance()?'NOT ENOUGH COINS':(cbSession()?'⚔ CREATE LOBBY':'⚔ START CASE BATTLE');
  cbSaveDraft();
}
function cbRemove(index){if(CaseBattle.running)return;CaseBattle.queue.splice(index,1);cbRenderQueue();}
function cbAddAt(index,id){if(CaseBattle.running)return;if(CaseBattle.queue.length>=600)return siteAlert('The case battle queue supports up to 600 rounds.');CaseBattle.queue.splice(index+1,0,id);cbRenderQueue();}
function cbMove(index,offset){if(CaseBattle.running)return;const n=index+offset;if(n<0||n>=CaseBattle.queue.length)return;[CaseBattle.queue[index],CaseBattle.queue[n]]=[CaseBattle.queue[n],CaseBattle.queue[index]];cbRenderQueue();}
function cbUpdateOptions(){
  if(CaseBattle.running)return;
  CaseBattle.mode=$('cb-mode').value;
  CaseBattle.bots=Math.max(1,Math.min(5,Number($('cb-bots').value)||1));
  CaseBattle.shared=$('cb-shared').checked;
  CaseBattle.cursed=$('cb-cursed').checked;
  CaseBattle.fast=$('cb-fast').checked;
  $('cb-bots-field').hidden=CaseBattle.mode!=='regular';
  cbSaveDraft();cbRenderQueue();
}
function cbPickParticipants(){
  const group=cbGroupSize();const total=1+cbBotCount();
  const names=AQUATIC_BOTS.slice();for(let i=names.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[names[i],names[j]]=[names[j],names[i]];}
  const result=[{id:'you',name:'YOU',emoji:'🏆',team:'red',player:true,items:[],totalCents:0}];
  for(let i=1;i<total;i++){
    const chosen=names[(i-1)%names.length];
    result.push({id:`bot-${i}`,name:chosen.name,emoji:chosen.emoji,team:group===1?'neutral':i<group?'red':'blue',player:false,items:[],totalCents:0});
  }
  return result;
}
function cbRenderParticipants(){
  const box=$('cb-players');const frag=document.createDocumentFragment();
  CaseBattle.participants.forEach(entry=>{
    const card=createElement('article',`cb-player-card ${entry.player?'is-you':''} team-${entry.team}`);
    card.id=`cb-card-${entry.id}`;
    const head=createElement('div','cb-player-head');
    head.append(createElement('span','cb-player-emoji',entry.emoji));
    const title=createElement('div','cb-player-title');title.append(createElement('strong','',entry.name),createElement('small','',entry.team==='red'?'RED TEAM':entry.team==='blue'?'BLUE TEAM':entry.player?'CHALLENGER':'BOT CHALLENGER'));
    head.appendChild(title);head.appendChild(createElement('strong','cb-player-total',cbMoney(0)));
    const reel=createElement('div','cb-reel-window');reel.appendChild(createElement('div','cb-reel-strip'));reel.appendChild(createElement('div','cb-reel-center'));
    const latest=createElement('div','cb-latest','WAITING TO UNBOX...');
    card.append(head,reel,latest);frag.appendChild(card);
  });box.replaceChildren(frag);
}
function cbRenderTeamTotals(){
  const box=$('cb-team-totals');if(!box)return;
  if(cbGroupSize()===1){box.hidden=true;box.replaceChildren();return;}
  box.hidden=false;
  const red=CaseBattle.participants.filter(p=>p.team==='red').reduce((n,p)=>n+p.totalCents,0);
  const blue=CaseBattle.participants.filter(p=>p.team==='blue').reduce((n,p)=>n+p.totalCents,0);
  const r=createElement('div','cb-team-chip cb-team-red',`RED TEAM · ${cbMoney(red)}`),b=createElement('div','cb-team-chip cb-team-blue',`BLUE TEAM · ${cbMoney(blue)}`);
  box.replaceChildren(r,b);
}
function cbUpdatePlayerTotals(){
  CaseBattle.participants.forEach(p=>{
    const box=$(`cb-card-${p.id}`)?.querySelector('.cb-player-total');if(box)box.textContent=cbMoney(p.totalCents);
  });cbRenderTeamTotals();
}
function cbCreateReel(participant,gameCase,winner,duration){
  const card=$(`cb-card-${participant.id}`);const strip=card?.querySelector('.cb-reel-strip');const windowEl=card?.querySelector('.cb-reel-window');
  if(!strip||!windowEl)return Promise.resolve();
  card.classList.remove('cb-landed');
  const frag=document.createDocumentFragment(),winningIndex=12;
  for(let i=0;i<20;i++){
    const item=i===winningIndex?winner:getRandomItem(gameCase.items)||winner;
    const tile=createElement('div',`cb-reel-item ${qualityClass(item.rarity)}`);tile.title=item.name;
    tile.appendChild(itemImage(item));frag.appendChild(tile);
  }
  strip.replaceChildren(frag);strip.style.transition='none';strip.style.transform='translate3d(0px,0,0)';

  const tile=strip.children[winningIndex];
  const center=tile.offsetLeft+tile.offsetWidth/2;
  const jitter=(Math.random()-.5)*Math.min(18,tile.offsetWidth*.32);
  const offset=windowEl.clientWidth/2-center+jitter;
  const ease=['cubic-bezier(.09,.64,.16,1)','cubic-bezier(.17,.71,.13,1)','cubic-bezier(.12,.77,.22,1)'][Math.floor(Math.random()*3)];
  return new Promise(resolve=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      strip.style.transition=`transform ${duration}ms ${ease}`;
      strip.style.transform=`translate3d(${offset}px,0,0)`;
    }));
    window.setTimeout(()=>{tile.classList.add('cb-reel-winner');card.classList.add('cb-landed');resolve();},duration+80);
  });
}
function cbCreateHistory(round,gameCase,results){
  const history=$('cb-history');const row=createElement('div','cb-history-row');
  const heading=createElement('strong','',`#${round} ${gameCase.name}`);row.appendChild(heading);
  const rewards=createElement('div','cb-history-rewards');
  results.forEach((item,i)=>{
    const chip=createElement('span',`cb-history-chip ${qualityClass(item.rarity)}`);chip.append(itemImage(item),createElement('span','',`${CaseBattle.participants[i].name} · ${cbMoney(cents(item.price))}`));
    chip.title=item.name;rewards.appendChild(chip);
  });row.appendChild(rewards);history.prepend(row);

  while(history.children.length>35)history.lastElementChild.remove();
}
async function cbAnimateRound(gameCase,index){
  $('cb-round-label').textContent=`ROUND ${index+1} / ${CaseBattle.lineup.length}`;
  $('cb-current-case').textContent=gameCase.name.toUpperCase();
  const participants=CaseBattle.participants;
  const results=cbReceipt?cbReceipt.rounds[index]:participants.map(()=>getRandomItem(gameCase.items));

  if(results.some(item=>!item))throw new Error(`Invalid drop pool: ${gameCase.name}`);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base=reduced?110:CaseBattle.fast?520:1800;
  const promises=participants.map((p,j)=>{
    const duration=base+(reduced?j*5:Math.floor(Math.random()*(CaseBattle.fast?250:850)));
    const latest=$(`cb-card-${p.id}`)?.querySelector('.cb-latest');
    if(latest){latest.className='cb-latest';latest.textContent='UNBOXING...';}
    return cbCreateReel(p,gameCase,results[j],duration);
  });
  await Promise.all(promises);
  results.forEach((item,i)=>{
    const p=participants[i];p.items.push(item);p.totalCents+=cents(item.price);CaseBattle.poolCents+=cents(item.price);
    const latest=$(`cb-card-${p.id}`).querySelector('.cb-latest');
    latest.className=`cb-latest ${qualityClass(item.rarity)}`;
    latest.textContent=`${item.name} · ${cbMoney(cents(item.price))}`;
  });
  CaseBattle.roundsPlayed=index+1;cbUpdatePlayerTotals();cbCreateHistory(index+1,gameCase,results);
  const progress=(index+1)/CaseBattle.lineup.length;
  $('cb-progress-fill').style.width=`${progress*100}%`;
  $('cb-progress-label').textContent=`${index+1} / ${CaseBattle.lineup.length} ROUNDS`;
  if(index+1<CaseBattle.lineup.length)await new Promise(resolve=>setTimeout(resolve,reduced?20:CaseBattle.fast?180:580));
}

function cbCalculateResult(){
  const players=CaseBattle.participants,teamSize=cbGroupSize(),cursed=CaseBattle.cursed,shared=CaseBattle.shared;
  const pool=CaseBattle.poolCents;
  let userWon=false,winLabel='',isTie=false;
  if(teamSize===1){
    const sorted=[...players].sort((a,b)=>cursed?a.totalCents-b.totalCents:b.totalCents-a.totalCents);
    const best=sorted[0].totalCents;
    const tied=sorted.filter(p=>p.totalCents===best);
    const winner=tied[Math.floor(Math.random()*tied.length)];
    isTie=tied.length>1;userWon=winner.player;
    winLabel=`${winner.name} ${cursed?'had the lowest':'had the highest'} total (${cbMoney(best)})`;
  }else{
    const red=players.filter(p=>p.team==='red').reduce((n,p)=>n+p.totalCents,0);
    const blue=players.filter(p=>p.team==='blue').reduce((n,p)=>n+p.totalCents,0);
    isTie=red===blue;
    userWon=isTie?Math.random()<.5:(cursed?red<blue:red>blue);
    winLabel=`${userWon?'RED TEAM':'BLUE TEAM'} ${cursed?'had the lower':'had the higher'} total (${cbMoney(userWon?red:blue)})`;
  }
  const payout=shared?(teamSize===1?Math.floor(pool/players.length):(userWon?Math.floor(pool/teamSize):0)):(userWon?pool:0);
  const description=teamSize===1&&shared?
    `SHARED: ${players.length} participants each receive ${cbMoney(payout)} from ${cbMoney(pool)} in unboxed value. ${winLabel}${isTie?' (tie-break draw)':''}.`:
    teamSize>1&&shared?
      `${winLabel}${isTie?' (tie-break draw)':''}. SHARED: the winning team divides the ${cbMoney(pool)} pool between ${teamSize} teammates.`:
      `${winLabel}${isTie?' (tie-break draw)':''}. ${userWon?'You receive the full unboxed value.':'Your entry fee is lost.'}`;
  return {userWon,payoutCents:payout,description,tie:isTie};
}
function cbSettle(result){
  if(CaseBattle.settled)return;
  CaseBattle.settled=true;

  if(!cbReceipt){
  const bots=CaseBattle.participants.filter(p=>!p.player);
  const pot=fromCents(CaseBattle.poolCents);
  const group=cbGroupSize();
  if(CaseBattle.shared&&group===1){for(const p of bots)window.TF2BotLedger?.payout(p.name,pot/CaseBattle.participants.length);}
  else if(group===1&&!result.userWon){const sorted=[...CaseBattle.participants].sort((a,b)=>CaseBattle.cursed?a.totalCents-b.totalCents:b.totalCents-a.totalCents);const winner=sorted[0];if(!winner.player)window.TF2BotLedger?.payout(winner.name,pot);}
  else if(group>1&&!result.userWon){for(const p of bots.filter(p=>p.team==='blue'))window.TF2BotLedger?.payout(p.name,pot/group);}
  else if(group>1&&result.userWon&&CaseBattle.shared){for(const p of bots.filter(p=>p.team==='red'))window.TF2BotLedger?.payout(p.name,pot/group);}
  CaseBattle.payoutCents=result.payoutCents;
  const original=cents(coins),final=original+result.payoutCents;
  const savedReceipt=safeJSON(CASEBATTLE_ESCROW_KEY,{});

  localStorage.setItem(CASEBATTLE_ESCROW_KEY,JSON.stringify({status:'settling',chargedCents:original,finalCents:final,entryCents:CaseBattle.entryCostCents,session:savedReceipt.session||''}));
  coins=fromCents(final);updateCoins();
  localStorage.removeItem(CASEBATTLE_ESCROW_KEY);
  awardSpendXP(fromCents(CaseBattle.entryCostCents),'casebattle');
  if(result.payoutCents>0)recordWin('Case Battle',{prizeCoins:fromCents(result.payoutCents)});
  }else{CaseBattle.payoutCents=result.payoutCents;window.TF2GRAND_ECONOMY?.refresh();}
  CaseBattle.running=false;cbReceipt=null;

  CaseBattle.queue=[];cbSaveDraft();
  const win=result.userWon;
  const resultBox=$('cb-result');resultBox.hidden=false;resultBox.classList.toggle('cb-result-win',win);resultBox.classList.toggle('cb-result-lose',!win);
  $('cb-result-heading').textContent=CaseBattle.shared && cbGroupSize()===1?'SHARED POOL DISTRIBUTED':win?'⚔ VICTORY — YOU WIN!':'☠ DEFEAT — BATTLE LOST';
  $('cb-result-description').textContent=result.description;
  const breakdown=$('cb-result-breakdown');breakdown.replaceChildren();
  const stats=[['ROUNDS',String(CaseBattle.roundsPlayed)],['TOTAL UNBOXED',cbMoney(CaseBattle.poolCents)],['YOUR ENTRY',`− ${cbMoney(CaseBattle.entryCostCents)}`],['PAYOUT',`+ ${cbMoney(result.payoutCents)}`],['NET CHANGE',`${result.payoutCents-CaseBattle.entryCostCents<0?'−':'+'} ${cbMoney(Math.abs(result.payoutCents-CaseBattle.entryCostCents))}`]];
  stats.forEach(([label,value])=>{const row=createElement('div','cb-result-stat');row.append(createElement('span','',label),createElement('strong','',value));breakdown.appendChild(row);});
  $('cb-running-note').hidden=true;
  cbRenderQueue();
  $('cb-result').scrollIntoView({behavior:'smooth',block:'nearest'});
}
async function cbStart(){
  if(cbAtRisk())return siteAlert('Finish the current game before starting a Case Battle.');
  const session=cbSession();
  const lineup=cbValidLineup();
  if(!lineup.length||lineup.length!==CaseBattle.queue.length)return siteAlert('Choose one or more valid cases before starting.');
  const cost=cbCostCents();
  if(!Number.isSafeInteger(cost)||cost<=0)return siteAlert('Choose a lineup that has a positive total entry price.');
  if(cost>cbBalance())return siteAlert(`Insufficient virtual coins. Battle costs ${cbMoney(cost)}; wallet contains ${money(cbBalance()/100)}.`);
  if(session&&lineup.length>100)return siteAlert("Account Case Battles support up to 100 rounds per request.");
  if(session)return cbLobbyRequest('create',{queue:[...CaseBattle.queue],mode:CaseBattle.mode,bots:CaseBattle.bots,shared:CaseBattle.shared,cursed:CaseBattle.cursed});
  if(lineup.length>50){
    const confirmed=await siteConfirm(`This battle contains ${lineup.length} rounds. All participants will spin once per round. Continue for ${cbMoney(cost)}?`,'LONG CASE BATTLE');
    if(!confirmed||cbAtRisk())return;
  }
  CaseBattle.lastConfig={queue:[...CaseBattle.queue],mode:CaseBattle.mode,bots:CaseBattle.bots,shared:CaseBattle.shared,cursed:CaseBattle.cursed,fast:CaseBattle.fast};
  localStorage.setItem(CASEBATTLE_LAST_KEY,JSON.stringify(CaseBattle.lastConfig));
  CaseBattle.running=true;CaseBattle.settled=false;
  CaseBattle.lineup=lineup;CaseBattle.participants=cbPickParticipants();CaseBattle.roundsPlayed=0;
  CaseBattle.poolCents=0;CaseBattle.payoutCents=0;CaseBattle.entryCostCents=cost;
  if(session){
    if(!cbPending||cbPending.token!==session.token)cbPending={token:session.token,body:{action:'start',requestId:makeItemId(),queue:[...CaseBattle.queue],mode:CaseBattle.mode,bots:CaseBattle.bots,shared:CaseBattle.shared,cursed:CaseBattle.cursed}};
    $('cb-start').disabled=true;
    try{const r=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/casebattle',{method:'POST',token:session.token,body:cbPending.body});if(cbSession()?.token!==session.token)throw Error('Account changed; check wallet history.');cbPending=null;cbReceipt=r.battle;
    if(!cbReceipt||!Array.isArray(cbReceipt.rounds))throw Error('Battle receipt missing');
    // A network retry may return the original configuration. Display the actual paid battle.
    Object.assign(CaseBattle,{queue:cbReceipt.queue,mode:cbReceipt.mode,bots:cbReceipt.bots,shared:cbReceipt.shared,cursed:cbReceipt.cursed,lineup:cbReceipt.queue.map(cbCaseById),entryCostCents:cbReceipt.cost});CaseBattle.participants=cbPickParticipants();window.TF2GRAND_ECONOMY?.refresh();
    }catch(e){if(e.status&&e.status<500)cbPending=null;CaseBattle.running=false;cbReceipt=null;cbRenderQueue();return siteAlert(e.message+' — if a wager was processed, its settlement is in your wallet history. Retry to recover the receipt.');}
  }else{
  for(const p of CaseBattle.participants)if(!p.player)window.TF2BotLedger?.wager(p.name,fromCents(cost));
  const original=cents(coins),charged=original-cost;
  localStorage.setItem(CASEBATTLE_ESCROW_KEY,JSON.stringify({status:'pending',originalCents:original,chargedCents:charged,session:`${Date.now()}-${Math.random()}`}));
  coins=fromCents(charged);updateCoins();
  }
  $('cb-setup').hidden=true;$('cb-arena').hidden=false;$('cb-result').hidden=true;$('cb-running-note').hidden=false;
  $('cb-format-tag').textContent=cbGroupSize()===1?`${CaseBattle.participants.length} PLAYERS · REGULAR`:`${cbGroupSize()} vs ${cbGroupSize()} · TEAMS`;
  $('cb-modifier-tags').textContent=[CaseBattle.shared?'SHARED':'',CaseBattle.cursed?'CURSED':''].filter(Boolean).join(' + ')||'STANDARD';
  $('cb-progress-fill').style.width='0%';$('cb-progress-label').textContent=`0 / ${CaseBattle.lineup.length} ROUNDS`;
  $('cb-history').replaceChildren();cbRenderParticipants();cbRenderTeamTotals();
  try{
    for(let i=0;i<CaseBattle.lineup.length;i++)await cbAnimateRound(CaseBattle.lineup[i],i);
    cbSettle(cbReceipt||cbCalculateResult());
  }catch(error){
    console.error('Case Battle stopped unexpectedly:',error);
    if(!session){const receipt=safeJSON(CASEBATTLE_ESCROW_KEY,null);
    if(receipt?.status==='pending'&&cents(coins)===receipt.chargedCents){coins=fromCents(receipt.originalCents);updateCoins();}
    localStorage.removeItem(CASEBATTLE_ESCROW_KEY);}
    cbReceipt=null;CaseBattle.running=false;CaseBattle.settled=true;
    $('cb-result').hidden=false;$('cb-result-heading').textContent='BATTLE CANCELLED';
    $('cb-result-description').textContent=session?'Animation interrupted. The account battle was settled on the server; check your wallet history.':'A case could not be opened. Your entry was refunded. No XP was awarded.';
    $('cb-result-breakdown').replaceChildren();$('cb-running-note').hidden=true;
    cbRenderQueue();
  }
}
function cbAgain(){
  if(CaseBattle.running)return;
  $('cb-arena').hidden=true;$('cb-setup').hidden=false;
  $('cb-result').hidden=true;$('cb-running-note').hidden=false;
  cbRenderQueue();cbRenderCatalog();
}
function cbReplay(){
  if(cbAtRisk())return;
  const last=CaseBattle.lastConfig;
  if(!last||!Array.isArray(last.queue)||!last.queue.length)return siteAlert('Play a Case Battle once to enable replay.');
  CaseBattle.queue=last.queue.filter(id=>Boolean(cbCaseById(id))).slice(0,600);
  if(CaseBattle.queue.length!==last.queue.length)return siteAlert('One or more cases from your last battle are no longer in the case library.');
  CaseBattle.mode=last.mode;CaseBattle.bots=last.bots;CaseBattle.shared=last.shared;CaseBattle.cursed=last.cursed;CaseBattle.fast=last.fast;
  $('cb-mode').value=CaseBattle.mode;$('cb-bots').value=String(CaseBattle.bots);
  $('cb-shared').checked=CaseBattle.shared;$('cb-cursed').checked=CaseBattle.cursed;$('cb-fast').checked=CaseBattle.fast;
  cbAgain();cbUpdateOptions();
  if(cbCostCents()>cbBalance())return siteAlert('You need more virtual coins to repeat this battle. Your lineup has been restored for later.');
  cbStart();
}
function setupCaseBattle(){
  if(!$('casebattle-section'))return;
  cbRecoverEscrow();
  $('cb-mode').value=CaseBattle.mode;$('cb-bots').value=String(CaseBattle.bots);
  $('cb-shared').checked=CaseBattle.shared;$('cb-cursed').checked=CaseBattle.cursed;$('cb-fast').checked=CaseBattle.fast;
  ['cb-mode','cb-bots','cb-shared','cb-cursed','cb-fast'].forEach(id=>$(id).addEventListener('change',cbUpdateOptions));
  $('cb-case-search').addEventListener('input',cbRenderCatalog);
  $('cb-add-qty').addEventListener('change',()=>{const n=Number($('cb-add-qty').value);if(!Number.isInteger(n)||n<1)$('cb-add-qty').value='1';});
  $('cb-clear').onclick=()=>{if(!CaseBattle.running){CaseBattle.queue=[];cbRenderQueue();}};
  $('cb-start').onclick=cbStart;$('cb-again').onclick=cbAgain;
  const replay=createElement('button','cta-btn compact cb-replay-btn','↻ TRY BATTLE AGAIN');
  replay.type='button';replay.id='cb-replay';replay.onclick=cbReplay;
  $('cb-again').insertAdjacentElement('afterend',replay);

  const previewReplay=createElement('button','theme-btn cb-replay-setup','↻ REPEAT LAST BATTLE');
  previewReplay.type='button';previewReplay.onclick=cbReplay;
  $('cb-start').insertAdjacentElement('afterend',previewReplay);
  const updateReplayButtons=()=>{previewReplay.disabled=!CaseBattle.lastConfig?.queue?.length;replay.disabled=!CaseBattle.lastConfig?.queue?.length;};
  updateReplayButtons();
  $('cb-bots-field').hidden=CaseBattle.mode!=='regular';
  cbRenderCatalog();cbRenderQueue();
  window.addEventListener('tf2grand:casesloaded',()=>{
    CaseBattle.queue=CaseBattle.queue.filter(id=>Boolean(cbCaseById(id)));
    cbRenderCatalog();cbRenderQueue();
  });
}
document.addEventListener('DOMContentLoaded',setupCaseBattle);

window.TF2GRAND_ACCOUNT_CASEBATTLE=true;window.addEventListener('tf2grand:walletchange',()=>{if(!CaseBattle.running)cbRenderQueue();});
window.addEventListener("tf2grand:accountchange",()=>{if(!CaseBattle.running){cbPending=null;cbRenderQueue();}});

// Shared account lobby: same original arena and reels, actual server participants.
let cbLobby=null,cbDirectory=[],cbLobbyBusy=false,cbLobbyToken=null,cbLobbyPending=null,cbLobbySeen=null;
function cbLobbyButton(text,action){const b=createElement('button','theme-btn',text);b.type='button';b.disabled=cbLobbyBusy;b.onclick=action;return b;}
function cbLobbyRender(){const label=document.querySelector('label[for=cb-bots]');if(label)label.textContent=cbSession()?'OPPONENT SLOTS':'BOT OPPONENTS';for(const opt of $('cb-bots')?.options||[])opt.textContent=opt.value+(cbSession()?' OPEN SLOT':' BOT')+(opt.value==='1'?'':'S');if(!CaseBattle.running&&$('cb-start'))$('cb-start').disabled=['waiting','playing'].includes(cbLobby?.phase)||!CaseBattle.queue.length||cbCostCents()>cbBalance();const root=$('cb-shared-lobbies');if(!root)return;root.hidden=!cbSession();if(root.hidden)return;const list=$('cb-lobby-list');list.replaceChildren();const g=cbLobby;
 if(g?.phase==='waiting'){const row=createElement('div','panel');row.append(createElement('h3','','YOUR LOBBY · '+cbMoney(g.cost)+' PER SLOT'),createElement('p','',`${g.queue.length} rounds · ${g.slots.filter(Boolean).length}/${g.slots.length} filled · ${g.mode} · ${g.shared?'Shared ':''}${g.cursed?'Cursed':''}`));g.slots.forEach((x,j)=>{const slot=createElement('div','cb-queue-row');slot.append(createElement('span','',`Slot ${j+1} · ${x?`${x.emoji||''} ${x.name}${x.bot?' (bot)':''}${x.you?' (you)':''}`:'OPEN'}`));if(!x&&g.creator)slot.append(cbLobbyButton('ADD BOT',()=>cbLobbyRequest('bot',{id:g.id,slot:j})));row.append(slot);});row.append(cbLobbyButton(g.creator?'CANCEL & REFUND':'LEAVE & REFUND',()=>cbLobbyRequest('leave',{id:g.id})));list.append(row);}
 if(['playing','done'].includes(g?.phase)&&g.id!==cbLobbySeen&&g.rounds)list.append(cbLobbyButton('WATCH BATTLE',()=>cbLobbyPlay(g)));
 for(const x of cbDirectory.filter(x=>x.id!==g?.id)){const row=createElement('div','panel');row.append(createElement('h3','',`${x.slots[0]?.name||'Player'} · ${cbMoney(x.cost)} ENTRY`),createElement('p','',`${x.queue.length} rounds · ${x.mode} ${x.shared?'· SHARED':''} ${x.cursed?'· CURSED':''}`),createElement('p','',x.queue.map(k=>cbCaseById(k)?.name||k).join(', ')));x.slots.forEach((v,j)=>{const slot=createElement('div','cb-queue-row');slot.append(createElement('span','',`Slot ${j+1} · ${v?v.name+(v.bot?' (bot)':''):'OPEN'}`));if(!v&&!['waiting','playing'].includes(g?.phase))slot.append(cbLobbyButton('JOIN',()=>cbLobbyRequest('join',{id:x.id,slot:j})));row.append(slot);});list.append(row);}
 if(!list.children.length)list.append(createElement('p','empty-small','No open lobbies. Create one above or refresh.'));
}
async function cbLobbyRequest(action,extra={}){const s=cbSession();if(!s||cbLobbyBusy)return;cbLobbyBusy=true;const token=s.token;try{let body={action,...extra,...(action==='status'&&cbLobbySeen?{seenId:cbLobbySeen}:{})};if(action!=='status'){if(cbLobbyPending&&cbLobbyPending.token===token&&cbLobbyPending.body.action===action&&JSON.stringify(cbLobbyPending.extra)===JSON.stringify(extra))body=cbLobbyPending.body;else{body.requestId=makeItemId();cbLobbyPending={token,body,extra};}}const r=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/case-lobbies',{method:'POST',token,body});if(cbSession()?.token!==token)return;const old=cbLobby;cbLobby=r.battle;cbDirectory=r.lobbies||[];if(action!=='status')cbLobbyPending=null;if(!(CaseBattle.running&&cbLobby?.phase==='done')&&(action!=='status'||old?.phase!==cbLobby?.phase||old?.id!==cbLobby?.id))window.TF2GRAND_ECONOMY?.refresh();if(['playing','done'].includes(cbLobby?.phase)&&cbLobby.id!==cbLobbySeen&&!CaseBattle.running&&$('casebattle-section')?.getClientRects().length&&cbLobby.queue.every(cbCaseById))cbLobbyPlay(cbLobby);}catch(e){if(cbSession()?.token===token){if(action!=='status'){if(e.status&&e.status<500)cbLobbyPending=null;siteAlert(e.message);}else $('cb-lobby-status').textContent=e.message;}}finally{if(cbSession()?.token===token){cbLobbyBusy=false;cbLobbyRender();}}}
async function cbLobbyPlay(g){const token=cbSession()?.token;if(!token||CaseBattle.running||!g.rounds||g.id===cbLobbySeen)return;const lineup=g.queue.map(cbCaseById);if(lineup.some(x=>!x))return siteAlert('Case catalog not loaded. Refresh and retry.');cbLobbySeen=g.id;cbReceipt=g;Object.assign(CaseBattle,{queue:g.queue.slice(),mode:g.mode,bots:g.bots,shared:g.shared,cursed:g.cursed,lineup,entryCostCents:g.cost,running:true,settled:false,roundsPlayed:0,poolCents:0,payoutCents:0,lastConfig:{queue:g.queue,mode:g.mode,bots:g.bots,shared:g.shared,cursed:g.cursed,fast:CaseBattle.fast}});const group=cbGroupSize();CaseBattle.participants=g.slots.map((x,j)=>({id:'slot-'+j,name:x.name,emoji:x.emoji,team:group===1?'neutral':j<group?'red':'blue',player:x.you,items:[],totalCents:0}));$('cb-setup').hidden=true;$('cb-arena').hidden=false;$('cb-result').hidden=true;$('cb-running-note').hidden=false;$('cb-format-tag').textContent=group===1?`${g.slots.length} PLAYERS · REGULAR`:`${group} vs ${group} · TEAMS`;$('cb-modifier-tags').textContent=[g.shared?'SHARED':'',g.cursed?'CURSED':''].filter(Boolean).join(' + ')||'STANDARD';$('cb-progress-fill').style.width='0%';$('cb-progress-label').textContent=`0 / ${lineup.length} ROUNDS`;$('cb-history').replaceChildren();cbRenderParticipants();cbRenderTeamTotals();try{for(let j=0;j<lineup.length;j++){if(cbSession()?.token!==token)throw Error('Account changed');await cbAnimateRound(lineup[j],j);}if(cbSession()?.token!==token)throw Error('Account changed');let final=g;while(final.phase!=='done'){await new Promise(r=>setTimeout(r,350));if(cbSession()?.token!==token)throw Error('Account changed');const response=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/case-lobbies',{method:'POST',token,body:{action:'status',seenId:g.id}});final=response.battle;if(!final||final.id!==g.id)throw Error('Battle no longer available');}cbSettle(final);}catch(e){cbReceipt=null;CaseBattle.running=false;CaseBattle.settled=true;cbLobbySeen=null;$('cb-running-note').hidden=true;$('cb-arena').hidden=true;$('cb-setup').hidden=false;siteAlert('Battle interrupted; reopen to resume. '+e.message);}finally{cbLobbyRender();}}
function cbLobbyInit(){const section=$('casebattle-section');if(!section)return;const root=createElement('section','panel');root.id='cb-shared-lobbies';root.hidden=true;root.append(createElement('h3','','ONLINE CASE BATTLE LOBBIES'),createElement('p','','Entry is paid when joining. The battle starts automatically when every slot is filled. The creator may fill open slots with bots.'),cbLobbyButton('REFRESH LOBBIES',()=>cbLobbyRequest('status')));const status=createElement('p','');status.id='cb-lobby-status';const list=createElement('div','');list.id='cb-lobby-list';root.append(status,list);section.append(root);cbLobbyRender();}
function cbLobbySync(){const t=cbSession()?.token||null;if(t!==cbLobbyToken){cbLobbyToken=t;cbLobby=null;cbDirectory=[];cbLobbyPending=null;cbLobbySeen=null;cbLobbyBusy=false;cbLobbyRender();if(t)cbLobbyRequest('status');}}
document.addEventListener('DOMContentLoaded',()=>{cbLobbyInit();cbLobbySync();});window.addEventListener('tf2grand:accountchange',cbLobbySync);setInterval(()=>{cbLobbySync();if(cbSession()&&($('casebattle-section')?.getClientRects().length||['waiting','playing'].includes(cbLobby?.phase)))cbLobbyRequest('status');},1800);
