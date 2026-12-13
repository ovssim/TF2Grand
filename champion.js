
'use strict';
const CHAMPION_MAX_HP = 100;
const CHAMPION_CRIT_CHANCE = 0.05;
const CHAMPION_CRIT_MULTIPLIER = 3;
const CHAMPION_MISS_CHANCE = 0.10;
const CHAMPION_MINI_CRIT_CHANCE = 0.20;
const CHAMPION_MINI_CRIT_MULTIPLIER = 1.33;
const CHAMPION_TURN_DELAY = 1600;
const MAX_BATTLE_LOG_ENTRIES = 6;
const CHAMPION_HP_BAR_LENGTH = 20;
const BOT_MIN_MULTIPLIER = .30;
const BOT_MAX_MULTIPLIER = 1.80;
const BOT_ITEM_SEARCH_ATTEMPTS = 48;
const BOT_MAX_ITEMS = 8;
const BOT_TARGET_TOLERANCE = .01;
const BOT_EXPENSIVE_ITEM_BIAS = 1.75;
const CHAMPION_ESCROW_KEY = 'tf2grand_champion_escrow';

const CHAMPION_WEAPONS = [
  'The Force-a-Nature','The Shortstop','The Minigun','The Shotgun','The Sniper Rifle',
  'The Sentry','The Huntsman','The Syringe Gun','The Loose Cannon','The Frontier Justice',
  'The Awper Hand','The Cow Mangler 5000',"The Cleaner's Carbine",'The Ambassador',
  'The Lugermorph','The Panic Attack','The Iron Curtain',
  "The Horseless Headless Horsemann's Headtaker",'The Direct Hit',
  'The ✨Golden Frying Pan','The Holy Mackerel'
];
const CHAMPION_DAMAGE_PHRASES = {
  'The Force-a-Nature':['meatshots the enemy for','launches the opponent for','blasts the enemy for'],
  'The Shortstop':['rapid-fires pellets for','chips away health dealing'],
  'The Minigun':['shreds the opponent for','unleashes a rain of bullets for'],
  'The Holy Mackerel':['lands a wet fish slap for','delivers a fish-powered smack for','bonks the opponent for'],
  'The Shotgun':['lands a direct blast for','fires a shell dealing'],
  'The Sniper Rifle':['lines up a perfect shot for','fires a charged round for'],
  'The Sentry':['locks on and shoots for','beeps aggressively and deals'],
  'The Huntsman':['pins the opponent with an arrow for','fires an arrow dealing'],
  'The Syringe Gun':['fires a hail of needles for','sends syringes flying for'],
  'The Loose Cannon':['double donks the opponent for','fires a cannonball for'],
  'The Frontier Justice':['fires a revenge shot for','lands a vengeful blast for'],
  'The Awper Hand':['lands an impressive headshot for','quickscopes the enemy for'],
  'The Cow Mangler 5000':['fires an exploding ray for','charges up a laser for'],
  "The Cleaner's Carbine":['sprays bullets for','empties a magazine for'],
  'The Ambassador':['lands a flawless headshot for','fires one precise shot for'],
  'The Lugermorph':['fires a vintage bullet for','lands a stylish shot for'],
  'The Panic Attack':['fires wildly but connects for','unloads a shell dealing'],
  'The Iron Curtain':['unleashes a wall of bullets for','riddles the enemy for'],
  "The Horseless Headless Horsemann's Headtaker":['swings its giant blade for','lands a mighty chop for'],
  'The Direct Hit':['airshots the opponent for','lands a direct rocket for'],
  'The ✨Golden Frying Pan':['✨ bonks the opponent for','✨ gives a golden smack for']
};
const CHAMPION_CRIT_PHRASES = ['💥 CRITICAL HIT!','💥 DEVASTATING CRIT!','💥 MASSIVE CRIT!'];
const CHAMPION_MINI_CRIT_PHRASES = ['⚡ MINI-CRIT!','⚡ MINI CRITICAL HIT!'];
const CHAMPION_MISS_PHRASES = ['forgot to reload!','completely whiffed!','tripped at the worst possible moment!','aimed at a passing bird instead!','misfired dramatically!','ate their weapon!'];
const Champion = {
  coinWager:0, selectedItems:[], playerWagerItems:[], playerWagerCoins:0,
  botItems:[],botCoins:0,totalPlayerWager:0,totalBotWager:0,
  battleRunning:false,playerHP:CHAMPION_MAX_HP,botHP:CHAMPION_MAX_HP,
  turn:'player',round:1,battleTimer:null,payoutComplete:false
};

