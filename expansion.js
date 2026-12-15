'use strict';
(() => {
const modes=['roulette','jackpot','mines','tower','mvm'];
const names=['Roulette','Jackpot','Mines','Tower','Mann vs. Machine'];
const rand=n=>Math.floor(Math.random()*n), pick=a=>a[rand(a.length)], fmt=n=>money(n), sum=a=>a.reduce((s,i)=>s+Number(i.price),0);
const pool=()=>[...cases.flatMap(c=>c.items),...extraItems];
const el=(id)=>document.getElementById(id);
const msg=(id,s)=>{el(id+'-status').textContent=s;};
function debit(n){if(!Number.isFinite(n)||n<.01||n>coins)return false; coins=fromCents(cents(coins)-cents(n));updateCoins();awardSpendXP(n,'expansion');return true;}
function credit(n,mode){coins=fromCents(cents(coins)+cents(n));refreshEconomy();if(n>0)recordWin(mode,{prizeCoins:n});}
const wager=id=>fromCents(cents(Number(el(id+'-bet').value)));
const bet=id=>`<label>Coin wager <input id="${id}-bet" type="number" min="0.01" step="0.01" value="1"></label>`;
const btn=(id,label)=>`<button class="ex-btn" id="${id}">${label}</button>`;
function card(item){return createItemCard(item);}
function renderCards(node,items){node.replaceChildren(...items.map(card));}
let guestRouletteSettling=false,rolling=false, history=[], bets=[], nextSpin=Date.now()+20000;
const outcomes=[...Array(49).fill('red'),...Array(49).fill('black'),...Array(2).fill('green')];
const symbol=s=>s==='green'?'✪':'✥';
const group=s=>s;
function tile(s){const x=createElement('div','ex-wheel '+s.replace(' ','-'),symbol(s));x.title=s;return x;}

const arcadeSession=()=>window.TF2GRAND_ACCOUNT?.getSession();
let arcadeToken=null,arcadeGames={},arcadeBusy={},arcadePending={},arcadeSyncAt={},arcadeReady=false,arcadeRouletteSeen=null,arcadeHistory=[],arcadeRollUntil=0;
let crashPoll=null,crashEpoch=0,crashPollAt=0,crashAccountId=null;
function arcadeId(){return 'arc-'+makeItemId();}
async function arcadeRequest(mode,action,extra={}){
 const sess=arcadeSession();if(!sess||arcadeBusy[mode])return;
 const isCrash=mode==='crash', polling=isCrash&&action==='status';
 if(polling&&crashPoll)return;
 const marker={};if(polling){crashPoll=marker;crashPollAt=Date.now();}else {arcadeBusy[mode]=true;if(isCrash)crashEpoch++;}
 const epoch=crashEpoch,token=sess.token,prev=arcadeGames[mode];
 const current=()=>arcadeSession()?.token===token&&(!isCrash||epoch===crashEpoch);
 if(isCrash&&!polling)arcadeDraw(mode);
 if(action==='start'||action==='bet'){if(!arcadePending[mode])arcadePending[mode]={...extra,requestId:arcadeId(),...(mode==='roulette'?{roundId:prev?.id}:{})};extra=arcadePending[mode];}
 try{const r=await window.TF2GRAND_ACCOUNT.api(mode==='roulette'?'/api/tf2grand/shared':'/api/tf2grand/arcade',{method:'POST',token,body:{mode,action,...extra}});if(!current())return;
 if(isCrash){const g=r.game;msg(mode,g?.active?(g.cashedOut?'CASHOUT SECURED · REVEAL CONTINUES':'MULTIPLIER RUNNING · CASH OUT BEFORE IT CRASHES'):g?(g.cashedOut?'ROUND COMPLETE · CASHOUT SECURED':'CRASHED AT '+Number(g.multiplier).toFixed(2)+'×'):'Place a wager to begin.');}
 if(action!=='status'||(isCrash&&arcadePending.crash?.requestId&&r.game?.id===arcadePending.crash.requestId))delete arcadePending[mode];arcadeGames[mode]=r.game?{...r.game,clock:r.serverNow,received:performance.now()}:null;arcadeSyncAt[mode]=Date.now();
 if(mode==='crash'&&action==='start'&&r.game){crashItems.clear();drawCrashItems();}if(action!=='status'||(prev?.active&&!r.game?.active)||(!prev?.cashedOut&&r.game?.cashedOut)||(mode==='roulette'&&(prev?.phase!==r.game?.phase||prev?.id!==r.game?.id)))window.TF2GRAND_ECONOMY?.refresh();
 }catch(e){if(current()){msg(mode,e.message+' · refresh or retry');if(e.status&&e.status<500&&action!=='status')delete arcadePending[mode];if(!isCrash||arcadeSyncAt.crash)arcadeSyncAt[mode]=Date.now();}}
 finally{if(polling){if(crashPoll===marker)crashPoll=null;}else if(current())arcadeBusy[mode]=false;if(current())arcadeDraw(mode);}
}
function arcadeClock(g){return g.clock+Math.max(0,performance.now()-g.received);}
function arcadeDraw(mode){if(!arcadeSession()||!arcadeReady)return;const g=arcadeGames[mode],busy=!!arcadeBusy[mode];
 if(mode==='roulette'){
  const left=g?.active?Math.max(0,(g.endsAt-arcadeClock(g))/1000):20;
  el('roulette-clock').textContent=g?.active?left.toFixed(1)+'s':g?.phase==='spin'?'ROLLING':'WAITING';el('roulette-progress').value=g?.active?left:0;el('roulette-options').querySelectorAll('button').forEach(b=>b.disabled=busy||!g?.active||left<=3);
  const stakes=el('roulette-stakes');const key=JSON.stringify(g?.bets||[]);if(stakes.dataset.key!==key){stakes.dataset.key=key;stakes.replaceChildren(createElement('strong','','Community bets · ⛃ '+fmt((g?.stake||0)/100)),...(g?.bets||[]).map(b=>createElement('div','',`${b.you?'You':b.name} · ${b.color.toUpperCase()} · ⛃ ${fmt(b.stake/100)}`)));}if(g?.phase==='paid'&&Date.now()>=arcadeRollUntil)msg('roulette',g.result.toUpperCase()+' · account payout ⛃ '+fmt(g.payout/100));else if(g?.active&&g.last&&Date.now()>=arcadeRollUntil)msg('roulette','Last roll: '+g.last.result.toUpperCase()+' · payout ⛃ '+fmt(g.last.payout/100));
  if(Date.now()>=arcadeRollUntil&&g?.history){const historyKey=g.history.map(x=>x.id).join(',');if(el('roulette-history').dataset.key!==historyKey){el('roulette-history').dataset.key=historyKey;el('roulette-history').replaceChildren(...g.history.map(x=>tile(x.result)));}}if(g?.phase==='spin'&&g.result&&arcadeRouletteSeen!==g.id){arcadeRouletteSeen=g.id;arcadeRollUntil=Date.now()+Math.max(0,Math.min(6000,(g.payAt||arcadeClock(g)+6000)-arcadeClock(g)));const reel=el('roulette-reel');reel.replaceChildren(...Array.from({length:110},(_,i)=>tile(i===90?g.result:pick(outcomes))));reel.style.transition='none';reel.style.transform='translateX(0)';requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!arcadeSession())return;reel.style.transition=`transform ${Math.max(100,arcadeRollUntil-Date.now())}ms cubic-bezier(.13,.68,.12,1)`;reel.style.transform=`translateX(${reel.parentElement.clientWidth/2-90*78-35}px)`;}));msg('roulette',g.phase==='spin'?'Rolling…':g.result.toUpperCase()+' · account payout ⛃ '+fmt(g.payout/100));}
 }else if(mode==='crash'){
  const round=g?{...g,stake:g.stake/100,multiplier:g.active?Math.min(15,Math.max(1,Math.floor(Math.exp(g.rate*Math.max(0,arcadeClock(g)-g.startedAt)/1000)*100)/100)):g.multiplier}:null;
  updateCrashReadout(round);crashGraph(round,round?.multiplier||1,g?.active?(g.cashedOut?'cashout-running':'running'):g?(g.cashedOut?'crashed-after-cashout':'crashed'):'idle');
  el('crash-start').disabled=busy||!arcadeSyncAt.crash||!!g?.active;el('crash-cash').disabled=busy||!g?.active||!!g?.cashedOut;el('crash-bet').disabled=busy||!!g?.active;el('crash-item-list')?.querySelectorAll('input').forEach(c=>c.disabled=busy||!!g?.active);
  el('crash-round-note').textContent=g?.cashedOut?'Server cashout secured at '+g.cashoutMultiplier.toFixed(2)+'× · paid ⛃ '+fmt(g.payout/100):g?.active?'Live server round · cashout is decided when your request reaches PocketBase.':g?'Crashed at '+g.multiplier.toFixed(2)+'× · wager lost.':'Account round · hidden crash point 1.05×–15×.';
 }else if(mode==='mvm'&&typeof arcadeMissionDraw==='function')arcadeMissionDraw(g,busy);
}
function arcadeSync(){if(!arcadeReady)return;const t=arcadeSession()?.token||null;if(t===arcadeToken)return;arcadeToken=t;crashPoll=null;crashPollAt=0;crashEpoch++;arcadeGames={};arcadeBusy={};arcadePending={};arcadeSyncAt={};arcadeRouletteSeen=null;arcadeHistory=[];arcadeRollUntil=0;delete el('roulette-history').dataset.key;
 if(t){const api=window.TF2GRAND_ACCOUNT.api;Promise.allSettled([api('/api/tf2grand/arcade',{method:'POST',token:t,body:{mode:'roulette',action:'status'}}),api('/api/tf2grand/jackpot',{method:'POST',token:t,body:{action:'status'}})]).then(()=>{if(arcadeSession()?.token===t)window.TF2GRAND_ECONOMY?.refresh();});for(const mode of ['roulette','crash','mvm']){msg(mode,'Loading account round…');arcadeRequest(mode,'status');}}
 else{el('roulette-history').replaceChildren(...history.map(tile));el('roulette-stakes').textContent='No bets placed';delete el('roulette-stakes').dataset.key;updateCrashReadout(crashRound);crashGraph(crashRound,crashRound?.multiplier||1,crashRound?.active?'running':'idle');arcadeMissionDraw?.(mission,false);}}
