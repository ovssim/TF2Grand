'use strict';
(()=>{
  const el=id=>document.getElementById(id);
  const main=el('top'); if(!main||el('itemwheel-section'))return;
  const groups=[[.01,1,4],[7,10,14],[18,25,32],[40,50,60],[67,75,83],[88,95,100],[105,110,125],[135,150,190],[220,300,400],[500,750,1000]];
  const baseWeights={low:[.1,.4,1,4,11,52,26,5,.45,.05],medium:[3,5,7,11,16,30,18,7,2.5,.5],high:[8,13,14,16,14,10,13,7,4,1]};
  const bands=groups.flat();
  const weights=Object.fromEntries(Object.entries(baseWeights).map(([risk,ws])=>[risk,ws.flatMap(w=>{const n=Math.round(w*100),a=Math.floor(n*.3),b=Math.floor(n*.5);return [a/100,b/100,(n-a-b)/100]})]));
  const chanceText=v=>Number(v.toFixed(2))+'%';
  const multiplier=v=>Number(v.toFixed(6))+'×';
  const bandColor=pct=>colors[Math.floor(bands.indexOf(pct)/3)]||'#7b8490';
  const SPIN_MS=7800;
  const colors=['#603e4e','#9b4b54','#b86250','#c18a55','#b49a58','#6b9d76','#438c87','#4f83b5','#8b65bb','#d39848'];
  const fmt=n=>'⛃ '+(n/100).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
  const price=i=>Math.round(Number(i.price)*100);
  const sum=a=>a.reduce((s,i)=>s+price(i),0);
  const section=document.createElement('section');section.id='itemwheel-section';section.className='panel game-mode-panel iw-mode';section.hidden=true;section.dataset.mode='itemwheel';section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby','tab-itemwheel');
  section.innerHTML=`<div class="section-heading"><div><div class="eyebrow">WORMYARD</div><h2>X-Roulette</h2><p>Stake coins, items, or both. Land on a single item or a bundle.</p></div><span class="game-tag">0.01–1000% TARGETS</span></div>
  <div class="iw-layout"><div class="iw-controls"><h3>YOUR WAGER</h3><label for="iw-coins">Coin wager (optional)</label><input id="iw-coins" type="number" min="0" step="0.01" value="0" inputmode="decimal"><div class="iw-line"><span>Items selected</span><strong id="iw-selected">0</strong></div><div class="iw-line"><span>Total wager</span><strong id="iw-total">⛃ 0.00</strong></div><div class="iw-line"><span>Available coins</span><strong id="iw-wallet">—</strong></div><div class="iw-chips" id="iw-chips"></div><button type="button" class="iw-secondary" id="iw-clear">Clear item selection</button><h3>BOT PARTICIPANTS</h3><label for="iw-bot-count">Bots spinning alongside you</label><select id="iw-bot-count"><option value="0">Solo</option><option value="1">1 bot</option><option value="2" selected>2 bots</option><option value="3">3 bots</option><option value="4">4 bots</option><option value="5">5 bots</option></select><p class="iw-muted">Bots receive independent simulated results. Your prize is not shared.</p><h3>RISK</h3><div class="iw-risk" role="group" aria-label="Risk"><button data-iw-risk="low" type="button">Low</button><button data-iw-risk="medium" type="button">Medium</button><button data-iw-risk="high" type="button" aria-pressed="true">High</button></div><p id="iw-risk-note" class="iw-muted"></p><button id="iw-spin" type="button" class="cta-btn" disabled>SPIN ITEM WHEEL</button><p id="iw-status" role="status">Select a wager to preview prizes.</p></div>
  <div class="iw-wheel-area"><div class="iw-reel-header"><span>ITEM PRIZE REEL</span><span id="iw-reel-risk">HIGH RISK</span></div><div class="iw-reel-frame" id="iw-reel-frame"><div class="iw-reel-track" id="iw-wheel"></div><div class="iw-reel-marker" aria-hidden="true"></div></div><p class="iw-muted iw-reel-caption">Badge = chance of that prize outcome. × = actual prize value divided by your wager. The reel is a preview of the weighted draw, not equal odds per visible card.</p><div class="iw-result" id="iw-result" aria-live="polite">Your spin result appears here.</div></div></div>
  <div class="iw-block"><h3>ROUND PARTICIPANTS</h3><div id="iw-bot-results" class="iw-bot-results"><p class="iw-muted">Bot results appear after a spin.</p></div></div><div class="iw-block"><div class="iw-head"><h3>POTENTIAL PRIZES</h3><span id="iw-return" class="iw-muted"></span><button type="button" class="iw-secondary" id="iw-remix">Refresh prize selection</button></div><p class="iw-muted">Prize outcomes use the listed chances. Targets are percentages of the wager; actual prizes use existing catalog prices and never exceed the target. A target below the cheapest item returns no item. All results consume the wager.</p><div id="iw-prizes" class="iw-prizes"></div></div>
  <div class="iw-block"><div class="iw-head"><h3>SELECT BACKPACK ITEMS</h3><button class="iw-secondary" id="iw-refresh" type="button">Refresh</button></div><p class="iw-muted">Favorites, Pure and items locked by another game cannot be wagered.</p><input id="iw-search" type="search" placeholder="Search eligible items" aria-label="Search eligible items"><div id="iw-inventory" class="iw-inventory"></div><div class="iw-pages"><button type="button" id="iw-prev">Previous</button><span id="iw-page"></span><button type="button" id="iw-next">Next</button></div></div><p class="iw-muted">Free-play simulation only. Guest draws run locally; account draws are settled by PocketBase. No real-money or cash-out functionality.</p>`;
  const gameGrid=document.querySelector('#games-section .games-grid'),tabs=document.querySelector('#games-section .mode-switcher');
  if(!gameGrid||!tabs)return;
  gameGrid.append(section);
  const tab=document.createElement('button');tab.type='button';tab.id='tab-itemwheel';tab.className='mode-tab';tab.dataset.gameTab='itemwheel';tab.setAttribute('role','tab');tab.setAttribute('aria-controls',section.id);tab.setAttribute('aria-selected','false');tab.tabIndex=-1;tab.textContent='◈ Item Wheel';tabs.append(tab);
  window.TF2GRAND_WHEEL_BUSY=()=>spinning;
  let risk='high',selected=new Set(),page=0,spinning=false,preview=[],previewKey='',pool=[],catalogKey='';
  const pageSize=24;
  const account=()=>window.TF2GRAND_ACCOUNT?.getSession();
  const wallet=()=>account()?(window.TF2GRAND_ECONOMY?.snapshot()?.wallet?.coinBalanceCents??0):Math.round(coins*100);
  const backpack=()=>account()?(window.TF2GRAND_ECONOMY?.snapshot()?.inventory||[]).map(i=>normalizedItem({...i,uid:i.id})):inventory;
  let quote=null,quoteKey='',quoteSerial=0,quoteLoading=false,wheelToken=null;
  async function wheelApi(body){const s=account();if(!s)throw Error('Sign in first');const r=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/itemwheel',{method:'POST',token:s.token,body});if(account()?.token!==s.token)throw Error('Account changed');return r.quote;}
  function accountKey(w){return JSON.stringify([risk,w.coin,w.items.map(i=>i.uid).sort()]);}
  async function requestQuote(w,force){const key=accountKey(w);if(!force&&quoteLoading&&quoteKey===key)return;if(!force&&quote&&!quote.settled&&quoteKey===key&&Date.now()<quote.expires-3000){preview=quote.preview;el('iw-spin').disabled=false;return;}
    quoteLoading=true;quoteKey=key;quote=null;preview=[];const serial=++quoteSerial;el('iw-spin').disabled=true;el('iw-prizes').replaceChildren(node('p','iw-muted','Building server prize pool…'));paintWheel();
    try{const q=await wheelApi({action:'quote',risk,coin:w.coin,itemIds:w.items.map(i=>i.uid),remix:force===true});if(serial!==quoteSerial||!account())return;quote=q;preview=q.preview;paintPreview(w);el('iw-spin').disabled=false;}
    catch(e){if(serial===quoteSerial){el('iw-status').textContent=e.message;el('iw-prizes').replaceChildren(node('p','iw-muted','No server quote. Refresh prize selection to retry.'));}}
    finally{if(serial===quoteSerial)quoteLoading=false;}
  }
  async function accountSpin(w){if(!quote||quoteLoading||quoteKey!==accountKey(w)||quote.settled||Date.now()>=quote.expires){buildPreview(true);return;}
   const token=account()?.token,oldTotal=w.total;spinning=true;controls(true);el('iw-status').textContent='Settling account wager…';
   try{window.TF2GRAND_REVEAL_UNTIL=Date.now()+SPIN_MS+2000;const q=await wheelApi({action:'spin',id:quote.id,bots:Number(el('iw-bot-count').value)||0});if(account()?.token!==token)return;quote=q;preview=q.preview;const result=q.result,won=q.won;selected.clear();el('iw-coins').value='0';el('iw-status').textContent='Spinning…';el('iw-result').textContent='The prize reel is spinning.';el('iw-bot-results').replaceChildren(...q.botResults.map((r,i)=>node('div','iw-bot-entry',`${r.emoji||''} ${r.name||'Bot '+(i+1)} · spinning…`)));const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;const finish=animateReel(result,reduced);
    window.setTimeout(()=>{if(account()?.token!==token)return;finish();spinning=false;el('iw-status').textContent=`Landed on ${result.pct}% target · ${result.chance}% chance`;const delta=result.value-oldTotal;el('iw-result').replaceChildren(node('strong','',won.length?`${won.length} item${won.length===1?'':'s'} won · ${fmt(result.value)}`:'No item won'),node('p','iw-muted',`Actual return ${(result.value/oldTotal*100).toFixed(2)}% · Net ${delta>=0?'+':'−'}${fmt(Math.abs(delta))}`),summaryCard(won,0,'No item won'));el('iw-bot-results').replaceChildren(...q.botResults.map((r,i)=>{const box=node('div','iw-bot-entry');box.append(node('strong','',`${r.emoji||''} ${r.name||'Bot '+(i+1)}`),node('b','',fmt(r.value)),...r.items.map(itemLine));return box;}));quote=null;quoteKey='';controls(false);window.TF2GRAND_REVEAL_UNTIL=0;window.TF2GRAND_ECONOMY?.refresh();},reduced?0:SPIN_MS+100);
   }catch(e){if(account()?.token===token){spinning=false;controls(false);el('iw-status').textContent=e.message+' · Retry this spin or refresh the quote.';}}
  }
  function syncAccount(){const t=account()?.token||null;if(t===wheelToken)return;wheelToken=t;selected.clear();spinning=false;quote=null;quoteKey='';quoteSerial++;quoteLoading=false;preview=[];previewKey='';el('iw-coins').value='0';el('iw-result').textContent='Your spin result appears here.';el('iw-bot-results').replaceChildren();controls(false);}
  window.addEventListener('tf2grand:accountchange',syncAccount);window.addEventListener('tf2grand:walletchange',()=>{if(account()&&location.hash==='#itemwheel-section'&&!spinning){renderInventory();updateWager();}});

  const inventoryReady=()=>typeof inventory!=='undefined'&&Array.isArray(inventory);
  const ready=()=>inventoryReady()&&typeof coins==='number'&&typeof normalizedItem==='function'&&typeof makeItemId==='function'&&typeof saveInventory==='function'&&typeof updateCoins==='function';
  const eligible=i=>i&&typeof i.uid==='string'&&price(i)>0&&Number.isSafeInteger(price(i))&&!i.favorite&&!(typeof isPureItem==='function'&&isPureItem(i))&&!(typeof isItemLocked==='function'&&isItemLocked(i));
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
  function upperBound(cap,items){let lo=0,hi=items.length;while(lo<hi){const mid=(lo+hi)>>>1;if(price(items[mid])<=cap)lo=mid+1;else hi=mid;}return lo;}
  function pickNear(cap,items,used,minRatio=.75){const end=upperBound(cap,items);if(!end)return null;const start=upperBound(Math.floor(cap*minRatio)-1,items);const lower=Math.min(end-1,start);const choices=items.slice(Math.max(lower,end-100),end);const unused=choices.filter(i=>!used.has(i.name));const source=unused.length?unused:choices;return source[Math.floor(Math.random()*source.length)]||null;}
  function makePrize(cap,items,bundle,used){
    const one=pickNear(cap,items,used,.86);if(!one)return [];
    if(!bundle){used.add(one.name);return [one];}
    const out=[];let left=cap;const local=new Set(used);
    for(let j=0;j<8&&left>0;j++){const budget=j===0?Math.floor(left*(.45+Math.random()*.3)):left;const i=pickNear(budget,items,local,.70);if(!i)break;out.push(i);local.add(i.name);left-=price(i);if(left<=cap*.02)break;}
    const result=sum(out)>=price(one)*.9&&out.length>1?out:[one];result.forEach(i=>used.add(i.name));return result;
  }
  function wager(){
    if(!ready())return null;
    const raw=el('iw-coins').value.trim();const n=raw===''?0:Number(raw),coin=Math.round(n*100);
    if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(coin)||Math.abs(n*100-coin)>0.00001)return null;
    const items=backpack().filter(i=>selected.has(i.uid));if(items.length!==selected.size||items.some(i=>!eligible(i)))return null;
    const total=coin+sum(items);if(!Number.isSafeInteger(total)||total>Math.floor(Number.MAX_SAFE_INTEGER/10))return null;
    return {coin,items,total};
  }
  function thumb(i){const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.width=48;img.height=48;if(typeof itemImage==='function'){const x=itemImage(i);x.loading='eager';return x;}const src=String(i.image||'').trim();if(src)img.src=src;else img.hidden=true;img.addEventListener('error',()=>{img.hidden=true;},{once:true});return img;}
  function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function summaryCard(items,coin,empty){
    const sorted=items.slice().sort((a,b)=>price(b)-price(a)),box=node('div','iw-summary-card');
    if(!sorted.length&&!coin){box.append(node('span','iw-muted',empty));return box;}
    const art=node('div','iw-summary-art'+(sorted.length>1?' iw-group-art':''));
    if(sorted.length){for(const i of sorted.slice(0,4))art.append(thumb(i));}else art.append(node('strong','','⛃'));
    if(sorted.length>4)art.append(node('b','iw-more',`+${sorted.length-4}`));
    box.append(art,node('strong','',sorted.length>1?`${sorted.length} items`:(sorted[0]?.name||'Coins')),node('small','',fmt(sum(sorted)+coin)));
    if(coin&&sorted.length)box.append(node('small','iw-muted',`Includes ${fmt(coin)} coins`));
    if(sorted.length>1){const list=node('div','iw-group-list');sorted.slice(0,12).forEach(i=>list.append(itemLine(i)));if(sorted.length>12)list.append(node('small','iw-muted',`+${sorted.length-12} more selected items`));box.append(list);}
    box.title=sorted.map(i=>i.name+' · '+fmt(price(i))).join('\n');return box;
  }
  function itemLine(i){const n=node('div','iw-item');n.append(thumb(i),node('span','',i.name),node('strong','',fmt(price(i))));return n;}
  // The same weighted picker is used for prize settlement and decorative reel samples.
  function weightedPrize(entries, roll=Math.random()*100){
    let end=0;for(const r of entries){end+=r.chance;if(roll<end)return r;}
    return entries[entries.length-1];
  }
  function shuffle(entries){const a=entries.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function reelCard(r){
    const card=node('div','iw-reel-card');card.style.setProperty('--iw-slice',bandColor(r.pct));
    const art=node('div','iw-reel-art'+(r.items.length>1?' iw-group-art':''));
    if(r.items.length){for(const item of r.items.slice().sort((a,b)=>price(b)-price(a)).slice(0,4)){const img=thumb(item);img.loading='eager';art.append(img);}}
    else art.append(node('span','iw-reel-empty','—'));
    art.append(node('span','iw-reel-odds',chanceText(r.chance)));
    if(r.items.length>1)art.append(node('span','iw-reel-bundle',`${r.items.length} items`));
    const name=r.items.length>1?`${r.items.length}-item bundle`:(r.items[0]?.name||'No item');
    card.title=`${r.items.map(i=>i.name).join(', ')||'No item'} | ${chanceText(r.chance)} band chance | ${r.pct}% target | ${fmt(r.value)} actual prize`;
    const label=node('div','iw-reel-name',name);
    const meta=node('div','iw-reel-meta');meta.append(node('strong','',multiplier(r.actual)),node('span','',fmt(r.value)));
    card.append(art,label,meta);return card;
  }
  function paintWheel(){
    const track=el('iw-wheel');el('iw-reel-risk').textContent=risk.toUpperCase()+' RISK';
    track.style.transition='none';track.style.transform='translate3d(0,0,0)';
    if(!preview.length){track.replaceChildren(node('div','iw-reel-placeholder','SELECT A WAGER TO LOAD PRIZES'));return;}

    track.replaceChildren(...shuffle(preview).map(r=>reelCard(r)));
  }
  function animateReel(result,reduced){
    const track=el('iw-wheel'),frame=el('iw-reel-frame');
    const winnerIndex=65,count=74;
    const entries=Array.from({length:count},()=>weightedPrize(preview));entries[winnerIndex]=result;
    track.style.transition='none';track.style.transform='translate3d(0,0,0)';
    track.replaceChildren(...entries.map(r=>reelCard(r)));
    const winner=track.children[winnerIndex];
    const center=()=>frame.clientWidth/2-winner.offsetLeft-winner.offsetWidth/2;
    void track.offsetWidth;
    track.style.transition=reduced?'none':`transform ${SPIN_MS}ms cubic-bezier(.13,.74,.10,1)`;
    track.style.transform=`translate3d(${center()}px,0,0)`;
    return ()=>{track.style.transition='none';track.style.transform=`translate3d(${center()}px,0,0)`;winner.classList.add('iw-reel-winner');};
  }
  function buildPreview(force=false){
    if(spinning)return;
    const w=wager(),p=catalog(),key=w?`${risk}|${w.total}|${catalogKey}`:'';
    const valid=w&&w.total>0&&w.coin<=wallet()&&(account()||p.length>0);
    if(account()){if(!valid){quoteSerial++;quoteLoading=false;quote=null;quoteKey='';preview=[];el('iw-spin').disabled=true;el('iw-prizes').replaceChildren(node('p','iw-muted','Add available coins or items to see server prizes.'));el('iw-return').textContent='';if(!el('iw-wheel').querySelector('.iw-reel-winner'))paintWheel();return;}requestQuote(w,force);return;}
    el('iw-spin').disabled=!valid;
    if(!valid){preview=[];previewKey='';el('iw-prizes').replaceChildren(node('p','iw-muted',!p.length?'Item catalog is loading or unavailable. Try Refresh once cases load.':!w?'Enter a valid wager and refresh unavailable items.':w.coin>wallet()?'Coin wager exceeds your balance.':'Add coins or items to see the possible prizes.'));el('iw-return').textContent='';if(!el('iw-wheel').querySelector('.iw-reel-winner'))paintWheel();return;}
    if(!force&&key===previewKey&&preview.length)return;
    previewKey=key;const used=new Set();preview=bands.map((pct,i)=>{const target=Math.floor(w.total*pct/100+1e-7);const items=makePrize(target,p,i%2===1||i%5===0,used).sort((a,b)=>price(b)-price(a));const value=sum(items);return {pct,chance:weights[risk][i],items,value,target,actual:value/w.total};});
    paintPreview(w);
  }
  function paintPreview(w){
    const frag=document.createDocumentFragment();shuffle(preview).forEach(r=>{const i=bands.indexOf(r.pct);const card=node('div','iw-prize');card.style.setProperty('--iw-slice',bandColor(r.pct));const head=node('div','iw-prize-head');head.append(node('strong','',`${multiplier(r.actual)} actual · ${r.pct}% target`),node('span','',`${r.chance}% chance`));card.append(head,node('b','',fmt(r.value)),node('small','iw-muted',`${(r.value/w.total).toLocaleString(undefined,{maximumFractionDigits:4})}× actual return · ${r.items.length} item${r.items.length===1?'':'s'}`));card.append(summaryCard(r.items,0,'No catalog item fits'));frag.append(card);});
    el('iw-prizes').replaceChildren(frag);paintWheel();const expected=preview.reduce((s,r)=>s+r.value*r.chance/100,0);const profit=preview.reduce((s,r)=>s+(r.value>w.total?r.chance:0),0);el('iw-return').textContent=`Profit chance: ${chanceText(profit)} · Average catalog return: ${(expected/w.total*100).toFixed(1)}%`;
  }
  function updateWager(){
    if(!ready()||spinning)return;
    const good=new Set(backpack().filter(eligible).map(i=>i.uid));selected=new Set([...selected].filter(id=>good.has(id)));
    const w=wager();el('iw-selected').textContent=String(selected.size);el('iw-total').textContent=w?fmt(w.total):'Invalid';el('iw-wallet').textContent=fmt(wallet());
    el('iw-chips').replaceChildren(summaryCard(w?.items||[],w?.coin||0,'No wager selected'));
    buildPreview();
  }
  function renderInventory(){
    if(spinning)return;
    if(!inventoryReady()){el('iw-inventory').replaceChildren(node('p','iw-muted','Backpack engine unavailable. Reload the page.'));return;}
    const q=el('iw-search').value.trim().toLowerCase(),list=backpack().filter(i=>eligible(i)&&String(i.name).toLowerCase().includes(q)).sort((a,b)=>price(b)-price(a));
    const pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.min(Math.max(0,page),pages-1);const frag=document.createDocumentFragment();
    list.slice(page*pageSize,(page+1)*pageSize).forEach(i=>{const b=node('button','iw-inv-card');b.type='button';b.setAttribute('aria-pressed',String(selected.has(i.uid)));b.append(thumb(i),node('span','',i.name),node('strong','',fmt(price(i))));b.onclick=()=>{if(spinning)return;if(selected.has(i.uid))selected.delete(i.uid);else selected.add(i.uid);b.setAttribute('aria-pressed',String(selected.has(i.uid)));updateWager();};frag.append(b);});
    if(!list.length)frag.append(node('p','iw-muted',backpack().length?`No eligible items match. ${backpack().length} backpack items; favorites, Pure and locked items are excluded.`:'Your backpack is empty.'));el('iw-inventory').replaceChildren(frag);el('iw-page').textContent=`Page ${page+1} of ${pages} · ${list.length} items`;el('iw-prev').disabled=page===0;el('iw-next').disabled=page+1===pages;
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
    const w=wager();if(!w||w.total<=0||w.coin>wallet()){updateWager();el('iw-status').textContent='Your wager is no longer available.';return;}
    if(account()){accountSpin(w);return;}
    catalog();const key=`${risk}|${w.total}|${catalogKey}`;
    if(key!==previewKey||preview.length!==bands.length){buildPreview(true);el('iw-status').textContent='Preview updated. Check the prizes before spinning.';return;}
    const {result}=chooseResult();const oldTotal=w.total;const won=result.items.map(i=>{const copy={...i,uid:makeItemId(),favorite:false};delete copy.id;delete copy.catalogId;return normalizedItem(copy);});

    const ids=new Set(w.items.map(i=>i.uid));const oldCoins=coins,oldInv=inventory;
    coins=(wallet()-w.coin)/100;inventory=inventory.filter(i=>!ids.has(i.uid)).concat(won);
    try{saveInventory();updateCoins();}catch(e){coins=oldCoins;inventory=oldInv;try{saveInventory();updateCoins();}catch(_){}el('iw-status').textContent='Save failed. Spin canceled; check browser storage.';console.error(e);return;}
    let botResults=[];try{botResults=botRound(w);}catch(e){console.error('Item Wheel bot round',e);}el('iw-bot-results').replaceChildren(...botResults.map(b=>node('div','iw-bot-entry',`${b.emoji} ${b.name} · spinning…`)));if(!botResults.length)el('iw-bot-results').append(node('p','iw-muted',Number(el('iw-bot-count').value)?'No eligible bots could afford this wager or the bot ledger is unavailable.':'Solo round.'));selected.clear();el('iw-coins').value='0';spinning=true;controls(true);el('iw-status').textContent='Spinning…';el('iw-result').textContent='The prize reel is spinning.';
    try{if(typeof awardSpendXP==='function')awardSpendXP(oldTotal/100,'itemwheel');if(typeof refreshEconomy==='function')refreshEconomy();}catch(e){console.error('Item Wheel: saved result; refresh failed',e);}
    const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finishReel=animateReel(result,reduced);
    window.setTimeout(()=>{finishReel();spinning=false;if(result.value>oldTotal&&typeof recordWin==='function')recordWin('Item Wheel',{prizeItems:won,totalValue:result.value/100});el('iw-status').textContent=`Landed on ${result.pct}% target · ${result.chance}% chance`;const heading=node('strong','',won.length?`${won.length} item${won.length===1?'':'s'} won · ${fmt(result.value)}`:'No item won');const delta=result.value-oldTotal;el('iw-result').replaceChildren(heading,node('p','iw-muted',`Actual return ${(result.value/oldTotal*100).toFixed(2)}% · Net ${delta>=0?'+':'−'}${fmt(Math.abs(delta))}`),summaryCard(won,0,'No item won'));if(botResults.length)el('iw-bot-results').replaceChildren(...botResults.map(b=>{const r=b.result,box=node('div','iw-bot-entry');box.append(node('strong','',`${b.emoji} ${b.name}`),node('span','iw-muted',`${fmt(w.total)} wager · ${(r.value/oldTotal).toFixed(4)}× actual return`),node('b','',fmt(r.value)),...r.items.map(itemLine));return box}));controls(false);},reduced?0:SPIN_MS+100);
  }
  function open(){const active=location.hash==='#itemwheel-section';section.hidden=!active;if(!active)return;
    if(typeof CaseBattle!=='undefined'&&CaseBattle.running){location.hash='casebattle-section';return;}
    document.querySelectorAll('#games-section .game-mode-panel').forEach(p=>p.hidden=p!==section);
    document.querySelectorAll('#games-section [data-game-tab]').forEach(b=>{const on=b===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
    if(!spinning){renderInventory();updateWager();}
  }
  function activateTab(){if(typeof CaseBattle!=='undefined'&&CaseBattle.running)return;if(location.hash!=='#itemwheel-section')location.hash='itemwheel-section';else open();}
  tab.onclick=activateTab;
  function addNavigation(){
    const nav=document.querySelector('.grand-sidebar'),tiles=document.querySelector('.home-tiles');
    if(nav&&!nav.querySelector('[data-page="itemwheel-section"]')){const a=node('a','grand-game-link');a.href='#itemwheel-section';a.dataset.page='itemwheel-section';a.style.setProperty('--link-accent','#ba9b66');a.append(node('span','','◈'),document.createTextNode('Item Wheel'));if(location.hash==='#itemwheel-section')a.classList.add('current');nav.append(a);}
    if(tiles&&!tiles.querySelector('a[href="#itemwheel-section"]')){const a=node('a');a.href='#itemwheel-section';a.style.setProperty('--tile','#ba9b66');a.append(node('span','tile-art','◈'),node('strong','','Item Wheel'));tiles.append(a);}
    if(!nav){const a=node('a','secondary-link','ITEM WHEEL');a.href='#itemwheel-section';(document.querySelector('.nav-links')||main).append(a);}
    tab.onclick=activateTab;tabs.addEventListener('keydown',e=>{const current=e.target.closest('[data-game-tab]');if(!current||current===tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const all=[...tabs.querySelectorAll('[data-game-tab]')],i=all.indexOf(current),j=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length;if(all[j]===tab){e.preventDefault();e.stopPropagation();tab.focus();activateTab();}},true);tab.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const all=[...tabs.querySelectorAll('[data-game-tab]')],i=all.indexOf(tab);const j=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length;all[j].focus();all[j].click();};
    open();
  }
  section.querySelectorAll('[data-iw-risk]').forEach(b=>b.onclick=()=>setRisk(b.dataset.iwRisk));
  el('iw-coins').addEventListener('input',updateWager);el('iw-search').addEventListener('input',()=>{page=0;renderInventory();});el('iw-clear').onclick=()=>{selected.clear();renderInventory();updateWager();};el('iw-refresh').onclick=async()=>{if(account())await window.TF2GRAND_ECONOMY?.refresh();renderInventory();updateWager();};el('iw-prev').onclick=()=>{page--;renderInventory();};el('iw-next').onclick=()=>{page++;renderInventory();};el('iw-spin').onclick=spin;el('iw-remix').onclick=()=>buildPreview(true);

  window.addEventListener('hashchange',open);
  window.addEventListener('focus',()=>{if(location.hash==='#itemwheel-section')open();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&location.hash==='#itemwheel-section')open();});
  window.addEventListener('tf2grand:casesloaded',()=>{if(location.hash==='#itemwheel-section'&&!spinning)open();});
  if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',addNavigation,{once:true});else addNavigation();

  window.TF2GRAND_ACCOUNT_ITEMWHEEL=true;syncAccount();paintWheel();el('iw-risk-note').textContent='Default. Small returns are more common, with the largest chance of the top-value target.';
})();
