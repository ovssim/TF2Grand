(()=>{
'use strict';
let pending=null, lastToken=null;
const session=()=>window.TF2GRAND_ACCOUNT?.getSession();
window.addEventListener('tf2grand:accountchange',()=>{const token=session()?.token||null;if(token!==lastToken){lastToken=token;pending=null;clearUpgradeSelections();}});
window.TF2GRAND_ACCOUNT_UPGRADE=async function(){
 const s=session();if(!s||Upgrader.upgrading)return;
 const ids=getUpgradeWagerItems().map(i=>i.uid),targets=Upgrader.selectedTargets.map(i=>i.catalogId);
 if(!pending&&(!ids.length||!targets.length||ids.length>20||targets.length>20))return siteAlert('Select 1–20 wager items and 1–20 targets.');
 if(!pending)pending={ids,targets,zone:Upgrader.zoneStart,requestId:makeItemId()};
 const body=pending;Upgrader.upgrading=true;updateUI();renderWager();paintTargets(true);$('upgrade-zone-slider').disabled=true;$('upgrade-btn').textContent='◉ SPINNING...';$('upgrade-result-status').textContent='CONTACTING ACCOUNT SERVER…';
 let result=null;
 try{
 result=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/upgrader',{method:'POST',token:s.token,body});
 if(session()?.token!==s.token)return;
 pending=null;Upgrader.zoneStart=result.zone;updateUpgradeCircle(result.chance);$('upgrade-result-status').textContent='SPINNING — WATCH WHERE THE POINTER STOPS';await animateUpgradePointer(result.angle);
 }catch(e){if(session()?.token===s.token){$('upgrade-result-status').textContent='Upgrade request failed: '+e.message;pending=null;await window.TF2GRAND_ECONOMY.refresh();}return;}
 finally{Upgrader.upgrading=false;$('upgrade-zone-slider').disabled=false;$('upgrade-btn').textContent='⚡ ATTEMPT UPGRADE';if(session()?.token===s.token){clearUpgradeSelections();await window.TF2GRAND_ECONOMY.refresh();}else clearUpgradeSelections();paintTargets(true);updateUI();}
 if(session()?.token!==s.token||!result)return;
 $('upgrade-circle').classList.add(result.win?'win':'lose');$('upgrade-circle-text').textContent=result.win?'WIN!':'LOSE';$('upgrade-result-status').textContent=result.win?`★ POINTER LANDED IN THE WIN ZONE — +⛃ ${money(result.target)} PRIZES`:'✕ POINTER LANDED OUTSIDE THE WIN ZONE — WAGER LOST';
};
})();