let arcadeMissionDraw=null;
const crashItems=new Set();
function drawCrashItems(){const box=el('crash-account-items');if(!box)return;box.hidden=!arcadeSession();el('crash-bet').min=box.hidden?'0.01':'0';if(box.hidden){crashItems.clear();return;}const items=(window.TF2GRAND_ECONOMY?.snapshot()?.inventory||[]).filter(i=>!i.favorite&&!i.reserved&&!isPureItem(i));const ids=new Set(items.map(i=>i.id));for(const id of crashItems)if(!ids.has(id))crashItems.delete(id);const list=el('crash-item-list');list.replaceChildren(...items.map(i=>{const l=createElement('label','crash-item-option');const c=document.createElement('input');c.type='checkbox';c.checked=crashItems.has(i.id);c.disabled=!!arcadeGames.crash?.active||!!arcadeBusy.crash;c.onchange=()=>{c.checked?crashItems.add(i.id):crashItems.delete(i.id);el('crash-item-total').textContent='Item stake: ⛃ '+fmt(items.filter(v=>crashItems.has(v.id)).reduce((a,v)=>a+Number(v.price),0));};l.append(c,itemImage(i),createElement('span','',i.name+' · ⛃ '+fmt(i.price)));return l;}));el('crash-item-total').textContent='Item stake: ⛃ '+fmt(items.filter(v=>crashItems.has(v.id)).reduce((a,v)=>a+Number(v.price),0));}
window.addEventListener('tf2grand:accountchange',()=>{const id=arcadeSession()?.record?.id||null;if(id!==crashAccountId){crashAccountId=id;crashItems.clear();drawCrashItems();}});
window.addEventListener('tf2grand:walletchange',()=>{drawCrashItems();if(arcadeSession())jpInventory();});
window.addEventListener('tf2grand:accountchange',arcadeSync);
setInterval(()=>{if(!arcadeReady||!arcadeSession())return;for(const mode of ['roulette','crash','mvm']){const g=arcadeGames[mode],visible=!el(mode+'-section')?.hidden&&el(mode+'-section')?.getClientRects().length;if(visible)arcadeDraw(mode);const period=mode==='crash'?(g?.active&&visible?350:g?.active?1000:2000):mode==='roulette'?700:3000;if((visible||(mode==='roulette'?g?.bets?.some(b=>b.you):g?.active))&&!arcadeBusy[mode]&&Date.now()-Math.max(arcadeSyncAt[mode]||0,mode==='crash'?crashPollAt:0)>period)arcadeRequest(mode,'status');}},100);

