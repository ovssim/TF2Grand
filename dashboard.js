'use strict';
(()=>{
const $=id=>document.getElementById(id);
const games=[['coinflip','◉','Coinflip','#D9AD58'],['upgrader','↗','Upgrader','#D75D65'],['crash','𖥔','Crash','#fad369'],['blackjack','♠','Blackjack','#4DA77C'],['casebattle','▣','Case Battles','#9875D5'],['champion','⚔','Champion','#D98547'],['roulette','♛','Roulette','#BB4657'],['jackpot','✦','Jackpot','#DAB968'],['mines','◆','Mines','#4DA9A8'],['tower','▥','Tower','#648FD7'],['mvm','⚙','Mann vs. Machine','#8796A6'],['itemwheel','𓏵','X-Roulette','#32CD32']];
const root=document.documentElement;
const main=$('top'); if(!main)return;
// Always provide a Promo Codes panel, even when an older index.html does not
// yet contain the section. This makes the dashboard self-healing after partial updates.
let promoSection=$('promo-section');
if(!promoSection){
 promoSection=document.createElement('section');promoSection.id='promo-section';promoSection.className='feature-section panel promo-section';
 promoSection.innerHTML='<div class="section-heading"><div><div class="eyebrow">BONUS / REDEMPTION</div><h2>PROMO <span class="title-spark">CODES</span></h2><p>Enter a code to claim its virtual coin or item reward.</p></div><span class="section-counter">ONE CODE AT A TIME</span></div><div class="promo-redeem-row"><label class="sr-only" for="promo-code-input">Promo code</label><input autocomplete="off" autocapitalize="characters" class="site-input" id="promo-code-input" maxlength="64" placeholder="ENTER PROMO CODE" spellcheck="false" type="text"><button class="cta-btn" id="promo-redeem-btn" type="button">REDEEM CODE</button></div><p class="promo-status" id="promo-status" role="status" aria-live="polite">Codes are case-insensitive.</p><p class="panel-footnote">Promo rewards are virtual and saved in this browser. Redemption limits are local to this browser.</p>';
 const anchor=$('rewards-section')||$('pure-currency-section')||main.lastElementChild;
 if(anchor)anchor.before(promoSection);else main.append(promoSection);
}
const profile=document.createElement('section');profile.id='grand-profile';profile.className='feature-section grand-profile';profile.innerHTML='<div class="section-heading"><div><div class="eyebrow">WORMYARD / YOUR ACCOUNT</div><h2>YOUR INVENTORY & REWARDS</h2><p>Backpack, Pure storage, level rewards and promo codes in one place.</p></div></div><div class="grand-profile-tabs" role="tablist" aria-label="Inventory, rewards and promo codes"><button type="button" data-profile="inventory-section" role="tab">Backpack</button><button type="button" data-profile="pure-currency-section" role="tab">Pure</button><button type="button" data-profile="rewards-section" role="tab">Rewards</button><button type="button" data-profile="promo-section" role="tab">Promo Codes</button></div><div class="grand-profile-content"></div>';
const profileContent=profile.querySelector('.grand-profile-content');const sections=['inventory-section','pure-currency-section','rewards-section','promo-section'].map($).filter(Boolean);sections[0]?.before(profile);sections.forEach(s=>profileContent.append(s));
let activeProfile='inventory-section';function showProfile(id){activeProfile=id;sections.forEach(s=>{s.classList.toggle('grand-profile-hidden',s.id!==id);});profile.querySelectorAll('[data-profile]').forEach(b=>{let yes=b.dataset.profile===id;b.classList.toggle('active',yes);b.setAttribute('aria-selected',String(yes));});}
profile.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>{showProfile(b.dataset.profile);location.hash='grand-profile';});showProfile(activeProfile);
const nav=document.createElement('aside');nav.className='grand-sidebar';nav.setAttribute('aria-label','Site navigation');
const links=[['top','⌂','Home'],['case-section','▣','Cases'],['grand-profile','▦','Inventory & Rewards'],['promo-section','🎟','Promo Codes'],...games.map(([id,icon,name,color])=>[id+'-section',icon,name,color]),['drops-section','◷','Latest wins']];
for(const [id,icon,name,color] of links){const a=document.createElement('a');a.href='#'+id;a.dataset.page=id;if(color){a.classList.add('grand-game-link');a.style.setProperty('--link-accent',color);}const i=document.createElement('span');i.textContent=icon;a.append(i,document.createTextNode(name));nav.append(a);}document.body.insertBefore(nav,document.querySelector('main'));
const home=document.createElement('section');home.className='grand-home';home.innerHTML='<div class="home-header"><div><span>WORMYARD / FREE PLAY</span><h2>Choose your game</h2></div><div class="grand-home-settings"><label for="grand-font">Font</label><select id="grand-font" aria-label="Site font"><option value="inter">Modern</option><option value="condensed">Condensed</option><option value="industrial">Industrial</option><option value="classic">Classic</option></select><button type="button" id="perf-toggle">Performance: Off</button></div></div><div class="grand-dashboard-balance"><span>YOUR WALLET BALANCE</span><strong id="grand-dashboard-balance-value">⛃ 20.00</strong><small>Live virtual coin balance</small></div><section class="grand-dashboard-promo" aria-labelledby="grand-dashboard-promo-title"><div class="grand-dashboard-promo-copy"><span>WORMYARD / BONUS</span><h3 id="grand-dashboard-promo-title">REDEEM A PROMO CODE</h3><p>Enter a code to claim virtual coins or backpack items.</p></div><form class="grand-dashboard-promo-form" id="grand-dashboard-promo-form"><label class="sr-only" for="grand-dashboard-promo-input">Promo code</label><input id="grand-dashboard-promo-input" class="site-input" type="text" maxlength="64" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ENTER PROMO CODE"><button id="grand-dashboard-promo-button" class="cta-btn" type="submit">REDEEM CODE</button><p id="grand-dashboard-promo-status" class="promo-status" role="status" aria-live="polite">Codes are case-insensitive.</p></form></section><div class="home-tiles"></div>';document.querySelector('.intro-grid')?.after(home);
const sourceBalance=$('coins'),dashboardBalance=$('grand-dashboard-balance-value');
function syncDashboardBalance(){if(sourceBalance&&dashboardBalance)dashboardBalance.textContent=sourceBalance.textContent||'⛃ 0.00';}
syncDashboardBalance();
if(sourceBalance){const balanceObserver=new MutationObserver(syncDashboardBalance);balanceObserver.observe(sourceBalance,{childList:true,characterData:true,subtree:true});}

for(const [id,icon,name,color] of games){const a=document.createElement('a');a.href='#'+id+'-section';a.style.setProperty('--tile',color);const art=document.createElement('span');art.className='tile-art';art.textContent=icon;const label=document.createElement('strong');label.textContent=name;a.append(art,label);home.querySelector('.home-tiles').append(a);}
const font=$('grand-font');const fonts=['inter','condensed','industrial','classic'];function applyFont(v){const value=fonts.includes(v)?v:'inter';root.dataset.grandFont=value;font.value=value;localStorage.setItem('grand-font-choice',value);}font.onchange=()=>applyFont(font.value);applyFont(localStorage.getItem('grand-font-choice')||'inter');
let perf=localStorage.getItem('grand-performance')==='on';const perfBtn=$('perf-toggle');function applyPerf(){root.classList.toggle('grand-performance',perf);perfBtn.textContent='Performance: '+(perf?'On':'Off');perfBtn.setAttribute('aria-pressed',String(perf));}perfBtn.onclick=()=>{perf=!perf;localStorage.setItem('grand-performance',perf?'on':'off');applyPerf();};applyPerf();

const backdrop=document.createElement('div');backdrop.className='grand-tf-pattern';backdrop.setAttribute('aria-hidden','true');document.body.prepend(backdrop);
const gameSection=$('games-section');const topSections=[...main.querySelectorAll(':scope > .feature-section')];
function activateCrashMode(){
 const crash=$('crash-section');if(!crash)return;
 for(const [id] of games){const panel=$(id+'-section');if(panel)panel.hidden=id!=='crash';}
 document.querySelectorAll('[data-game-tab]').forEach(button=>{const active=button.dataset.gameTab==='crash';button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
 crash.hidden=false;
}
function route(){if(typeof CaseBattle!=='undefined'&&CaseBattle.running&&location.hash!=='#casebattle-section'){location.hash='casebattle-section';return;}let id=decodeURIComponent(location.hash.slice(1))||'top';if(['inventory-section','pure-currency-section','rewards-section','promo-section'].includes(id)){showProfile(id);id='grand-profile';}if(id==='games-section')id='coinflip-section';const game=games.find(g=>g[0]+'-section'===id);if(!game&&id!=='top'&&!topSections.some(s=>s.id===id)&&id!=='grand-profile')id='top';for(const section of topSections)section.classList.toggle('grand-page-off',section.id!==(game?'games-section':id));profile.classList.toggle('grand-page-off',id!=='grand-profile');for(const el of [home,document.querySelector('.intro-grid'),document.querySelector('.notice-bar')])el?.classList.toggle('grand-page-off',id!=='top');for(const a of nav.querySelectorAll('a'))a.classList.toggle('current',a.dataset.page===id||(id==='grand-profile'&&a.dataset.page===(activeProfile==='promo-section'?'promo-section':'grand-profile')));if(game){if(game[0]==='crash'){activateCrashMode();}else{const tab=document.querySelector('[data-game-tab="'+game[0]+'"]');if(tab&&(!tab.classList.contains('active')||game[0]==='jackpot'))tab.click();}if(game[0]==='upgrader'&&typeof renderTarget==='function')requestAnimationFrame(()=>renderTarget());}window.scrollTo(0,0);renderModeWins();}

const winPanels=new Map();games.forEach(([id])=>{const section=$(id+'-section');if(!section)return;const box=document.createElement('section');box.className='grand-mode-wins';box.innerHTML='<div class="grand-mode-wins-head"><h4>TOP WINS</h4><span>YOUR BEST RESULTS</span></div><div class="grand-mode-wins-list"></div>';section.append(box);winPanels.set(id,box.querySelector('.grand-mode-wins-list'));});
function normalizeMode(v){return String(v||'').toLowerCase().replace(/[^a-z]/g,'');}
function renderModeWins(){if(typeof recentWins==='undefined')return;for(const [id,panel] of winPanels){const matching=recentWins.filter(w=>{const m=normalizeMode(w.mode);return m===id||(id==='casebattle'&&m==='casebattles')||(id==='mvm'&&m.includes('mannvsmachine'));}).sort((a,b)=>Number(b.value)-Number(a.value)).slice(0,5);const frag=document.createDocumentFragment();if(!matching.length){const p=document.createElement('p');p.className='grand-wins-empty';p.textContent='No recorded wins yet. Your top five will appear here.';frag.append(p);}for(const w of matching){const line=document.createElement('div');line.className='grand-win-line';const item=document.createElement('span');item.textContent=(w.items||[]).slice(0,1).map(x=>x.name).join('')||(Number(w.coins)>0?'Coin prize':'Game win');const amount=document.createElement('strong');amount.textContent='⛃ '+Number(w.value||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});line.append(item,amount);frag.append(line);}panel.replaceChildren(frag);}}
setInterval(()=>{if(games.some(g=>location.hash==='#'+g[0]+'-section'))renderModeWins();},3500);
window.addEventListener('hashchange',route);document.addEventListener('DOMContentLoaded',route);route();
})();

