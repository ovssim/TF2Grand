/* Phase 1: read-only account projection. Never writes account items to guest storage. */
(()=>{
'use strict';
const session=()=>window.TF2GRAND_ACCOUNT?.getSession();
let snapshot=null, token=null, generation=0, pending=false, error='';
const originals={renderInventory,updateCoins,updateBackpackValue,renderPureBalances};
const active=()=>!!session();
const items=()=>active()?(snapshot?[...snapshot.inventory,...snapshot.reservedItems].map(i=>normalizedItem({...i,uid:i.id})):[]):inventory;
window.TF2GRAND_ECONOMY={items,active,refresh,snapshot:()=>snapshot,card};
function text(id,value){const el=$(id);if(el)el.textContent=value;}
function totals(){const list=items();text('backpack-value',snapshot?'⛃ '+money(list.reduce((n,i)=>n+i.price,0)):'—');text('inventory-count',snapshot?String(list.length):'—');text('inventory-total-label',snapshot?`${list.length} ITEMS`:'ACCOUNT BACKPACK');}
function wallet(){casePriceLabel();text('coins',snapshot?'⛃ '+money(snapshot.wallet.coins):'⛃ —');const b=$('open-btn');if(b)b.disabled=isSpinning||(typeof CaseBattle!=="undefined"&&CaseBattle.running)||!currentCase||!snapshot||snapshot.wallet.coins<caseCost(currentCase);}
let mutating=false;
async function itemAction(i,action){const s=session();if(!s||mutating)return;if(session()?.token!==s.token||mutating)return;mutating=true;try{await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/economy/item',{method:'POST',token:s.token,body:{id:i.id,action,favorite:!i.favorite,requestId:'sale-'+makeItemId()}});await refresh();}catch(e){siteAlert(e.message);}finally{mutating=false;}}
function card(i){const el=createItemCard(i);if(i.favorite)el.append(createElement('div','quality-tag','★ FAVORITE'));if(i.reserved)el.append(createElement('div','quality-tag','LOCKED / RESERVED'));if(!i.reserved){const f=createElement('button','theme-btn',i.favorite?'UNFAVORITE':'FAVORITE');f.type='button';f.onclick=()=>itemAction(i,'favorite');el.append(f);if(!i.favorite){const b=createElement('button','theme-btn','SCRAP');b.type='button';b.onclick=()=>itemAction(i,'sell');el.append(b);const c=createElement('button','theme-btn','CONVERT TO PURE');c.type='button';c.onclick=()=>itemAction(i,'pure');el.append(c);}}return el;}
function backpack(){const root=$('inventory');if(!root)return;const q=($('inventory-search')?.value||'').trim().toLowerCase(),f=$('inventory-rarity')?.value||'all';const list=items().filter(i=>i.name.toLowerCase().includes(q)&&(f==='all'||(f==='favorites'?i.favorite:f==='unusual'?['mythical','unusual','top','voro'].includes(i.rarity):f==='other'?!['strange','legendary','mythical','unusual','top','voro'].includes(i.rarity):i.rarity===f))).sort((a,b)=>inventorySortDescending?b.price-a.price:a.price-b.price);root.replaceChildren(...(list.length?list.map(card):[createEmptyState(error||(!snapshot?'Loading account backpack…':'No matching account items.'))]));totals();}
async function takePure(id){const s=session();if(!s||mutating)return;const max=Math.min(500,snapshot?.wallet.pures[id]||0);if(!max)return;const raw=await sitePrompt(`Withdraw how many? (1–${max})`,String(max),"PURE WITHDRAWAL");if(raw===null||session()?.token!==s.token||mutating)return;const amount=Number(raw);if(!Number.isSafeInteger(amount)||amount<1||amount>max)return siteAlert("Invalid amount.");mutating=true;try{await window.TF2GRAND_ACCOUNT.api("/api/tf2grand/economy/withdraw",{method:"POST",token:s.token,body:{id,amount,requestId:"withdraw-"+makeItemId()}});await refresh();}catch(e){siteAlert(e.message);}finally{mutating=false;}}
function pure(){const root=$('pure-balances');if(!root)return;root.replaceChildren(...PURE_ORDER.map(id=>{const el=createElement('div','pure-balance-entry');el.append(itemImage(PURE_TYPES[id],'pure-balance-icon'),createElement('strong','',`${snapshot?snapshot.wallet.pures[id]??0:'—'} × ${PURE_TYPES[id].name}`));const btn=createElement("button","theme-btn","TAKE OUT");btn.type="button";btn.dataset.accountWithdraw="1";btn.disabled=!(snapshot?.wallet.pures[id]>0);btn.onclick=()=>takePure(id);el.append(btn);return el;}));}
renderInventory=function(){return active()?backpack():originals.renderInventory();};
updateBackpackValue=function(){return active()?totals():originals.updateBackpackValue();};
updateCoins=function(){if(active())wallet();else originals.updateCoins();}; // original writes only the independent guest balance
renderPureBalances=function(){return active()?pure():originals.renderPureBalances();};
function restoreGuest(){const raw=localStorage.getItem('coins');coins=raw===null?20:Number(raw);if(!Number.isFinite(coins)||coins<0)coins=20;pures=loadPures();inventory=(Array.isArray(safeJSON('inventory',[]))?safeJSON('inventory',[]):[]).map(normalizedItem).filter(Boolean);RewardTrack=loadRewardTrack();renderRewardPath();}
function draw(){renderInventory();if(!Upgrader.upgrading)renderWager();updateBackpackValue();renderPureBalances();if(active())wallet();else originals.updateCoins();const status=$('economy-phase-status');if(status){status.hidden=!active();status.textContent=error||(!snapshot?'Loading account wallet…':'Account inventory · scrapping, Pure conversion, promos and favorites enabled. Vault, profiles and converted games use your account; account games settle through PocketBase.');}}
async function refresh(){const s=session();if(!s){if(token!==null){generation++;token=null;snapshot=null;pending=false;error='';restoreGuest();draw();}return;}if(token!==s.token){generation++;token=s.token;snapshot=null;pending=false;error='';draw();}if(pending||(window.TF2GRAND_REVEAL_UNTIL||0)>Date.now())return;pending=true;const g=generation;try{const data=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/wallet',{token:s.token});if(g!==generation||session()?.token!==s.token||(window.TF2GRAND_REVEAL_UNTIL||0)>Date.now())return;if(!data.wallet||!Array.isArray(data.inventory)||!Array.isArray(data.reservedItems))throw Error('Invalid account wallet response');snapshot=data;if(data.player?.rewardProgress){RewardTrack=loadRewardTrack(data.player.rewardProgress);renderRewardPath();}error='';draw();window.dispatchEvent(new Event('tf2grand:walletchange'));}catch(e){if(g===generation&&session()?.token===s.token){snapshot=null;error='Account wallet unavailable: '+e.message;draw();}}finally{if(g===generation)pending=false;}}
const blocked='#open-btn,#sell-all-btn,#add-coins-btn,#remove-coins-btn,#admin-give-btn,#admin-give-panel,#pure-convert-modal,#rewards-section button,#pure-currency-section button,.game-mode-panel:not(#coinflip-section) button,.game-mode-panel:not(#coinflip-section) input,.game-mode-panel:not(#coinflip-section) select';
function guard(e){
 if(!active())return;
 const reward=e.target.closest?.('#rewards-section .reward-claim-btn,#rewards-section #rakeback-claim,#rewards-section #free-case-claim');
 if(reward){
   if(e.type==='keydown')return; // native button activation produces a click
   e.preventDefault();e.stopImmediatePropagation();
   if(e.type!=='click'||reward.disabled)return;
   const handler=window.TF2GRAND_ACCOUNT_REWARD_CLAIM;
   if(typeof handler!=='function'){siteAlert('Account rewards module did not load. Check account-progression.js and reload.');return;}
   if(reward.id==='rakeback-claim')handler('rakeback');
   else if(reward.id==='free-case-claim')handler('free');
   else {const level=Number(reward.closest('.reward-milestone')?.querySelector('.reward-step')?.textContent.match(/\d+/)?.[0]);if(Number.isInteger(level)&&level>=2&&level<=500)handler('level',level,reward.dataset.quick==='1');else siteAlert('Unable to identify reward level. Reload and try again.');}
   return;
 }
 if(e.target.closest?.('#add-coins-btn,#remove-coins-btn,#admin-give-btn,#admin-give-panel')&&window.TF2GRAND_DEMO_WALLET===true)return;
 if(e.target.closest?.('#open-btn')&&typeof window.TF2GRAND_ACCOUNT_CASES==='function')return;
 if(e.target.closest?.('#upgrader-section')&&typeof window.TF2GRAND_ACCOUNT_UPGRADE==='function')return;
 if(e.target.closest?.('#mines-section,#tower-section'))return;
 if(e.target.closest?.('#roulette-section,#crash-section,#mvm-section,#jackpot-section')&&window.TF2GRAND_ACCOUNT_ARCADE===true)return;
 if(e.target.closest?.('#casebattle-section')&&window.TF2GRAND_ACCOUNT_CASEBATTLE===true)return;
 if(e.target.closest?.('#itemwheel-section')&&window.TF2GRAND_ACCOUNT_ITEMWHEEL===true)return;
 if(e.target.closest?.('#blackjack-section')&&window.TF2GRAND_ACCOUNT_BLACKJACK===true)return;
 if(e.target.closest?.('#champion-section')||e.target.closest?.('[data-account-withdraw]')||!e.target.closest?.(blocked))return;
 e.preventDefault();e.stopImmediatePropagation();if(e.type==='click')siteAlert('This feature is temporarily guest-only until account transactions are implemented.');
}
document.addEventListener('click',guard,true);document.addEventListener('submit',guard,true);document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')guard(e);},true);
document.addEventListener('click',e=>{if(active()&&e.target.closest?.('#refresh-inventory-btn'))refresh();});
window.addEventListener('tf2grand:accountchange',refresh);window.addEventListener('focus',refresh);
document.addEventListener('DOMContentLoaded',()=>{const status=createElement('p','panel-footnote');status.id='economy-phase-status';status.hidden=true;$('inventory')?.before(status);refresh();});
setInterval(()=>{if(active()&&!document.hidden)refresh();},10000);
})();