function randomArrayItem(items) { return items[Math.floor(Math.random()*items.length)] || ''; }
function randomInteger(min,max) { return Math.floor(Math.random()*(max-min+1))+min; }
function getChampionDamagePhrase(weapon) { return randomArrayItem(CHAMPION_DAMAGE_PHRASES[weapon] || ['hits the enemy for']); }
function escapeChampionHTML(value) { return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escapeChampionAttribute(value) { return escapeChampionHTML(value).replace(/"/g,'&quot;'); }
function championItem(uid) { return inventory.find(item => item.uid === uid); }
function availableChampionItem(item) { return item && !item.favorite && !isPureItem(item) && !isItemLocked(item); }

function recoverChampionEscrow() {
  let escrow = null;
  try { escrow = JSON.parse(localStorage.getItem(CHAMPION_ESCROW_KEY) || 'null'); } catch {}
  if (!escrow || !Array.isArray(escrow.items) || !Number.isFinite(escrow.coins)) return;

  if (escrow.status === 'pending') {
    const owned = new Set(inventory.map(item => item.uid));
    escrow.items.forEach(item => { const copy = normalizedItem(item); if (copy && !owned.has(copy.uid)) { inventory.push(copy); owned.add(copy.uid); } });
    coins = fromCents(cents(coins) + cents(escrow.coins));
    saveInventory(); updateCoins();
  }
  localStorage.removeItem(CHAMPION_ESCROW_KEY);
}

function setupChampion() {
  const input = $('champion-coin-input');
  if (input) input.addEventListener('keydown', event => { if (event.key === 'Enter') addChampionCoins(); });
  $('champion-add-coins')?.addEventListener('click',addChampionCoins);
  $('champion-start-btn')?.addEventListener('click',startChampionBattle);
  $('champion-close-result')?.addEventListener('click',resetChampion);
  $('champion-refresh-inventory')?.addEventListener('click',refreshChampionInventory);
  renderChampionItemList(); updateChampionWagerDisplay(); updateChampionHP();
}
function refreshChampionInventory() {
  Champion.selectedItems = Champion.selectedItems.filter(uid => availableChampionItem(championItem(uid)));
  renderChampionItemList(); updateChampionWagerDisplay();
}
function renderChampionItemList() {
  const box = $('champion-item-list'); if (!box) return;
  const frag = document.createDocumentFragment();
  const items = inventory.filter(availableChampionItem);
  if (!items.length) frag.appendChild(createElement('div','empty-small','No unlocked items available.'));
  items.forEach(item => {
    const chosen = Champion.selectedItems.includes(item.uid);
    const row = createElement('button',`champion-wager-item ${qualityClass(item.rarity)} ${chosen ? 'selected':''}`); row.type = 'button';
    row.disabled = Champion.battleRunning && !(Survival.active&&!Survival.human&&!Survival.fighting);
    row.setAttribute('aria-pressed',String(chosen)); row.appendChild(itemImage(item));
    const copy = createElement('div','champion-wager-item-info');
    copy.append(createElement('span','',item.name),createElement('small','',`${money(item.price)} ⛃`));
    row.append(copy,createElement('div','champion-item-check',chosen?'✓':'+'));
    row.onclick = () => toggleChampionItem(item.uid); frag.appendChild(row);
  }); box.replaceChildren(frag);
}
function toggleChampionItem(uid) {
  if ((Champion.battleRunning && !(Survival.active&&!Survival.human&&!Survival.fighting)) || !availableChampionItem(championItem(uid))) return;
  if (Champion.selectedItems.includes(uid)) Champion.selectedItems = Champion.selectedItems.filter(id => id !== uid);
  else Champion.selectedItems.push(uid);
  renderChampionItemList(); updateChampionWagerDisplay();
}
async function addChampionCoins() {
  if (Champion.battleRunning) return;
  const input = $('champion-coin-input'); if (!input) return;
  const amount = Number(input.value);
  if (!Number.isFinite(amount) || cents(amount) <= 0 || cents(amount) > cents(coins)) return siteAlert(`Enter a virtual coin amount between 0.01 and ${money(coins)}.`);
  Champion.coinWager = fromCents(cents(amount)); input.value = ''; updateChampionWagerDisplay();
}
function calculatePlayerWager() {
  const items = Champion.selectedItems.map(championItem).filter(availableChampionItem);
  return fromCents(cents(Champion.coinWager) + items.reduce((n,item) => n+cents(item.price),0));
}
function updateChampionWagerDisplay() {
  const total = calculatePlayerWager();
  if ($('champion-wager-value')) $('champion-wager-value').textContent = `${money(total)} ⛃`;
  const box = $('champion-selected-items'); if (!box) return;
  const frag = document.createDocumentFragment();
  if (Champion.coinWager > 0) {
    const row = createElement('div','champion-selected-entry');
    row.append(createElement('span','',`🪙 ${money(Champion.coinWager)} coins`));
    const remove = createElement('button','','×'); remove.type = 'button'; remove.title = 'Remove coin wager';
    remove.onclick = () => { Champion.coinWager = 0; updateChampionWagerDisplay(); }; row.appendChild(remove); frag.appendChild(row);
  }
  Champion.selectedItems.forEach(uid => {
    const item = championItem(uid); if (!availableChampionItem(item)) return;
    const row = createElement('div','champion-selected-entry');
    row.append(itemImage(item),createElement('span','',`${item.name} · ${money(item.price)} ⛃`));
    const remove = createElement('button','','×'); remove.type = 'button'; remove.title = 'Remove wager item';
    remove.onclick = () => toggleChampionItem(uid); row.appendChild(remove); frag.appendChild(row);
  });
  if (!frag.childNodes.length) frag.appendChild(createElement('div','empty-small','No wager selected.'));
  box.replaceChildren(frag);
}


function getChampionItemPool() {
  return cases.flatMap(gameCase => gameCase.items.filter(item => Number.isFinite(item.price) && item.price > 0).map(item => ({ ...item })));
}
function createBotWager(playerWager) {
  const pool = getChampionItemPool();
  const multiplier = BOT_MIN_MULTIPLIER + Math.random() * (BOT_MAX_MULTIPLIER-BOT_MIN_MULTIPLIER);
  const targetCents = Math.max(1,Math.round(cents(playerWager)*multiplier));
  const fits = pool.filter(item => cents(item.price) <= targetCents).sort((a,b)=>b.price-a.price);
  if (!fits.length) return { coins:fromCents(targetCents),items:[],total:fromCents(targetCents) };
  let best = [], bestScore = -Infinity, bestTotal = 0;
  for (let attempt=0;attempt<BOT_ITEM_SEARCH_ATTEMPTS;attempt++) {
    let total=0; const candidate=[]; const used = new Set();
    const shuffled = fits.map(item => ({item, key:Math.random() / Math.pow(Math.max(.01,item.price),BOT_EXPENSIVE_ITEM_BIAS)})).sort((a,b)=>a.key-b.key);
    for (const {item} of shuffled) {
      if (candidate.length >= BOT_MAX_ITEMS) break;
      const key = `${item.name}|${item.image}|${item.price}`;
      if (used.has(key) || total+cents(item.price)>targetCents) continue;
      if (Math.random() < .60 || candidate.length===0) {
        candidate.push({...item}); total += cents(item.price); used.add(key);
      }
      if (targetCents-total<=1) break;
    }
    const largest = fits.find(item => cents(item.price)<=targetCents-total && !used.has(`${item.name}|${item.image}|${item.price}`));
    if (largest && candidate.length<BOT_MAX_ITEMS) { candidate.push({...largest}); total += cents(largest.price); }
    const average = candidate.length ? total/candidate.length : 0;
    const score = -(targetCents-total)*2 - candidate.length*900 + average*.3 + Math.random()*75;
    if (score > bestScore) { bestScore=score;best=candidate;bestTotal=total; }
    if (targetCents-total<=1 && candidate.length<=2) break;
  }

  const botCoins = fromCents(Math.max(0,targetCents-bestTotal));
  return { coins:botCoins,items:best,total:fromCents(bestTotal+cents(botCoins)) };
}
function displayBotWager(wager) {
  const box = $('champion-bot-items'); if (!box) return;
  $('champion-bot-preview').hidden = false;
  $('champion-bot-value').textContent = `${money(wager.total)} ⛃`;
  const heading=$('champion-bot-preview')?.querySelector('h4'); if(heading)heading.textContent=`🐟 ${Champion.botName.toUpperCase()}'S WAGER`;
  const frag = document.createDocumentFragment();
  if (wager.coins>0) frag.appendChild(createElement('div','champion-bot-entry',`🪙 ${money(wager.coins)} virtual coins`));
  wager.items.sort((a,b)=>b.price-a.price).forEach(item => {
    const row = createElement('div',`champion-bot-entry ${qualityClass(item.rarity)}`);
    row.append(itemImage(item),createElement('span','',item.name),createElement('small','',`${money(item.price)} ⛃`)); frag.appendChild(row);
  }); box.replaceChildren(frag);
}
function startChampionBattle() {
  if(typeof CaseBattle!=='undefined'&&CaseBattle.running)return siteAlert('Finish Case Battle before challenging the arena.');
  if (Champion.battleRunning) return;
  Champion.selectedItems = Champion.selectedItems.filter(uid => availableChampionItem(championItem(uid)));
  const wager = calculatePlayerWager();
  if (cents(wager)<=0) return siteAlert('Select some coins or at least one unlocked item.');
  if (cents(Champion.coinWager)>cents(coins)) return siteAlert('You do not have enough coins for this wager.');
  Champion.botName=getRandomAquaticBot(Champion.botName).name;
  const bot = createBotWager(wager);
  if (!bot.total) return siteAlert(`${Champion.botName} could not assemble a valid wager.`);
  Champion.playerWagerItems = Champion.selectedItems.map(uid => ({...championItem(uid)}));
  Champion.playerWagerCoins = Champion.coinWager;
  Champion.totalPlayerWager = wager; Champion.totalBotWager = bot.total;
  Champion.botItems = bot.items.map(item => ({...item})); Champion.botCoins = bot.coins;
  Champion.payoutComplete = false;

  localStorage.setItem(CHAMPION_ESCROW_KEY,JSON.stringify({status:'pending',coins:Champion.playerWagerCoins,items:Champion.playerWagerItems}));
  const selected = new Set(Champion.selectedItems);
  coins = fromCents(cents(coins)-cents(Champion.coinWager));
  inventory = inventory.filter(item => !selected.has(item.uid));
  Champion.selectedItems=[]; Champion.coinWager=0;
  saveInventory(); updateCoins(); refreshEconomy();
  displayBotWager(bot); beginChampionBattle();
}
function renderChampionBattleStake(side,items,coinTotal){
  const box=$(`champion-${side}-battle-items`);
  if(!box)return;
  const frag=document.createDocumentFragment();
  if(coinTotal>0){
    const coinsCard=createElement('div','arena-stake-item arena-stake-coins');
    coinsCard.append(createElement('span','arena-coin-icon','⛃'),createElement('strong','',`${money(coinTotal)} coins`));
    frag.appendChild(coinsCard);
  }
  items.forEach(item=>{
    const card=createElement('div',`arena-stake-item ${qualityClass(item.rarity)}`);
    card.appendChild(itemImage(item));
    card.append(createElement('span','arena-stake-item-name',item.name),createElement('strong','arena-stake-item-value',`⛃ ${money(item.price)}`));
    card.title=`${item.name} · ⛃ ${money(item.price)}`;
    frag.appendChild(card);
  });
  if(!frag.childNodes.length)frag.appendChild(createElement('div','duel-empty','No items or coins wagered'));
  box.replaceChildren(frag);
  const count=$(`champion-${side}-stake-count`);
  if(count)count.textContent=`${items.length} ITEMS${coinTotal>0?' + COINS':''}`;
}

// Select the winner exactly once, proportional to wager value. Health and
// damage are a presentation of that result, not a second random contest.
function weightedFight(aValue,bValue,aHP,bHP,r){
 if(!(aValue>0&&bValue>0&&Number.isFinite(aValue+bValue)))throw new Error('Invalid Champion wager');
 const winner=r()<aValue/(aValue+bValue)?0:1, max=[aHP,bHP];
 // Prefer natural fights with original attack distributions. Reject only
 // animation candidates, never the outcome. Bounded for extreme HP ratios.
 for(let attempt=0;attempt<48;attempt++){
  const h=max.slice(),frames=[h.slice()],events=[];let side=r()<.5?0:1;
  for(let n=0;n<32&&h[0]>0&&h[1]>0;n++){
   const roll=r(),kind=roll<.1?'miss':roll<.15?'crit':roll<.35?'mini-crit':'',damage=kind==='miss'?0:Math.floor((1+Math.floor(r()*60))*(kind==='crit'?3:kind==='mini-crit'?1.33:1));
   h[1-side]=Math.max(0,h[1-side]-damage);events.push({side,damage,kind});frames.push(h.slice());side=1-side;
  }
  if(h[winner]>0&&h[1-winner]===0)return {winner,events,frames,max};
 }
 // Rare fallback: create varied alternating damage budgets and a final
 // lethal hit. The survivor can finish at low or high health; no fixed 1 HP.
 const first=r()<.5?0:1, count=6+Math.floor(r()*8), turns=[];
 for(let n=0;n<count;n++)turns.push((first+n)%2);if(turns[turns.length-1]!==winner)turns.push(winner);
 const h=max.slice(),frames=[h.slice()],events=[],damageBySide=[[],[]];
 for(let side=0;side<2;side++){
  const ownTurns=turns.map((x,i)=>x===side?i:-1).filter(i=>i>=0),target=max[1-side];
  const budget=side===winner?target:Math.min(target-1,Math.round(target*(.12+r()*.86)));
  const rolls=ownTurns.map((i,k)=>{const z=r(),kind=z<.1?'miss':z<.15?'crit':z<.35?'mini-crit':'';return {kind,weight:kind==='miss'?0:(.15+r())*(kind==='crit'?3:kind==='mini-crit'?1.33:1)};});
  // A lethal final attack must be nonzero. Ensure a positive weight on the
  // last turn if all rolls miss (or for the chosen winner).
  const last=rolls.length-1;if(side===winner||!rolls.some(x=>x.weight>0)){if(!rolls[last].weight)rolls[last]={kind:'',weight:.5+r()};}
  let remaining=budget,weights=rolls.reduce((s,x)=>s+x.weight,0);
  for(let k=0;k<rolls.length;k++){const x=rolls[k];let d=k===last?remaining:x.weight?Math.floor(remaining*x.weight/weights):0;if(side===winner&&k<last)d=Math.min(d,Math.max(0,remaining-1));remaining-=d;weights-=x.weight;damageBySide[side].push({side,damage:d,kind:d?x.kind==='miss'?'':x.kind:'miss'});}
 }
 for(const side of turns){const e=damageBySide[side].shift();h[1-side]=Math.max(0,h[1-side]-e.damage);events.push(e);frames.push(h.slice());}
 return {winner,events,frames,max};
}

function beginChampionBattle() {
  Champion.battleRunning = true;
  Champion.playerHP=Champion.playerMax||CHAMPION_MAX_HP; Champion.botHP=Champion.botMax||CHAMPION_MAX_HP;
  Champion.fightPlan=weightedFight(Champion.totalPlayerWager,Champion.totalBotWager,Champion.playerHP,Champion.botHP,Math.random); Champion.fightIndex=0; Champion.turn=Champion.fightPlan.events[0].side===0?'player':'bot'; Champion.round=1;
  $('champion-menu').hidden = true; $('champion-battle').hidden = false; $('champion-result').hidden = true;
  $('champion-battle-player-stake').textContent = `${money(Champion.totalPlayerWager)} ⛃`;
  $('champion-battle-bot-stake').textContent = `${money(Champion.totalBotWager)} ⛃`;
  if($('champion-arena-bot-name')) $('champion-arena-bot-name').textContent=Champion.botName.toUpperCase();
  if($('champion-arena-bot-tag')) $('champion-arena-bot-tag').textContent=Champion.botName.toUpperCase();
  renderChampionBattleStake('player',Champion.playerWagerItems,Champion.playerWagerCoins);
  renderChampionBattleStake('bot',Champion.botItems,Champion.botCoins);
  clearChampionBattleLog(); updateChampionHP(); updateChampionStatus();
  addChampionLog('⚔️ The battle begins!');
  addChampionLog(`Win chances: ${Survival.name} ${(100*Champion.totalPlayerWager/(Champion.totalPlayerWager+Champion.totalBotWager)).toFixed(2)}% · ${Champion.botName} ${(100*Champion.totalBotWager/(Champion.totalPlayerWager+Champion.totalBotWager)).toFixed(2)}%`);
  addChampionLog(`Your wager: ${money(Champion.totalPlayerWager)} ⛃ · ${Champion.botName} wager: ${money(Champion.totalBotWager)} ⛃`);
  Champion.battleTimer = setTimeout(championTurn,850);
}
function championTurn() {
  if (!Champion.battleRunning) return;
  if (Champion.playerHP<=0 || Champion.botHP<=0) return finishChampionBattle();
  championAttack(Champion.turn);
}
function championAttack(attacker) {
  if (!Champion.battleRunning) return;
  const weapon = randomArrayItem(CHAMPION_WEAPONS);
  const attackerName = attacker==='player' ? `${Survival.emoji} ${Survival.name}`:`${Champion.rivalEmoji||"🐟"} ${Champion.botName}`;
  const defenderName = attacker==='player' ? Champion.botName:Survival.name;
  const event=Champion.fightPlan.events[Champion.fightIndex++];
  if(!event)throw new Error('Champion animation exhausted');
  const damage=event.damage,crit=event.kind==='crit',mini=event.kind==='mini-crit';
  if(event.kind==='miss'){addChampionLog(`${attackerName} tries ${weapon}, but ${randomArrayItem(CHAMPION_MISS_PHRASES)}`,'miss');return finishTurn(attacker);}
  if (attacker==='player') Champion.botHP = Math.max(0,Champion.botHP-damage);
  else Champion.playerHP = Math.max(0,Champion.playerHP-damage);
  updateChampionHP();
  if (crit) addChampionLog(`${attackerName}: ${randomArrayItem(CHAMPION_CRIT_PHRASES)}`,'crit');
  else if (mini) addChampionLog(`${attackerName}: ${randomArrayItem(CHAMPION_MINI_CRIT_PHRASES)}`,'mini-crit');
  addChampionLog(`${attackerName} uses ${weapon} and ${getChampionDamagePhrase(weapon)} ${damage} damage to ${defenderName}!`);
  if (Champion.botHP<=0 || Champion.playerHP<=0) Champion.battleTimer = setTimeout(finishChampionBattle,900);
  else finishTurn(attacker);
}
function finishTurn(attacker) {
  if (!Champion.battleRunning) return;
  Champion.turn = attacker==='player' ? 'bot':'player';
  if (attacker==='bot') Champion.round++;
  updateChampionStatus();
  Champion.battleTimer = setTimeout(championTurn,CHAMPION_TURN_DELAY);
}
function updateChampionStatus() {
  if ($('champion-battle-status')) $('champion-battle-status').textContent = `${Champion.turn==='player'?'🏆 Your turn':`🐟 ${Champion.botName}'s turn`} — Round ${Champion.round}`;
}
function updateChampionHP() {
  const circumference=2*Math.PI*76;
  [['player',Champion.playerHP],['bot',Champion.botHP]].forEach(([side,hp])=>{
    const max=Champion[side+"Max"]||CHAMPION_MAX_HP;
    const value=Math.min(max,Math.max(0,hp));
    const blocks=Math.round(value/max*CHAMPION_HP_BAR_LENGTH);
    const bar=$(`champion-${side}-hp-bar`);
    if(bar)bar.textContent='█'.repeat(blocks)+'░'.repeat(CHAMPION_HP_BAR_LENGTH-blocks);
    const text=$(`champion-${side}-hp-text`);
    if(text)text.textContent=`${value} / ${max} HP`;
    const ring=$(`champion-${side}-ring`);
    if(ring){
      ring.style.strokeDasharray=String(circumference);
      ring.style.strokeDashoffset=String(circumference*(1-value/max));
    }
  });
}
function clearChampionBattleLog() { $('champion-battle-log')?.replaceChildren(); }
function addChampionLog(message,type='') {
  const box = $('champion-battle-log'); if (!box) return;
  const row = createElement('div',`champion-log-entry ${type}`,message);
  box.appendChild(row);
  while (box.children.length>MAX_BATTLE_LOG_ENTRIES) box.firstElementChild.remove();
  box.scrollTop = box.scrollHeight;
}
function finishChampionBattle() {
  if (!Champion.battleRunning) return;
  Champion.battleRunning=false; clearTimeout(Champion.battleTimer); Champion.battleTimer=null;
  if (Champion.playerHP>0 && Champion.botHP<=0) finishChampionWin();
  else finishChampionLoss();
}
function returnPlayerWager() {
  if (Champion.playerWagerCoins>0) coins = fromCents(cents(coins)+cents(Champion.playerWagerCoins));
  Champion.playerWagerItems.forEach(item => inventory.push(normalizedItem({...item})));
}
function giveBotWinnings() {
  if (Champion.botCoins>0) coins = fromCents(cents(coins)+cents(Champion.botCoins));
  Champion.botItems.forEach(item => inventory.push(normalizedItem(item)));
}
function saveChampionPayout() { refreshEconomy(); }
function buildWinningsHTML() {
  const box = document.createDocumentFragment();
  const row = (prefix,label,item) => {
    const div=createElement('div','champion-winning-entry');
    div.appendChild(createElement('span','',prefix));
    if (item) div.appendChild(itemImage(item));
    const text=createElement('span','',label);
    if (item) text.appendChild(createElement('small','',`${money(item.price)} ⛃`));
    div.appendChild(text); box.appendChild(div);
  };
  if (Champion.playerWagerCoins>0) row('↩',`Your ${money(Champion.playerWagerCoins)} coins returned`);
  Champion.playerWagerItems.forEach(item => row('↩',`Returned: ${item.name}`,item));
  if (Champion.botCoins>0) row('🪙',`${Champion.botName}'s ${money(Champion.botCoins)} coins won`);
  Champion.botItems.forEach(item => row('🎁',`Won: ${item.name}`,item));
  return box;
}
function finishChampionWin() {
  if (Champion.payoutComplete) return;
  Champion.payoutComplete=true;
  returnPlayerWager(); giveBotWinnings();

  saveChampionPayout(); localStorage.removeItem(CHAMPION_ESCROW_KEY);
  awardSpendXP(Champion.totalPlayerWager,'champion');
  recordWin('Champion',{prizeItems:Champion.botItems,prizeCoins:Champion.botCoins,totalValue:Champion.totalBotWager});
  addChampionLog(`🏆 VICTORY! You won ${Champion.botName}'s ${money(Champion.totalBotWager)} ⛃ wager.`,'crit');
  $('champion-result-title').textContent='🏆 VICTORY!'; $('champion-result-title').classList.remove('loss');
  $('champion-result-message').textContent=`${Champion.botName} has been defeated! Your own wager was returned, plus the bot's prizes.`;
  $('champion-result-winnings').replaceChildren(buildWinningsHTML());
  $('champion-result').hidden=false;
}
function finishChampionLoss() {
  if (Champion.payoutComplete) return;
  Champion.payoutComplete=true;
  localStorage.removeItem(CHAMPION_ESCROW_KEY);
  awardSpendXP(Champion.totalPlayerWager,'champion');
  addChampionLog(`☠ DEFEAT! ${Champion.botName} claimed your ${money(Champion.totalPlayerWager)} ⛃ wager.`,'miss');
  $('champion-result-title').textContent='☠ DEFEAT'; $('champion-result-title').classList.add('loss');
  $('champion-result-message').textContent=`${Champion.botName} secured the victory. Better luck next duel.`;
  $('champion-result-winnings').replaceChildren(createElement('div','champion-winning-entry',`You lost ${money(Champion.totalPlayerWager)} ⛃ in virtual coins and items.`));
  $('champion-result').hidden=false;
}
function resetChampion() {
  clearTimeout(Champion.battleTimer);
  Object.assign(Champion, {coinWager:0,selectedItems:[],playerWagerItems:[],playerWagerCoins:0,botItems:[],botCoins:0,totalPlayerWager:0,totalBotWager:0,battleRunning:false,playerHP:CHAMPION_MAX_HP,botHP:CHAMPION_MAX_HP,botName:'FishBot',turn:'player',round:1,battleTimer:null,payoutComplete:false});
  $('champion-menu').hidden=false; $('champion-battle').hidden=true; $('champion-result').hidden=true;
  const heading=$('champion-bot-preview')?.querySelector('h4');if(heading)heading.textContent=`🐟 RIVAL'S WAGER`;
  $('champion-bot-preview').hidden=true;
  renderChampionItemList(); updateChampionWagerDisplay(); updateChampionHP(); updateChampionStatus();
}



// Guest-only survival arena. Account games remain blocked by economy-core.
const Survival={emoji:"🏆",active:false, fighting:false, name:'YOU', human:true, pool:[], deadline:0, arrival:0, windowEnd:0, tick:null};
const survivalSigned=()=>!!window.TF2GRAND_ACCOUNT?.getSession();
const poolValue=items=>fromCents(items.reduce((n,i)=>n+cents(i.price),0));
function scheduleChampionWindow(start){
 Survival.windowEnd=start+20000;
 Survival.arrival=Math.random()<.40?start+Math.floor(Math.random()*20000):Infinity;
}
function survivalDisplay(){
 const core=$("champion-battle").querySelector(".arena-player .arena-hp-core"); if(core){core.replaceChildren(document.createTextNode(Survival.emoji),createElement("small","",Survival.name));}
 const menu=$("champion-menu"); const canChallenge=!Survival.human&&!Survival.fighting; menu.hidden=!canChallenge; $("champion-start-btn").textContent=canChallenge?"CHALLENGE THE CHAMPION":"CLAIM THE THRONE";
 const left=Math.max(0,Math.ceil((Survival.deadline-Date.now())/1000));
 $('champion-survival-clock').textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')} · ${Survival.name} · ⛃ ${money(poolValue(Survival.pool))}`;
 const rivalCore=$("champion-battle").querySelector(".arena-bot .arena-hp-core"); if(rivalCore)rivalCore.replaceChildren(document.createTextNode(Survival.fighting?(Champion.rivalEmoji||"🐟"):"⚔"),createElement("small","",Survival.fighting?Champion.botName:"CHALLENGER"));
 const title=$('champion-battle').querySelector('.arena-player h3'); if(title)title.textContent=Survival.name;
}
function survivalWait(){
 Survival.fighting=false; Champion.playerMax=100; Champion.botMax=100; Champion.playerHP=100; Champion.botHP=100;
 Champion.playerWagerItems=Survival.pool; Champion.totalPlayerWager=poolValue(Survival.pool);
 $('champion-battle-player-stake').textContent=money(Champion.totalPlayerWager)+' ⛃';
 $('champion-battle-bot-stake').textContent='—'; $('champion-arena-bot-name').textContent='AWAITING CHALLENGER';
 renderChampionBattleStake('player',Survival.pool,0); renderChampionBattleStake('bot',[],0); updateChampionHP();
 $('champion-battle-status').textContent='Defending the throne'; survivalDisplay(); refreshChampionInventory();
}
function survivalBot(){
 const value=cents(poolValue(Survival.pool)); const min=Math.ceil(value*.30), max=Math.floor(value*1.8);
 const target=Math.max(min,Math.floor(value*(.30+Math.random()*1.5)));
 const catalog=getChampionItemPool().filter(i=>!isPureItem(i)&&cents(i.price)>0&&cents(i.price)<=max);
 let total=0, items=[];
 for(let n=0;n<100&&total<min;n++){
  const fits=catalog.filter(i=>cents(i.price)<=target-total); if(!fits.length)break;
  const item=randomArrayItem(fits); items.push(normalizedItem({...item,uid:makeItemId(),favorite:false})); total+=cents(item.price);
 }
 if(total<min){const fallback=catalog.filter(i=>cents(i.price)>=min);if(!fallback.length)return null;items=[normalizedItem({...randomArrayItem(fallback),uid:makeItemId(),favorite:false})];}
 return {items,coins:0,total:poolValue(items)};
}
function survivalTick(){
 if(!Survival.active||survivalSigned())return;
 survivalDisplay(); if(Survival.fighting)return;
 const now=Date.now(); if(now>=Survival.deadline)return survivalFinish();
 if(now>=Survival.arrival){Survival.arrival=Infinity;const bot=survivalBot();if(bot){
  const rivals=AQUATIC_BOTS.filter(x=>x.name!==Survival.name&&(window.TF2BotLedger?.worth(x.name)??Infinity)>=bot.total);if(!rivals.length)return;const rival=randomArrayItem(rivals);window.TF2BotLedger?.wager(rival.name,bot.total);Survival.fighting=true; Champion.botName=rival.name; Champion.rivalEmoji=rival.emoji||"🐟"; Champion.rivalHuman=false; Champion.botItems=bot.items; Champion.botCoins=0; Champion.totalBotWager=bot.total;
  const a=poolValue(Survival.pool),b=bot.total; Champion.playerMax=a>b?Math.round(100*(1+.1*a/b)):100; Champion.botMax=b>a?Math.round(100*(1+.1*b/a)):100;
  beginChampionBattle(); survivalDisplay(); return;
 }}
 if(now>=Survival.windowEnd)scheduleChampionWindow(now);
}
startChampionBattle=function(){
 if(survivalSigned())return;
 if(Survival.active){
  if(Survival.human||Survival.fighting||Date.now()>=Survival.deadline)return;
  const items=Champion.selectedItems.map(championItem).filter(availableChampionItem); if(!items.length||poolValue(items)<=0)return siteAlert('Select unlocked items.');
  const ids=new Set(items.map(i=>i.uid)); inventory=inventory.filter(i=>!ids.has(i.uid)); Champion.selectedItems=[];
  Survival.fighting=true; Champion.rivalHuman=true; Champion.rivalEmoji='🏆'; Champion.botName='YOU'; Champion.botItems=items; Champion.botCoins=0; Champion.totalBotWager=poolValue(items);
  const a=poolValue(Survival.pool),b=Champion.totalBotWager; Champion.playerMax=a>b?Math.round(100*(1+.1*a/b)):100; Champion.botMax=b>a?Math.round(100*(1+.1*b/a)):100;
  refreshEconomy(); awardSpendXP(b,'champion'); beginChampionBattle(); survivalDisplay(); return;
 }
 if(Champion.battleRunning)return;
 if(typeof CaseBattle!=='undefined'&&CaseBattle.running)return siteAlert('Finish Case Battle first.');
 const items=Champion.selectedItems.map(championItem).filter(availableChampionItem); if(!items.length||poolValue(items)<=0)return siteAlert('Select unlocked items.');
 const ids=new Set(items.map(i=>i.uid));
 // An interrupted guest run forfeits the stake rather than allowing reload refunds.
 localStorage.setItem(CHAMPION_ESCROW_KEY,JSON.stringify({status:'survival',items,coins:0}));
 inventory=inventory.filter(i=>!ids.has(i.uid)); Champion.selectedItems=[]; Champion.coinWager=0;
 Object.assign(Survival,{active:true,fighting:false,name:'YOU',emoji:'🏆',human:true,pool:items,deadline:Date.now()+180000}); Champion.battleRunning=true;
 refreshEconomy(); awardSpendXP(poolValue(items),'champion');
 $('champion-menu').hidden=true; $('champion-battle').hidden=false; $('champion-result').hidden=true;
 clearChampionBattleLog(); scheduleChampionWindow(Date.now()); survivalWait(); Survival.tick=setInterval(survivalTick,250);
};
finishChampionBattle=function(){
 if(!Survival.active||!Survival.fighting)return;
 clearTimeout(Champion.battleTimer); Champion.battleTimer=null;
 Survival.pool=Survival.pool.concat(Champion.botItems);
 if(Champion.playerHP<=0){Survival.name=Champion.botName; Survival.human=!!Champion.rivalHuman; Survival.emoji=Champion.rivalEmoji||"🐟"; Survival.deadline=Date.now()+180000; scheduleChampionWindow(Date.now()); addChampionLog(`${Survival.name} takes the throne.`);}
 else addChampionLog(`${Survival.name} defended the throne.`);
 survivalWait(); refreshChampionInventory(); survivalTick();
};
function survivalFinish(){
 if(!Survival.active)return; Survival.active=false; clearInterval(Survival.tick); Champion.battleRunning=false;
 const fee=window.TF2GRAND_ITEM_FEE.plan(Survival.pool.map(i=>cents(i.price))), withheld=new Set(fee.indices), awarded=Survival.pool.filter((_,i)=>!withheld.has(i));
 if(Survival.human){inventory.push(...awarded); refreshEconomy(); recordWin('Champion',{prizeItems:awarded,prizeCoins:0,totalValue:poolValue(awarded)});}
 if(!Survival.human)window.TF2BotLedger?.payout(Survival.name,fee.net/100);
 localStorage.removeItem(CHAMPION_ESCROW_KEY);
 $('champion-result-title').textContent=Survival.human?'VICTORY':'BOT VICTORY';
 $('champion-result-message').textContent=`${Survival.name} survived three minutes and claimed ⛃ ${money(fee.net/100)} in items (fee: ⛃ ${money(fee.fee/100)}).`;
 $('champion-result-winnings').replaceChildren(); $('champion-result').hidden=false;
}
window.addEventListener('tf2grand:accountchange',()=>{if(Survival.active&&survivalSigned()){clearInterval(Survival.tick);clearTimeout(Champion.battleTimer);Survival.active=false;localStorage.removeItem(CHAMPION_ESCROW_KEY);resetChampion();}});
document.addEventListener('DOMContentLoaded',setupChampion);