(()=>{
  const casePage=document.getElementById('case-section');
  const mainInventory=document.getElementById('inventory');
  if(!casePage||!mainInventory)return;
  const section=document.createElement('section');
  section.className='grand-case-backpack';
  section.setAttribute('aria-label','Backpack beneath cases');
  section.innerHTML='<div class="grand-case-backpack-heading"><div><span class="eyebrow">YOUR INVENTORY</span><h3>BACKPACK</h3><p>Manage your items directly from the Cases page.</p></div></div><div class="grand-case-backpack-grid" id="grand-case-backpack-grid" aria-live="polite"></div><p class="grand-case-backpack-footnote">Favorites are protected from scrapping and conversion. Changes also appear in your main backpack.</p>';
  casePage.append(section);
  const preview=section.querySelector('#grand-case-backpack-grid');
  let queued=false;
  function refresh(){
    queued=false;
    if(typeof inventory==='undefined'||typeof createItemCard!=='function')return;
    const frag=document.createDocumentFragment();
    const items=[...inventory].sort((a,b)=>Number(b.price||0)-Number(a.price||0));
    if(!items.length){const empty=document.createElement('p');empty.className='empty-small';empty.textContent='Your backpack is empty. Open cases to collect items.';frag.append(empty);}
    for(const item of items){frag.append(createItemCard(item,{inventoryId:item.uid,showActions:true}));}
    preview.replaceChildren(frag);
  }
  function schedule(){if(queued)return;queued=true;requestAnimationFrame(refresh);}
  new MutationObserver(schedule).observe(mainInventory,{childList:true});
  schedule();
})();