function roulette(){el('roulette-body').innerHTML=`<div class="ex-hero"><span>NEXT ROLL</span><strong id="roulette-clock">20.0s</strong><progress id="roulette-progress" max="20" value="20"></progress></div><div class="ex-history" id="roulette-history"></div><div class="ex-reel"><div id="roulette-reel"></div><i></i></div>${bet('roulette')}<div class="ex-actions roulette-options" id="roulette-options"></div><div id="roulette-stakes" class="ex-summary">No bets placed</div>`;
const opts=[['red','Red',2],['black','Black',2],['green','Green',48]];
opts.forEach(([s,label,m])=>{let b=createElement('button','ex-btn '+s,`${label} · ${m}×`);b.onclick=()=>{if(arcadeSession()){arcadeRequest('roulette','bet',{color:s,stake:cents(wager('roulette'))});return;}if(rolling||Date.now()>=nextSpin-3000)return;let n=wager('roulette');if(!debit(n))return msg('roulette','Invalid wager.');bets.push({s,n,m});el('roulette-stakes').textContent='Total staked: ⛃ '+fmt(bets.reduce((a,b)=>a+b.n,0));};el('roulette-options').append(b);});let reel=el('roulette-reel');reel.replaceChildren(...Array.from({length:100},()=>tile(pick(outcomes))));
setInterval(()=>{if(arcadeSession())return;let left=(nextSpin-Date.now())/1000;if(!el('roulette-section').hidden&&el('roulette-section').getClientRects().length){el('roulette-clock').textContent=rolling?'ROLLING':Math.max(0,left).toFixed(1)+'s';el('roulette-progress').value=Math.max(0,left);el('roulette-options').querySelectorAll('button').forEach(b=>b.disabled=rolling||left<=3);}if(!el('roulette-section').hidden&&!rolling&&left<=3&&left>0)msg('roulette','Bets closed');if(!rolling&&left<=0){rolling=true;let result=pick(outcomes), local=bets;guestRouletteSettling=local.length>0;bets=[];reel.replaceChildren(...Array.from({length:110},(_,i)=>tile(i===90?result:pick(outcomes))));reel.style.transition='none';reel.style.transform='translateX(0)';requestAnimationFrame(()=>requestAnimationFrame(()=>{reel.style.transition='transform 6s cubic-bezier(.13,.68,.12,1)';reel.style.transform=`translateX(${reel.parentElement.clientWidth/2-90*78-35}px)`;}));setTimeout(()=>{let payout=local.filter(b=>b.s===group(result)).reduce((a,b)=>a+b.n*b.m,0);if(payout)credit(payout,'Roulette');history.unshift(result);history=history.slice(0,20);if(arcadeSession()){rolling=false;guestRouletteSettling=false;nextSpin=Date.now()+14000;return;}el('roulette-history').replaceChildren(...history.map(tile));msg('roulette',result.toUpperCase()+' · payout ⛃ '+fmt(payout));el('roulette-stakes').textContent='No bets placed';rolling=false;guestRouletteSettling=false;nextSpin=Date.now()+14000;},6100);}},250);}
let jp=null, selected=new Set();
const JP_ESCROW='tf2grand_jackpot_pending_v2';
const jpEligible=i=>!i.favorite&&!i.reserved&&!isPureItem(i)&&!isItemLocked(i);
const jpItems=()=>arcadeSession()?(window.TF2GRAND_ECONOMY?.snapshot()?.inventory||[]).map(i=>normalizedItem({...i,uid:i.id})):inventory;
let jpAccount=null,jpToken=null,jpBusy=false,jpPending=null,jpSeen=null,jpAt=0,jpAnimating=false;
async function jpRequest(action){const sess=arcadeSession();if(!sess||jpBusy)return;const token=sess.token;jpBusy=true;try{if(action==='deposit'&&!jpPending){const items=jpItems().filter(i=>selected.has(i.uid)&&jpEligible(i));if(sum(items)<50)throw Error('Select at least 50 in unlocked items');jpPending={itemIds:items.map(i=>i.uid),requestId:makeItemId(),roundId:jpAccount?.id};}const previous=jpAccount;const r=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/shared',{method:'POST',token,body:{mode:'jackpot',action,...(action==='deposit'?jpPending:{})}});if(arcadeSession()?.token!==token)return;jpAccount=r.game;jpAt=Date.now();if(action==='deposit'){jpPending=null;selected.clear();await window.TF2GRAND_ECONOMY.refresh();jpInventory();}if(jpAccount&&!jpAccount.active&&jpSeen!==jpAccount.id){jpSeen=jpAccount.id;jpSpinAccount(jpAccount,token);}if(previous?.phase!==jpAccount?.phase||previous?.id!==jpAccount?.id){await window.TF2GRAND_ECONOMY.refresh();jpInventory();}jpAccountDraw();}catch(e){if(arcadeSession()?.token===token){msg('jackpot',e.message);if(e.status&&e.status<500)jpPending=null;}}finally{if(arcadeSession()?.token===token){jpBusy=false;jpAt=Date.now();jpAccountDraw();}}}
function jpSpinAccount(g,token){if(!g.winner||!g.players?.length||!el('jp-track'))return;const track=el('jp-track'),reel=el('jp-reel'),winner=g.players.find(p=>p.name===g.winner.name&&p.you===g.winner.you)||g.winner;if(!reel.clientWidth)return;jpAnimating=true;track.style.transition='none';track.style.transform='translateX(0)';track.replaceChildren(...Array.from({length:85},(_,i)=>{const person=i===70?winner:pick(g.players),n=createElement('div','jp-spin-tile');n.append(createElement('strong','',person.emoji||'★'),createElement('span','',person.name));return n;}));requestAnimationFrame(()=>requestAnimationFrame(()=>{if(arcadeSession()?.token!==token||!jpAnimating)return;const target=track.children[70];track.style.transition='transform 6s cubic-bezier(.12,.72,.15,1)';track.style.transform=`translateX(${reel.clientWidth/2-target.offsetLeft-target.offsetWidth/2}px)`;}));setTimeout(()=>{if(arcadeSession()?.token!==token)return;jpAnimating=false;jpAccountDraw();},6100);}
function jpAccountDraw(){if(!arcadeSession()||!el('jp-clock'))return;const g=jpAccount,t=g?.active?Math.max(0,Math.ceil((g.endsAt-Date.now())/1000)):0;el('jp-clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');el('jp-progress').value=t;el('jp-deposit').disabled=jpBusy||jpAnimating||!g?.active||t===0;el('jp-total').textContent='⛃ '+fmt((g?.total||0)/100);const players=g?.players||[];el('jp-players').replaceChildren(...players.map(v=>createElement('p','',`${v.emoji} ${v.name}${v.bot?' (bot)':''} · ${fmt(sum(v.items))} · ${g.total?(sum(v.items)*10000/g.total).toFixed(2):0}%`)));const pot=el('jp-pot'),key=JSON.stringify(players);if(pot.dataset.accountKey!==key){pot.dataset.accountKey=key;pot.replaceChildren(...players.flatMap(v=>v.items.map(card)));}if(jpAnimating)msg('jackpot','Spinning · items are awarded after the reel finishes…');else if(g?.phase==='paid'&&g.winner)msg('jackpot',(g.winner.you?'You won':g.winner.name+' won')+' ⛃ '+fmt((g.payout??g.total)/100)+' · item fee ⛃ '+fmt((g.fee||0)/100));}
function jpSync(){const token=arcadeSession()?.token||null;if(token===jpToken||!el('jp-inv'))return;jpToken=token;jpAccount=null;jpPending=null;jpBusy=false;jpSeen=null;jpAnimating=false;selected.clear();if(token){jp=null;jpRequest('status');}else{el('jp-pot').replaceChildren();el('jp-players').replaceChildren();el('jp-deposit').disabled=false;}jpInventory();}
window.addEventListener('tf2grand:accountchange',jpSync);setInterval(()=>{if(arcadeSession()&&el('jp-inv')){jpSync();if(!jpBusy&&(jpAccount?.players?.some(p=>p.you)||!el('jackpot-section')?.hidden&&el('jackpot-section')?.getClientRects().length)&&Date.now()-jpAt>1200)jpRequest('status');}},1000);
function recoverJP(){const receipt=safeJSON(JP_ESCROW,null);if(!receipt)return;const known=new Set(inventory.map(i=>i.uid));const restore=receipt.state==='settled'?(receipt.prizes||[]):(receipt.items||[]);for(const raw of restore){const i=normalizedItem(raw);if(i&&!known.has(i.uid)){inventory.push(i);known.add(i.uid);}}saveInventory();localStorage.removeItem(JP_ESCROW);}
function depositJP(items){const ids=new Set(items.map(i=>i.uid));const previous=safeJSON(JP_ESCROW,null);localStorage.setItem(JP_ESCROW,JSON.stringify({state:'pending',items:[...(previous?.items||[]),...items]}));inventory=inventory.filter(i=>!ids.has(i.uid));saveInventory();}
function settleJP(round,w){const own=round.players.find(p=>p.you);const pool=round.players.flatMap(p=>p.items.map(i=>({item:i,you:p.you}))),fee=window.TF2GRAND_ITEM_FEE.plan(pool.map(x=>cents(x.item.price))),withheld=new Set(fee.indices);round.fee=fee.fee;round.payout=fee.net;if(!own)return [];const prizes=w.you?pool.filter((_,i)=>!withheld.has(i)).map(x=>normalizedItem({...x.item,uid:x.you?x.item.uid:undefined})):[];localStorage.setItem(JP_ESCROW,JSON.stringify({state:'settled',prizes}));inventory.push(...prizes);saveInventory();localStorage.removeItem(JP_ESCROW);return prizes;}

function jackpot(){el('jackpot-body').innerHTML=`<div class="ex-reel" id="jp-reel"><div id="jp-track"></div><i aria-hidden="true"></i></div><div class="ex-actions">${btn('jp-deposit','Wager selected items')}${btn('jp-refresh','Refresh backpack')}</div><div class="ex-hero"><span>JACKPOT POT</span><strong id="jp-total">⛃ 0.00</strong><strong id="jp-clock">03:00</strong><progress id="jp-progress" max="180" value="180"></progress></div><div class="jp-layout"><div><h4>Participants</h4><div id="jp-players"></div><h4>Pot items</h4><div id="jp-pot" class="ex-items"></div></div><div><h4>Your backpack</h4><div id="jp-inv" class="ex-items"></div></div></div>`;el('jp-refresh').onclick=()=>{if(arcadeSession())window.TF2GRAND_ECONOMY.refresh().then(jpInventory);else jpInventory();};el('jp-deposit').onclick=()=>{if(arcadeSession()){jpRequest('deposit');return;}if(jp&&(jp.closed||Date.now()>=jp.end))return;let items=inventory.filter(i=>selected.has(i.uid)&&jpEligible(i));if(sum(items)<50)return msg('jackpot','Select at least 50 in unprotected items.');if(!jp&&!startJP())return;depositJP(items);let p=jp.players.find(p=>p.you);if(p)p.items.push(...items);else jp.players.push({name:'You',emoji:'★',you:true,items});awardSpendXP(sum(items),'jackpot');selected.clear();refreshEconomy();jpBalanceBotWagers(jp);jpRender();jpInventory();};jpInventory();setInterval(()=>{if(!arcadeSession()&&!jp&&pool().some(i=>i.price>=100&&i.price<=20000))startJP();},1000);}
function jpInventory(){if(!el('jp-inv'))return;let node=el('jp-inv');node.replaceChildren();jpItems().filter(jpEligible).forEach(i=>{let b=card(i);b.classList.toggle('ex-selected',selected.has(i.uid));b.onclick=()=>{selected.has(i.uid)?selected.delete(i.uid):selected.add(i.uid);b.classList.toggle('ex-selected',selected.has(i.uid));};node.append(b);});}
function botItems(min,max){const catalog=pool().filter(i=>Number(i.price)>0&&i.price<=max);let total=0,items=[];for(let j=0;j<64&&total<min;j++){const options=catalog.filter(i=>i.price<=max-total&&i.price>=Math.max(.01,(min-total)/5));if(!options.length)break;const item=pick(options);items.push(item);total+=Number(item.price);}return total>=min&&total<=max?items:[];}

function jpBotBudget(name){
  const value=window.TF2BotLedger?.worth?.(name);
  return Number.isFinite(value)?Math.max(0,value):0;
}
function jpAffordableItems(min,max){
  if(max<min||max<100)return [];
  const result=botItems(min,max);
  if(sum(result)>=min&&sum(result)<=max)return result;

  const eligible=pool().filter(i=>Number.isFinite(Number(i.price))&&Number(i.price)>=min&&Number(i.price)<=max);
  return eligible.length?[pick(eligible)]:[];
}
function jpJoinBot(round,bots){
  if(jp!==round||round.closed||Date.now()>=round.end||!bots.length)return;
  const bot=bots.splice(rand(bots.length),1)[0];
  const budget=jpBotBudget(bot.name);
  if(budget<100)return;
  const items=initialBotItems(bot.name,budget);
  const value=sum(items);
  if(value<100||value>budget)return;
  round.players.push({...bot,items});
  window.TF2BotLedger?.wager(bot.name,value);
  jpBalanceBotWagers(round);
  jpRender();
}
function initialBotItems(name,budget=jpBotBudget(name)){
  let r=Math.random(),bands=r<.75?[100,500]:r<.90?[500,1000]:r<.97?[1000,5000]:r<.99?[5000,10000]:[10000,20000];
  const adjusted=window.TF2BotPersonalities?.initialRange(name,...bands)||bands;
  const max=Math.min(20000,budget,Math.max(100,Number(adjusted[1])||500));
  const min=Math.min(max,Math.max(100,Number(adjusted[0])||100));
  return jpAffordableItems(min,max);
}

function jpBalanceBotWagers(round){
  if(!round||round.closed||round.balanceTopUpDone)return;
  const human=round.players.find(p=>p.you);
  const bots=round.players.filter(p=>!p.you&&sum(p.items)>0);
  if(!human||!bots.length)return;
  const leader=bots.reduce((best,p)=>sum(p.items)>sum(best.items)?p:best);
  const botValue=sum(leader.items), playerValue=sum(human.items);
  if(playerValue<botValue*4)return;
  const desired=botValue*.4;
  const available=Math.max(0,Math.min(20000-botValue,jpBotBudget(leader.name)));
  if(available<desired)return; 
  let added=jpAffordableItems(desired,Math.min(available,desired*1.5));
  if(sum(added)<desired){
    const options=pool().filter(i=>Number(i.price)>=desired&&Number(i.price)<=available);
    if(options.length){options.sort((a,b)=>Number(a.price)-Number(b.price));added=[options[0]];}
  }
  if(sum(added)<desired)return; 
  leader.items.push(...added);window.TF2BotLedger?.wager(leader.name,sum(added));
  round.balanceTopUpDone=true;
  msg('jackpot',`${leader.name} raised their wager by ${fmt(sum(added))} (40%+ response).`);
  jpRender();
}
function startJP(){if(jp)return true;if(!pool().some(i=>i.price>=100&&i.price<=20000)){msg('jackpot','Item catalog not ready.');return false;}let round=jp={players:[],closed:false,end:Date.now()+180000};el('jp-clock').textContent='03:00';el('jp-progress').value=180;el('jp-deposit').disabled=false;// Weighted bot counts: 60% (2–9), 35% (7–15), 4% (10–20), 1% (24–32).
const countRoll=Math.random();
const [minBots,maxBots]=countRoll<.60?[2,9]:countRoll<.95?[7,15]:countRoll<.99?[10,20]:[24,32];
const bots=[...AQUATIC_BOTS];
const count=Math.min(minBots+rand(maxBots-minBots+1),bots.length);

const joinWindow=150000;
for(let i=0;i<count;i++){
  const delay=i<2?1200+i*1500:Math.round(4000+(i-1)/(Math.max(1,count-2))*joinWindow);
  setTimeout(()=>jpJoinBot(round,bots),delay);
}
let lastTick=-1,minute=0;let timer=setInterval(()=>{if(jp!==round){clearInterval(timer);return;}let t=Math.max(0,Math.ceil((round.end-Date.now())/1000));if(t!==lastTick){lastTick=t;el('jp-clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');el('jp-progress').value=t;}const elapsed=Math.min(2,Math.floor((180-t)/60));if(elapsed>minute&&t>0){while(minute<elapsed){minute++;for(const p of round.players){const personality=window.TF2BotPersonalities?.topUp(p.name)||{chance:.16,min:.25,max:.65};if(p.you||Math.random()>=personality.chance)continue;const value=sum(p.items),min=value*personality.min,max=Math.min(value*personality.max,20000-value,jpBotBudget(p.name));if(max>=min){const extra=jpAffordableItems(min,max);if(sum(extra)>0){p.items.push(...extra);window.TF2BotLedger?.wager(p.name,sum(extra));}}}}jpBalanceBotWagers(round);jpRender();}if(Date.now()<round.end)return;clearInterval(timer);round.closed=true;el('jp-deposit').disabled=true;let total=round.players.reduce((s,p)=>s+sum(p.items),0);function weighted(){let r=Math.random()*total;return round.players.find(p=>(r-=sum(p.items))<0)||round.players.at(-1);}let w=weighted();if(!w){jp=null;el('jp-deposit').disabled=false;return;}let track=el('jp-track'), reel=el('jp-reel');track.style.transition='none';track.style.transform='translateX(0)';track.replaceChildren(...Array.from({length:85},(_,i)=>{let person=i===70?w:weighted();let node=createElement('div','jp-spin-tile');node.append(createElement('strong','',person.emoji||'★'),createElement('span','',person.name));return node;}));msg('jackpot','Selecting winner…');const spin=()=>{let target=track.children[70];let offset=reel.clientWidth/2-target.offsetLeft-target.offsetWidth/2;track.style.transition='transform 6s cubic-bezier(.12,.72,.15,1)';track.style.transform=`translateX(${offset}px)`;};requestAnimationFrame(()=>requestAnimationFrame(spin));setTimeout(()=>{let all=settleJP(round,w);if(!w.you)window.TF2BotLedger?.payout(w.name,round.payout/100);if(w.you){refreshEconomy();recordWin('Jackpot',{prizeItems:all});}msg('jackpot',`${w.name} wins ${fmt(round.payout/100)}! Fee: ${fmt(round.fee/100)}.`);jp=null;el('jp-deposit').disabled=false;jpInventory();},6300);},500);jpRender();return true;}
function jpRender(){if(arcadeSession()){jpAccountDraw();return;}if(!jp||el('jackpot-section').hidden||!el('jackpot-section').getClientRects().length)return;let total=jp.players.reduce((s,p)=>s+sum(p.items),0);el('jp-total').textContent='⛃ '+fmt(total);el('jp-players').replaceChildren(...jp.players.map(p=>createElement('p','',`${p.emoji||'★'} ${p.name} · ${fmt(sum(p.items))} · ${total?(100*sum(p.items)/total).toFixed(2):0}%`)));const pot=el('jp-pot');const entries=jp.players.flatMap(p=>p.items);if(pot._round!==jp||pot.children.length>entries.length){pot.replaceChildren();pot._round=jp;pot._entries=[];}const previous=pot._entries||[];if(previous.length>entries.length||previous.some((item,i)=>item!==entries[i])){pot.replaceChildren();}pot.append(...entries.slice(pot.children.length).map(card));pot._entries=entries;}
let games={}, accountBoards={}, boardBusy={}, boardPending={}, boardToken=null;
const boardSession=()=>window.TF2GRAND_ACCOUNT?.getSession();
function boardState(id){return boardSession()?accountBoards[id]:games[id];}
async function boardRequest(id,action,extra={}){
 const session=boardSession();if(!session||boardBusy[id])return;
 const token=session.token;boardBusy[id]=true;el(id+'-start').disabled=true;el(id+'-cash').disabled=true;el(id+'-board').querySelectorAll('button').forEach(b=>b.disabled=true);
 try{const r=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/boards',{method:'POST',token,body:{mode:id,action,...extra}});if(boardSession()?.token!==token)return;
 if(action==='start'||action==='status')delete boardPending[id];
 if(r.game){const g=r.game;accountBoards[id]={...g,n:g.stake/100,opened:new Set(g.opened),traps:new Set(g.traps||[])};el(id+'-bet').value=g.stake/100;if(id==='tower')el('tower-risk').value=g.risk;else{el('mines-size').value=g.size;el('mines-count').value=g.m;}msg(id,g.active?'Game active · select a tile':g.win?`Collected ${fmt(g.payout/100)} · ${g.mult.toFixed(2)}×`:`Hit a trap. Returned ${fmt(g.payout/100)} coins.`);}else{delete accountBoards[id];el(id+'-pay').textContent='';if(id==='mines')el('mines-size').onchange?.();}
 await window.TF2GRAND_ECONOMY?.refresh();
 }catch(e){if(boardSession()?.token===token){if(action==='start'&&/Invalid wager|safe payout limit/.test(e.message))delete boardPending[id];msg(id,e.message+' · use Start or reopen the game to refresh.');}}
 finally{if(boardSession()?.token===token){boardBusy[id]=false;if(accountBoards[id])draw(id);else{el(id+'-start').disabled=false;el(id+'-cash').disabled=true;}}}
}
function syncBoards(){const token=boardSession()?.token||null;if(token!==boardToken){boardToken=token;accountBoards={};boardBusy={};boardPending={};for(const id of ['mines','tower']){if(!el(id+'-board'))continue;board(id);if(token)boardRequest(id,'status');else if(games[id])draw(id);}}}
window.addEventListener('tf2grand:accountchange',syncBoards);
document.addEventListener('click',e=>{const tab=e.target.closest?.('[data-game-tab]');const id=tab?.dataset.gameTab;if(boardSession()&&['mines','tower'].includes(id))boardRequest(id,'status');});
window.addEventListener('focus',()=>{syncBoards();if(boardSession())for(const id of ['mines','tower'])if(el(id+'-board'))boardRequest(id,'status');});

const RISK_EXPONENT={low:.78,medium:.88,high:.96};
const RISK_NAMES={low:'Low',medium:'Medium',high:'High'};
function survivalProbability(g,safe){
  if(g.tower){
    const rowSafe=(g.size-g.m)/g.size;
    return Math.pow(rowSafe,safe);
  }
  let probability=1;
  for(let k=0;k<safe;k++) probability*=((g.total-g.m-k)/(g.total-k));
  return Math.max(Number.EPSILON,probability);
}
function calculateBoardMultiplier(g){
  if(!g.safe)return 1;
  const survival=survivalProbability(g,g.safe);

  const exponent=g.tower?(RISK_EXPONENT[g.risk]??RISK_EXPONENT.high):1;
  return Math.max(1,Math.pow(1/survival,exponent)*.97);
}
function board(id){
  let tower=id==='tower';
  const towerRiskControl='<label>Risk <select id="tower-risk"><option value="low">Low · 1 trap per row</option><option value="medium">Medium · 2 traps per row</option><option value="high" selected>High · 3 traps per row</option></select></label>';
  el(id+'-body').innerHTML=`<div class="ex-split"><div>${bet(id)}${tower?towerRiskControl:'<label>Grid <select id="mines-size">'+[4,5,6,7,8].map(n=>`<option>${n}</option>`).join('')+'</select></label><label>Mines <input id="mines-count" type="number" value="4" min="1" max="15"></label><p class="ex-hint">Payout odds are calculated from the number of mines on the selected grid.</p>'}${btn(id+'-start','Start game')}${btn(id+'-cash','Cash out')}<p id="${id}-pay"></p></div><div class="ex-board" id="${id}-board"></div></div>`;
  el(id+'-cash').disabled=true;
  const preview=()=>{if(boardState(id)?.active)return;let size=tower?4:Number(el('mines-size').value),node=el(id+'-board');node.style.gridTemplateColumns=`repeat(${size},minmax(0,1fr))`;node.replaceChildren(...Array.from({length:tower?36:size*size},()=>{let b=createElement('button','ex-tile','⬡');b.disabled=true;return b;}));};
  preview();
  if(!tower)el('mines-size').onchange=preview;
  el(id+'-start').onclick=()=>{
    if(boardSession()){if(boardBusy[id])return;if(accountBoards[id]?.active)return boardRequest(id,'status');const body=boardPending[id]||{requestId:crypto.randomUUID(),stake:cents(wager(id)),size:tower?4:Number(el('mines-size').value),risk:tower?el('tower-risk').value:null,m:tower?null:Number(el('mines-count').value)};boardPending[id]=body;return boardRequest(id,'start',body);}
    if(games[id]?.active)return;
    let n=wager(id),size=tower?4:Number(el('mines-size').value);
    let risk=tower?el('tower-risk').value:null;
    let m=tower?({low:1,medium:2,high:3}[risk]):Number(el('mines-count').value);
    if(!Number.isInteger(m)||m<1||m>=(tower?4:size*size)||!debit(n))return msg(id,'Invalid wager or mine count.');
    let rows=tower?9:size,total=rows*size,traps=new Set();
    if(tower){for(let row=0;row<rows;row++){let picks=new Set();while(picks.size<m)picks.add(rand(size));picks.forEach(p=>traps.add(row*size+p));}}
    else while(traps.size<m)traps.add(rand(total));
    games[id]={active:true,n,size,m,rows,total,traps,opened:new Set(),safe:0,mult:1,tower,risk};
    draw(id);
    msg(id,tower?`${RISK_NAMES[risk]} risk · ${m} trap${m===1?'':'s'} per row.`:`${m} mines on a ${size}×${size} grid · payout scales with mine count.`);
  };
  el(id+'-cash').onclick=()=>boardSession()?boardRequest(id,'cash',{id:accountBoards[id]?.id}):finish(id,true);
}
function draw(id){
  let g=boardState(id),node=el(id+'-board');
  node.style.gridTemplateColumns=`repeat(${g.size},minmax(0,1fr))`;node.replaceChildren();
  for(let j=0;j<g.total;j++){
    let i=g.tower?(g.rows-1-Math.floor(j/g.size))*g.size+j%g.size:j;
    let revealed=g.opened.has(i)||!g.active;
    let b=createElement('button','ex-tile '+(revealed?(g.traps.has(i)?'bad':'good'):''),revealed?(g.traps.has(i)?'✹':'✦'):'⬡');
    b.disabled=!g.active||g.opened.has(i)||(g.tower&&Math.floor(i/g.size)!==g.safe);
    b.onclick=()=>{
      if(boardSession())return boardRequest(id,'reveal',{id:g.id,tile:i});
      g.opened.add(i);
      if(g.traps.has(i))return finish(id,false);
      g.safe++;g.mult=calculateBoardMultiplier(g);
      if(g.safe===(g.tower?g.rows:g.total-g.m))return finish(id,true);
      draw(id);
    };
    node.append(b);
  }
  el(id+'-pay').textContent=`${g.mult.toFixed(2)}× · ⛃ ${fmt(g.n*g.mult)} · ${g.safe} safe`;
  el(id+'-start').disabled=g.active;el(id+'-cash').disabled=!g.active||!g.safe;
}
function finish(id,win){
  let g=games[id];if(!g?.active)return;g.active=false;
  let payout=win?g.n*g.mult:(g.tower?g.n*[0,.35,.15,0][g.m]:0);
  if(payout){if(win)credit(payout,id==='tower'?'Tower':'Mines');else{coins=fromCents(cents(coins)+cents(payout));refreshEconomy();}}
  msg(id,win?`Collected ${fmt(payout)} · ${g.mult.toFixed(2)}×`:`Hit a trap. Returned ${fmt(payout)} coins.`);
  draw(id);
}

const CRASH_MIN_MULTIPLIER=1.05;
const CRASH_MAX_MULTIPLIER=15;
const CRASH_MIN_GROWTH_RATE=.18;
const CRASH_MAX_GROWTH_RATE=.42;
function chooseCrashRate(){

  return (CRASH_MIN_GROWTH_RATE+Math.random()*(CRASH_MAX_GROWTH_RATE-CRASH_MIN_GROWTH_RATE))*.8;
}
let crashRound=null,crashFrame=0;
function chooseCrashPoint(){

  const roll=Math.random();
  return Math.min(CRASH_MAX_MULTIPLIER,Number((CRASH_MIN_MULTIPLIER+(CRASH_MAX_MULTIPLIER-CRASH_MIN_MULTIPLIER)*Math.pow(roll,3.35)).toFixed(2)));
}
function crashGraph(round,multiplier,state='running'){
  const stage=el('crash-stage'),path=el('crash-curve-line'),area=el('crash-curve-area'),dot=el('crash-dot');
  if(!stage||!path||!area||!dot)return;

  const rate=round?.rate||((CRASH_MIN_GROWTH_RATE+CRASH_MAX_GROWTH_RATE)/2);
  const live=Math.max(1,Number(multiplier)||1);
  const progress=Math.max(0,Math.min(1,Math.log(live)/Math.log(CRASH_MAX_MULTIPLIER)));
  const count=Math.max(2,Math.ceil(progress*84));
  const points=[];
  for(let i=0;i<=count;i++){
    const fraction=progress*i/count;
    const m=Math.exp(Math.log(CRASH_MAX_MULTIPLIER)*fraction);
    const x=72+1056*fraction;
    const y=430-330*Math.max(0,Math.min(1,(m-1)/(CRASH_MAX_MULTIPLIER-1)));
    points.push([x,y]);
  }
  const d=points.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  path.setAttribute('d',d);
  const last=points[points.length-1];
  area.setAttribute('d',d+` L ${last[0].toFixed(1)} 430 L 72 430 Z`);
  dot.setAttribute('cx',last[0].toFixed(1));dot.setAttribute('cy',last[1].toFixed(1));
  stage.classList.toggle('crashed',state==='crashed'||state==='crashed-after-cashout');
  stage.classList.toggle('cashed',state==='cashed'||state==='cashout-running');
  stage.classList.toggle('cashed-out-running',state==='cashout-running');
}
function updateCrashReadout(round){
  const multiplier=round?.multiplier||1;
  const payout=round?(round.cashedOut?(arcadeSession()?round.payout/100:round.payout):!round.active?0:fromCents(Math.floor(cents(round.stake)*multiplier+1e-8))):0;
  el('crash-multiplier').textContent=multiplier.toFixed(2)+'×';
  el('crash-payout').textContent=round?`${round.cashedOut?'Secured payout':'Cashout value'} · ⛃ ${fmt(payout)}`:'Cashout value · ⛃ 0.00';
  el('crash-start').disabled=Boolean(round?.active);
  el('crash-cash').disabled=!round?.active||Boolean(round?.cashedOut);
  el('crash-bet').disabled=Boolean(round?.active);
}
function endCrash(state){
  const round=crashRound;
  if(!round?.active)return;
  round.active=false;
  if(crashFrame)cancelAnimationFrame(crashFrame);
  crashFrame=0;
  if(state==='crashed-after-cashout'){
    round.multiplier=round.target;
    crashGraph(round,round.multiplier,'crashed-after-cashout');
    updateCrashReadout(round);
    msg('crash',`ROUND CRASHED AT ${round.target.toFixed(2)}× · CASHOUT SECURED AT ${round.cashoutMultiplier.toFixed(2)}× · PAID ⛃ ${fmt(round.payout)}`);
    el('crash-round-note').textContent=`The round reached its crash point at ${round.target.toFixed(2)}×. Your earlier cashout at ${round.cashoutMultiplier.toFixed(2)}× was secured for ⛃ ${fmt(round.payout)}.`;
    return;
  }
  if(state==='crashed'){
    round.multiplier=round.target;
    crashGraph(round,round.multiplier,'crashed');
    updateCrashReadout(round);
    msg('crash',`CRASHED AT ${round.target.toFixed(2)}× · WAGER LOST · ⛃ ${fmt(round.stake)}`);
    el('crash-round-note').textContent='The hidden crash point was reached before you cashed out. Start another round when ready.';
    return;
  }

  const payout=fromCents(Math.floor(cents(round.stake)*round.multiplier+1e-8));
  round.cashoutMultiplier=round.multiplier;
  round.payout=payout;
  round.cashedOut=true;
  crashGraph(round,round.multiplier,'cashed');
  updateCrashReadout(round);
  credit(payout,'Crash');
  msg('crash',`CASHED OUT AT ${round.multiplier.toFixed(2)}× · RETURNED ⛃ ${fmt(payout)}`);
  el('crash-round-note').textContent=`You secured ⛃ ${fmt(payout)} at ${round.multiplier.toFixed(2)}×.`;
}
function crashTick(now){
  const round=crashRound;
  if(!round?.active)return;
  const elapsed=Math.max(0,(now-round.startedAt)/1000);
  const live=Math.exp(round.rate*elapsed);
  if(live>=round.target){
    round.multiplier=round.target;
    endCrash(round.cashedOut?'crashed-after-cashout':'crashed');
    return;
  }
  round.multiplier=Math.max(1,Math.floor(live*100)/100);
  crashGraph(round,round.multiplier,round.cashedOut?'cashout-running':'running');
  updateCrashReadout(round);
  crashFrame=requestAnimationFrame(crashTick);
}
function startCrash(){
  if(arcadeSession()){if(!arcadeSyncAt.crash||arcadeBusy.crash||arcadeGames.crash?.active)return;arcadeRequest('crash','start',{stake:cents(wager('crash')),itemIds:[...crashItems]});return;}
  if(crashRound?.active)return;
  const stake=wager('crash');
  if(!debit(stake)){msg('crash','Enter a valid coin wager no larger than your wallet.');return;}
  const target=chooseCrashPoint();
  crashRound={active:true,stake,target,rate:chooseCrashRate(),multiplier:1,startedAt:performance.now()};
  el('crash-round-note').textContent='The crash point is hidden. Cash out whenever you are ready.';
  msg('crash','MULTIPLIER RUNNING · CASH OUT BEFORE IT CRASHES');
  updateCrashReadout(crashRound);
  crashGraph(crashRound,1,'running');
  if(crashFrame)cancelAnimationFrame(crashFrame);
  crashFrame=requestAnimationFrame(crashTick);
}
function cashOutCrash(){
  if(arcadeSession()){const g=arcadeGames.crash;if(g?.active&&!g.cashedOut)arcadeRequest('crash','cash',{id:g.id});return;}
  const round=crashRound;
  if(!round?.active||round.cashedOut)return;

  const live=Math.exp(round.rate*Math.max(0,(performance.now()-round.startedAt)/1000));
  if(live>=round.target){round.multiplier=round.target;endCrash('crashed');return;}
  round.multiplier=Math.max(1,Math.floor(live*100)/100);
  round.cashoutMultiplier=round.multiplier;
  round.payout=fromCents(Math.floor(cents(round.stake)*round.cashoutMultiplier+1e-8));
  round.cashedOut=true;

  credit(round.payout,'Crash');
  crashGraph(round,round.multiplier,'cashout-running');
  updateCrashReadout(round);
  msg('crash',`CASHOUT SECURED AT ${round.cashoutMultiplier.toFixed(2)}× · PAID ⛃ ${fmt(round.payout)} · REVEAL CONTINUES`);
  el('crash-round-note').textContent=`Cashout secured at ${round.cashoutMultiplier.toFixed(2)}× for ⛃ ${fmt(round.payout)}. The graph will continue until the crash point is revealed.`;
}
function crashMode(){
  el('crash-body').innerHTML=`<div class="crash-stage" id="crash-stage"><div class="crash-readout"><span>LIVE MULTIPLIER</span><strong id="crash-multiplier">1.00×</strong><small id="crash-payout">Cashout value · ⛃ 0.00</small></div><svg class="crash-graph" id="crash-graph" viewBox="0 0 1200 500" role="img" aria-label="Large exponential multiplier graph with a hidden crash threshold"><defs><linearGradient id="crash-line-gradient" x1="0" x2="1" y1="1" y2="0"><stop offset="0%" stop-color="#e98b32"/><stop offset="100%" stop-color="#fff0ad"/></linearGradient><linearGradient id="crash-area-gradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#f6a548" stop-opacity=".24"/><stop offset="100%" stop-color="#f6a548" stop-opacity="0"/></linearGradient></defs><path class="crash-grid-line" d="M72 100H1128 M72 180H1128 M72 260H1128 M72 340H1128 M72 430H1128 M72 100V430 M336 100V430 M600 100V430 M864 100V430 M1128 100V430"/><path id="crash-curve-area" class="crash-curve-area" d="M72 430 L72 430 Z"/><path id="crash-curve-line" class="crash-curve-line" d="M72 430"/><circle id="crash-dot" class="crash-dot" cx="72" cy="430" r="11"/><text class="crash-graph-label" x="74" y="475">TAKE OFF</text><text class="crash-graph-label" x="1126" y="475" text-anchor="end">15.00×</text></svg></div><div class="crash-control-row"><label class="crash-bet-field" for="crash-bet">COIN WAGER<input id="crash-bet" type="number" min="0.01" step="0.01" value="1"></label><div class="crash-actions"><button type="button" class="crash-start-btn" id="crash-start">🚀 LAUNCH</button><button type="button" class="crash-cash-btn" id="crash-cash" disabled>SECURE CASHOUT</button></div></div><p class="crash-odds-note" id="crash-round-note">The crash point is hidden each round from 1.05× to 15.00×. Lower crash points are more common, while the growth tempo varies independently each round.</p>`;
  el('crash-body').insertAdjacentHTML('beforeend','<details id="crash-account-items" hidden><summary>Optional account item wager</summary><p>Selected items are locked until the round resolves. Cashouts pay the combined stake value in virtual coins.</p><strong id="crash-item-total"></strong><div id="crash-item-list" style="display:grid;gap:6px;max-height:260px;overflow:auto"></div></details>');crashAccountId=arcadeSession()?.record?.id||null;drawCrashItems();el('crash-start').addEventListener('click',startCrash);
  el('crash-cash').addEventListener('click',cashOutCrash);
  crashGraph(null,1,'idle');
  updateCrashReadout(null);
}
function activateCrashTab(){
  if(typeof CaseBattle!=='undefined'&&CaseBattle.running)return;
  const panel=el('crash-section');if(!panel)return;
  const panels=['coinflip-section','upgrader-section','blackjack-section','casebattle-section','champion-section','roulette-section','jackpot-section','mines-section','tower-section','mvm-section'];
  panels.forEach(id=>{const node=el(id);if(node)node.hidden=true;});
  panel.hidden=false;
  document.querySelectorAll('[data-game-tab]').forEach(button=>{
    const active=button.dataset.gameTab==='crash';
    button.classList.toggle('active',active);
    button.setAttribute('aria-selected',String(active));
    button.tabIndex=active?0:-1;
  });
  if(location.hash!=='#crash-section')location.hash='crash-section';
}
function setupCrashTabRouting(){
  const panel=el('crash-section');if(!panel)return;
  const route=button=>{
    if(!button)return;
    if(button.dataset.gameTab==='crash')activateCrashTab();
    else if(button.dataset.gameTab)panel.hidden=true;
  };
  document.addEventListener('click',event=>{
    const tab=event.target.closest?.('[data-game-tab]');
    if(tab){route(tab);return;}
    const anchor=event.target.closest?.('a[href^="#"]');
    if(anchor&&anchor.getAttribute('href')!=='#crash-section')panel.hidden=true;
  },true);
  document.addEventListener('keydown',event=>{
    const button=event.target.closest?.('[data-game-tab]');
    if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const tabs=[...document.querySelectorAll('[data-game-tab]')];
    const index=tabs.indexOf(button);
    const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    route(tabs[next]);
  },true);
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#crash-section')activateCrashTab();
    else if(location.hash.endsWith('-section'))panel.hidden=true;
  });
  if(location.hash==='#crash-section')activateCrashTab();
}

