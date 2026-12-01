/* TF2GRAND Item Wheel — local, virtual items only. Load before dashboard.js. */
'use strict';
(()=>{
  const el=id=>document.getElementById(id);
  const main=el('top'); if(!main||el('itemwheel-section'))return;
  const bands=[0.01,10,25,50,75,95,110,150,300,1000];
  const weights={low:[.1,.4,1,4,12,56,22,4,.45,.05],medium:[3,5,8,12,18,31,14,6,2.5,.5],high:[8,14,15,18,15,10,9,6,4,1]};
  const colors=['#603e4e','#9b4b54','#b86250','#c18a55','#b49a58','#6b9d76','#438c87','#4f83b5','#8b65bb','#d39848'];
  const fmt=n=>'⛃ '+(n/100).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
  const price=i=>Math.round(Number(i.price)*100);
  const sum=a=>a.reduce((s,i)=>s+price(i),0);
  const section=document.createElement('section');section.id='itemwheel-section';section.className='feature-section panel iw-mode grand-page-off';
  section.innerHTML=`<div class="section-heading"><div><div class="eyebrow">WORMYARD / VIRTUAL ITEMS</div><h2>ITEM WHEEL</h2><p>Stake virtual coins, backpack items, or both. Land on a single item or a bundle.</p></div><span class="game-tag">0.01–1000% TARGETS</span></div>
  <div class="iw-layout"><div class="iw-controls"><h3>YOUR WAGER</h3><label for="iw-coins">Coin wager (optional)</label><input id="iw-coins" type="number" min="0" step="0.01" value="0" inputmode="decimal"><div class="iw-line"><span>Items selected</span><strong id="iw-selected">0</strong></div><div class="iw-line"><span>Total wager</span><strong id="iw-total">⛃ 0.00</strong></div><div class="iw-line"><span>Available coins</span><strong id="iw-wallet">—</strong></div><div class="iw-chips" id="iw-chips"></div><button type="button" class="iw-secondary" id="iw-clear">Clear item selection</button><h3>BOT PARTICIPANTS</h3><label for="iw-bot-count">Bots spinning alongside you</label><select id="iw-bot-count"><option value="0">Solo</option><option value="1">1 bot</option><option value="2" selected>2 bots</option><option value="3">3 bots</option><option value="4">4 bots</option><option value="5">5 bots</option></select><p class="iw-muted">Each bot pays its own equal-value wager and gets an independent result. Your prize is not shared.</p><h3>RISK</h3><div class="iw-risk" role="group" aria-label="Risk"><button data-iw-risk="low" type="button">Low</button><button data-iw-risk="medium" type="button">Medium</button><button data-iw-risk="high" type="button" aria-pressed="true">High</button></div><p id="iw-risk-note" class="iw-muted"></p><button id="iw-spin" type="button" class="cta-btn" disabled>SPIN ITEM WHEEL</button><p id="iw-status" role="status">Select a wager to preview prizes.</p></div>
  <div class="iw-wheel-area"><div class="iw-reel-header"><span>ITEM PRIZE REEL</span><span id="iw-reel-risk">HIGH RISK</span></div><div class="iw-reel-frame" id="iw-reel-frame"><div class="iw-reel-track" id="iw-wheel"></div><div class="iw-reel-marker" aria-hidden="true"></div></div><p class="iw-muted iw-reel-caption">Badge = chance of that prize outcome. × = target wager multiplier. The reel is a preview of the weighted draw, not equal odds per visible card.</p><div class="iw-result" id="iw-result" aria-live="polite">Your spin result appears here.</div></div></div>
  <div class="iw-block"><h3>ROUND PARTICIPANTS</h3><div id="iw-bot-results" class="iw-bot-results"><p class="iw-muted">Bot results appear after a spin.</p></div></div><div class="iw-block"><div class="iw-head"><h3>POTENTIAL PRIZES</h3><span id="iw-return" class="iw-muted"></span></div><p class="iw-muted">Prize outcomes use the listed chances. Targets are percentages of the wager; actual prizes use existing catalog prices and never exceed the target. A target below the cheapest item returns no item. All results consume the wager.</p><div id="iw-prizes" class="iw-prizes"></div></div>
  <div class="iw-block"><div class="iw-head"><h3>SELECT BACKPACK ITEMS</h3><button class="iw-secondary" id="iw-refresh" type="button">Refresh</button></div><p class="iw-muted">Favorites, Pure and items locked by another game cannot be wagered.</p><input id="iw-search" type="search" placeholder="Search eligible items" aria-label="Search eligible items"><div id="iw-inventory" class="iw-inventory"></div><div class="iw-pages"><button type="button" id="iw-prev">Previous</button><span id="iw-page"></span><button type="button" id="iw-next">Next</button></div></div><p class="iw-muted">Free-play simulation only. Browser-generated randomness; no real-money or cash-out functionality.</p>`;
  main.append(section);
  let risk='high',selected=new Set(),page=0,spinning=false,preview=[],previewKey='',pool=[],catalogKey='';
  const pageSize=24;
  const ready=()=>typeof inventory!=='undefined'&&Array.isArray(inventory)&&typeof coins==='number'&&typeof normalizedItem==='function'&&typeof makeItemId==='function'&&typeof saveInventory==='function'&&typeof updateCoins==='function';
  const eligible=i=>i&&price(i)>0&&Number.isSafeInteger(price(i))&&!i.favorite&&!(typeof isPureItem==='function'&&isPureItem(i))&&!(typeof isItemLocked==='function'&&isItemLocked(i));
  function catalog(){
    const c=typeof cases!=='undefined'&&Array.isArray(cases)?cases:[],x=typeof extraItems!=='undefined'&&Array.isArray(extraItems)?extraItems:[];
    const key=c.map(y=>String(y.id)+':'+(y.items||[]).length).join('|')+';'+x.length;
    if(key===catalogKey&&pool.length)return pool;
    const unique=new Map();for(const i of [...c.flatMap(y=>Array.isArray(y.items)?y.items:[]),...x]){
      if(!i||!i.name||!Number.isSafeInteger(price(i))||price(i)<1||(typeof isPureItem==='function'&&isPureItem(i)))continue;
      const k=JSON.stringify([i.name,i.rarity,i.image,price(i),i.paint,i.sheen,i.spell]);if(!unique.has(k))unique.set(k,i);
    }
    pool=[...unique.values()].sort((a,b)=>price(a)-price(b));catalogKey=key;return pool;
  }
  function best(cap,items){let lo=0,hi=items.length;while(lo<hi){let mid=(lo+hi)>>>1;if(price(items[mid])<=cap)lo=mid+1;else hi=mid;}return lo?items[lo-1]:null;}
  function makePrize(cap,items,bundle){
    const one=best(cap,items);if(!one)return [];
    if(!bundle)return [one];
    const out=[];let left=cap;
    // Start with a partial-value item where possible, then fill with up to seven more.
    const first=best(Math.floor(cap*.58),items);if(first){out.push(first);left-=price(first);}
    for(let j=out.length;j<8;j++){const i=best(left,items);if(!i)break;out.push(i);left-=price(i);}
    return sum(out)>=price(one)?out:[one];
  }
  function wager(){
    if(!ready())return null;
    const raw=el('iw-coins').value.trim();const n=raw===''?0:Number(raw),coin=Math.round(n*100);
    if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(coin)||Math.abs(n*100-coin)>0.00001)return null;
    const items=inventory.filter(i=>selected.has(i.uid));if(items.length!==selected.size||items.some(i=>!eligible(i)))return null;
    const total=coin+sum(items);if(!Number.isSafeInteger(total)||total>Math.floor(Number.MAX_SAFE_INTEGER/10))return null;
    return {coin,items,total};
  }
  function thumb(i){const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.width=48;img.height=48;if(typeof itemImage==='function'){const x=itemImage(i);x.loading='lazy';return x;}const src=String(i.image||'').trim();if(src)img.src=src;else img.hidden=true;img.addEventListener('error',()=>{img.hidden=true;},{once:true});return img;}
  function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function itemLine(i){const n=node('div','iw-item');n.append(thumb(i),node('span','',i.name),node('strong','',fmt(price(i))));return n;}
  // The same weighted picker is used for prize settlement and decorative reel samples.
  function weightedPrize(entries, roll=Math.random()*100){
    let end=0;for(const r of entries){end+=r.chance;if(roll<end)return r;}
    return entries[entries.length-1];
  }
  function shuffle(entries){const a=entries.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function reelCard(r){
    const card=node('div','iw-reel-card');card.style.setProperty('--iw-slice',colors[bands.indexOf(r.pct)]||'#7b8490');
    const art=node('div','iw-reel-art');
    if(r.items.length){for(const item of r.items.slice(0,3)){const img=thumb(item);img.loading='eager';art.append(img);}}
    else art.append(node('span','iw-reel-empty','—'));
    art.append(node('span','iw-reel-odds',`${r.chance}%`));
    if(r.items.length>1)art.append(node('span','iw-reel-bundle',`${r.items.length} ITEMS`));
    const name=r.items.length>1?`${r.items[0].name} +${r.items.length-1}`:r.items[0]?.name||'No item';
    card.title=`${r.items.map(i=>i.name).join(', ')||'No item'} | ${r.chance}% outcome chance | ${fmt(r.value)} actual prize`;
    const label=node('div','iw-reel-name',name);
    const meta=node('div','iw-reel-meta');meta.append(node('strong','',`${+(r.pct/100).toFixed(4)}×`),node('span','',fmt(r.value)));
    card.append(art,label,meta);return card;
  }
  function paintWheel(){
    const track=el('iw-wheel');el('iw-reel-risk').textContent=risk.toUpperCase()+' RISK';
    track.style.transition='none';track.style.transform='translate3d(0,0,0)';
    if(!preview.length){track.replaceChildren(node('div','iw-reel-placeholder','SELECT A WAGER TO LOAD PRIZES'));return;}
    // Show each possible outcome once in a fresh random order before the spin.
    track.replaceChildren(...shuffle(preview).map(r=>reelCard(r)));
  }
  function animateReel(result,reduced){
    const track=el('iw-wheel'),frame=el('iw-reel-frame');
    const winnerIndex=36,count=44;
    const entries=Array.from({length:count},()=>weightedPrize(preview));entries[winnerIndex]=result;
    track.style.transition='none';track.style.transform='translate3d(0,0,0)';
    track.replaceChildren(...entries.map(r=>reelCard(r)));
    const winner=track.children[winnerIndex];
    const center=()=>frame.clientWidth/2-winner.offsetLeft-winner.offsetWidth/2;
    void track.offsetWidth;
    track.style.transition=reduced?'none':'transform 4200ms cubic-bezier(.12,.72,.12,1)';
    track.style.transform=`translate3d(${center()}px,0,0)`;
    return ()=>{track.style.transition='none';track.style.transform=`translate3d(${center()}px,0,0)`;winner.classList.add('iw-reel-winner');};
  }
  function buildPreview(force=false){
    if(spinning)return;
    const w=wager(),p=catalog(),key=w?`${risk}|${w.total}|${catalogKey}`:'';
    const valid=w&&w.total>0&&w.coin<=Math.round(coins*100)&&p.length>0;
    el('iw-spin').disabled=!valid;
    if(!valid){preview=[];previewKey='';el('iw-prizes').replaceChildren(node('p','iw-muted',!p.length?'Item catalog is loading or unavailable. Try Refresh once cases load.':!w?'Enter a valid wager and refresh unavailable items.':w.coin>Math.round(coins*100)?'Coin wager exceeds your balance.':'Add coins or items to see the possible prizes.'));el('iw-return').textContent='';if(!el('iw-wheel').querySelector('.iw-reel-winner'))paintWheel();return;}
    if(!force&&key===previewKey&&preview.length)return;
    previewKey=key;preview=bands.map((pct,i)=>{const target=Math.floor(w.total*pct/100+1e-7);const items=makePrize(target,p,i%2===1||i===8);return {pct,chance:weights[risk][i],items,value:sum(items),target};});
    const frag=document.createDocumentFragment();shuffle(preview).forEach(r=>{const i=bands.indexOf(r.pct);const card=node('div','iw-prize');card.style.setProperty('--iw-slice',colors[i]);const head=node('div','iw-prize-head');head.append(node('strong','',`${+(r.pct/100).toFixed(4)}× target`),node('span','',`${r.chance}% chance`));card.append(head,node('b','',fmt(r.value)),node('small','iw-muted',`${(r.value/w.total).toLocaleString(undefined,{maximumFractionDigits:4})}× actual return · ${r.items.length} item${r.items.length===1?'':'s'}`));if(!r.items.length)card.append(node('p','iw-muted','No catalog item fits'));else{r.items.slice(0,3).forEach(i=>card.append(itemLine(i)));if(r.items.length>3)card.append(node('small','iw-muted',`+${r.items.length-3} more: ${r.items.slice(3).map(i=>i.name).join(', ')}`));}frag.append(card);});
    el('iw-prizes').replaceChildren(frag);paintWheel();const expected=preview.reduce((s,r)=>s+r.value*r.chance/100,0);el('iw-return').textContent=`Average catalog return: ${(expected/w.total*100).toFixed(1)}%`;
  }
  function updateWager(){
    if(!ready()||spinning)return;
    const good=new Set(inventory.filter(eligible).map(i=>i.uid));selected=new Set([...selected].filter(id=>good.has(id)));
    const w=wager();el('iw-selected').textContent=String(selected.size);el('iw-total').textContent=w?fmt(w.total):'Invalid';el('iw-wallet').textContent=fmt(Math.round(coins*100));
    const chips=inventory.filter(i=>selected.has(i.uid)).slice(0,4).map(i=>node('span','',i.name));if(selected.size>4)chips.push(node('span','',`+${selected.size-4} items`));el('iw-chips').replaceChildren(...chips);
    buildPreview();
  }
  function renderInventory(){
    if(!ready()||spinning)return;
    const q=el('iw-search').value.trim().toLowerCase(),list=inventory.filter(i=>eligible(i)&&String(i.name).toLowerCase().includes(q)).sort((a,b)=>price(b)-price(a));
    const pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.min(Math.max(0,page),pages-1);const frag=document.createDocumentFragment();
    list.slice(page*pageSize,(page+1)*pageSize).forEach(i=>{const b=node('button','iw-inv-card');b.type='button';b.setAttribute('aria-pressed',String(selected.has(i.uid)));b.append(thumb(i),node('span','',i.name),node('strong','',fmt(price(i))));b.onclick=()=>{if(spinning)return;if(selected.has(i.uid))selected.delete(i.uid);else selected.add(i.uid);b.setAttribute('aria-pressed',String(selected.has(i.uid)));updateWager();};frag.append(b);});
    if(!list.length)frag.append(node('p','iw-muted','No eligible items found.'));el('iw-inventory').replaceChildren(frag);el('iw-page').textContent=`Page ${page+1} of ${pages} · ${list.length} items`;el('iw-prev').disabled=page===0;el('iw-next').disabled=page+1===pages;
  }
  function setRisk(r){if(spinning||!weights[r])return;risk=r;section.querySelectorAll('[data-iw-risk]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.iwRisk===r)));el('iw-risk-note').textContent={low:'Most outcomes cluster near your wager. Large prizes are rare.',medium:'More spread between smaller and larger prizes.',high:'Default. Small returns are more common, with the largest chance of landing on the top-value target.'}[r];previewKey='';el('iw-wheel').replaceChildren();updateWager();}
  function controls(disabled){section.querySelectorAll('button,input,select').forEach(b=>b.disabled=disabled);if(!disabled){renderInventory();updateWager();}}
  function chooseResult(){const roll=Math.random()*100;return {roll,result:weightedPrize(preview,roll)};}
  function botRound(w){const ledger=window.TF2BotLedger,roster=typeof AQUATIC_BOTS!=='undefined'&&Array.isArray(AQUATIC_BOTS)?AQUATIC_BOTS:[],count=Number(el('iw-bot-count').value)||0,out=[];if(!ledger||!count)return out;
    const choices=roster.filter(b=>b&&typeof b.name==='string'&&Number.isFinite(ledger.worth(b.name))&&Math.round(ledger.worth(b.name)*100)>=w.total);
    for(let k=0;k<count&&choices.length;k++){const b=choices.splice(Math.floor(Math.random()*choices.length),1)[0];if(Math.round(ledger.worth(b.name)*100)<w.total)continue;const {result:r}=chooseResult();ledger.wager(b.name,w.total/100);if(r.value>0)ledger.payout(b.name,r.value/100);if(r.value>w.total)window.TF2GrandCollections?.recordBotWin(b.name,'Item Wheel',r.items,r.value/100,`Net ${fmt(r.value-w.total)}`);out.push({name:b.name,emoji:b.emoji||'◉',result:r});}return out;
  }
  function spin(){
    if(spinning||!ready())return;
    if(typeof CaseBattle!=='undefined'&&CaseBattle.running){el('iw-status').textContent='Finish your case battle first.';return;}
    const w=wager();if(!w||w.total<=0||w.coin>Math.round(coins*100)){updateWager();el('iw-status').textContent='Your wager is no longer available.';return;}
    catalog();const key=`${risk}|${w.total}|${catalogKey}`;
    if(key!==previewKey||preview.length!==bands.length){buildPreview(true);el('iw-status').textContent='Preview updated. Check the prizes before spinning.';return;}
    const {result}=chooseResult();const oldTotal=w.total;const won=result.items.map(i=>{const copy={...i,uid:makeItemId(),favorite:false};delete copy.id;delete copy.catalogId;return normalizedItem(copy);});
    // Settle before starting animation: reloading cannot discard an in-flight prize.
    const ids=new Set(w.items.map(i=>i.uid));const oldCoins=coins,oldInv=inventory;
    coins=(Math.round(coins*100)-w.coin)/100;inventory=inventory.filter(i=>!ids.has(i.uid)).concat(won);
    try{saveInventory();updateCoins();}catch(e){coins=oldCoins;inventory=oldInv;try{saveInventory();updateCoins();}catch(_){}el('iw-status').textContent='Save failed. Spin canceled; check browser storage.';console.error(e);return;}
    let botResults=[];try{botResults=botRound(w);}catch(e){console.error('Item Wheel bot round',e);}el('iw-bot-results').replaceChildren(...botResults.map(b=>node('div','iw-bot-entry',`${b.emoji} ${b.name} · spinning…`)));if(!botResults.length)el('iw-bot-results').append(node('p','iw-muted',Number(el('iw-bot-count').value)?'No eligible bots could afford this wager or the bot ledger is unavailable.':'Solo round.'));selected.clear();el('iw-coins').value='0';spinning=true;controls(true);el('iw-status').textContent='Spinning…';el('iw-result').textContent='The prize reel is spinning.';
    try{if(typeof awardSpendXP==='function')awardSpendXP(oldTotal/100,'itemwheel');if(result.value>oldTotal&&typeof recordWin==='function')recordWin('Item Wheel',{prizeItems:won,totalValue:result.value/100});if(typeof refreshEconomy==='function')refreshEconomy();}catch(e){console.error('Item Wheel: saved result; refresh failed',e);}
    const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finishReel=animateReel(result,reduced);
    window.setTimeout(()=>{finishReel();spinning=false;el('iw-status').textContent=`Landed on ${result.pct}% target · ${result.chance}% chance`;const heading=node('strong','',won.length?`${won.length} item${won.length===1?'':'s'} won · ${fmt(result.value)}`:'No item won');const delta=result.value-oldTotal;el('iw-result').replaceChildren(heading,node('p','iw-muted',`Actual return ${(result.value/oldTotal*100).toFixed(2)}% · Net ${delta>=0?'+':'−'}${fmt(Math.abs(delta))}`),...won.map(itemLine));if(botResults.length)el('iw-bot-results').replaceChildren(...botResults.map(b=>{const r=b.result,box=node('div','iw-bot-entry');box.append(node('strong','',`${b.emoji} ${b.name}`),node('span','iw-muted',`${fmt(w.total)} wager · ${(r.value/oldTotal).toFixed(4)}× actual return`),node('b','',fmt(r.value)),...r.items.slice(0,3).map(itemLine));if(r.items.length>3)box.append(node('small','iw-muted',`+${r.items.length-3} items`));return box}));controls(false);},reduced?0:4250);
  }
  function open(){if(location.hash!=='#itemwheel-section')return;section.classList.remove('grand-page-off');if(!spinning){renderInventory();updateWager();}}
  function addNavigation(){
    const nav=document.querySelector('.grand-sidebar'),tiles=document.querySelector('.home-tiles');
    if(nav&&!nav.querySelector('[data-page="itemwheel-section"]')){const a=node('a','grand-game-link');a.href='#itemwheel-section';a.dataset.page='itemwheel-section';a.style.setProperty('--link-accent','#ba9b66');a.append(node('span','','◈'),document.createTextNode('Item Wheel'));if(location.hash==='#itemwheel-section')a.classList.add('current');nav.append(a);}
    if(tiles&&!tiles.querySelector('a[href="#itemwheel-section"]')){const a=node('a');a.href='#itemwheel-section';a.style.setProperty('--tile','#ba9b66');a.append(node('span','tile-art','◈'),node('strong','','Item Wheel'));tiles.append(a);}
    if(!nav){const a=node('a','secondary-link','ITEM WHEEL');a.href='#itemwheel-section';(document.querySelector('.nav-links')||main).append(a);}
    open();
  }
  section.querySelectorAll('[data-iw-risk]').forEach(b=>b.onclick=()=>setRisk(b.dataset.iwRisk));
  el('iw-coins').addEventListener('input',updateWager);el('iw-search').addEventListener('input',()=>{page=0;renderInventory();});el('iw-clear').onclick=()=>{selected.clear();renderInventory();updateWager();};el('iw-refresh').onclick=()=>{renderInventory();updateWager();};el('iw-prev').onclick=()=>{page--;renderInventory();};el('iw-next').onclick=()=>{page++;renderInventory();};el('iw-spin').onclick=spin;
  // No DOM observers, intervals, or changes to the existing game-tab handler.
  window.addEventListener('hashchange',()=>{if(!document.querySelector('.grand-sidebar')&&location.hash!=='#itemwheel-section')section.classList.add('grand-page-off');open();});
  window.addEventListener('tf2grand:casesloaded',()=>{if(location.hash==='#itemwheel-section'&&!spinning)updateWager();});
  if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',addNavigation,{once:true});else addNavigation();
  // Defer catalog/inventory rendering until the wheel is opened.
  paintWheel();el('iw-risk-note').textContent='Default. Small returns are more common, with the largest chance of the top-value target.';
})();