let mission=null;
function mvm(){el('mvm-body').innerHTML=`<div class="ex-hero"><span>ROBOT RAID · CASH OUT BEFORE THE BOMB DROPS</span><strong id="mvm-mult">1.00×</strong><div id="mvm-wave">AWAITING DEPLOYMENT</div></div><div class="ex-mvm"><div class="ex-robot">🤖</div><div id="mvm-track" class="mvm-track"></div></div>${bet('mvm')}<div class="ex-actions">${btn('mvm-start','Deploy wager')}${btn('mvm-attack','Fight next wave')}${btn('mvm-cash','Extract loot')}</div><p>Six waves. Each wave has a rising chance of failure. Extract after any successful wave, or risk your entire stake for a higher payout.</p>`;let odds=[.9,.83,.75,.64,.52,.4],mult=[1.06,1.22,1.52,2.1,3.55,7.8];function show(){let g=arcadeSession()?arcadeGames.mvm:mission;el('mvm-mult').textContent=(g?.wave?mult[g.wave-1]:1).toFixed(2)+'×';el('mvm-wave').textContent=g?.active?'NEXT WAVE '+(g.wave+1)+' · '+Math.round(odds[g.wave]*100)+'% survival':g?'MISSION ENDED':'AWAITING DEPLOYMENT';el('mvm-track').replaceChildren(...odds.map((o,i)=>createElement('span','ex-player-tile '+(i<(g?.wave||0)?'cleared':''),`W${i+1} · ${mult[i]}×`)));el('mvm-start').disabled=!!g?.active;el('mvm-attack').disabled=!g?.active;el('mvm-cash').disabled=!g?.active||!g.wave;}arcadeMissionDraw=(g,busy)=>{show();if(busy){el('mvm-start').disabled=el('mvm-attack').disabled=el('mvm-cash').disabled=true;}if(g&&!g.active)msg('mvm',g.outcome==='win'?'Extracted ⛃ '+fmt(g.payout/100):'Bomb detonated — stake lost');};function cash(){if(arcadeSession()){const g=arcadeGames.mvm;if(g?.active)arcadeRequest('mvm','cash',{id:g.id});return;}let g=mission;if(!g?.active||!g.wave)return;g.active=false;let n=g.n*mult[g.wave-1];credit(n,'Mann vs. Machine');msg('mvm','Extracted ⛃ '+fmt(n));show();}el('mvm-start').onclick=()=>{if(arcadeSession()){arcadeRequest('mvm','start',{stake:cents(wager('mvm'))});return;}if(mission?.active)return;let n=wager('mvm');if(!debit(n))return msg('mvm','Invalid wager');mission={active:true,n,wave:0};msg('mvm','Robots approaching!');show();};el('mvm-attack').onclick=()=>{if(arcadeSession()){const g=arcadeGames.mvm;if(g?.active)arcadeRequest('mvm','attack',{id:g.id,version:g.version});return;}let g=mission;if(!g?.active)return;if(Math.random()>=odds[g.wave]){g.active=false;msg('mvm','Bomb detonated — stake lost');show();return;}g.wave++;msg('mvm','Wave cleared!');if(g.wave===6)cash();else show();};el('mvm-cash').onclick=cash;show();}
window.TF2GRAND_ACCOUNT_ARCADE=true;
window.TF2GRAND_EXTRA_BUSY=()=>guestRouletteSettling||bets.length>0 || !!jp?.players?.some(p=>p.you) || Object.values(games).some(g=>g.active) || !!crashRound?.active || !!mission?.active;
document.addEventListener('DOMContentLoaded',()=>{setupCrashTabRouting();recoverJP();refreshEconomy();roulette();jackpot();board('mines');board('tower');syncBoards();crashMode();mvm();arcadeReady=true;arcadeSync();jpSync();document.querySelector('[data-game-tab="jackpot"]').addEventListener('click',()=>{jpInventory();jpRender();});});
})();
