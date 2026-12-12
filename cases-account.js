(()=>{
'use strict';
const session=()=>window.TF2GRAND_ACCOUNT?.getSession(), econ=()=>window.TF2GRAND_ECONOMY;
let pending=null;
window.TF2GRAND_ACCOUNT_CASES=async function(action,count){const s=session();if(!s||action!=="direct"||isSpinning||!currentCase||!$("spinner-strip")||(typeof CaseBattle!=="undefined"&&CaseBattle.running))return;count=Math.max(1,Math.min(10,Math.floor(Number(count)||1)));
 if(pending&&pending.token!==s.token)pending=null;
 if(pending&&(pending.body.action!==action||pending.body.caseId!==currentCase.id||pending.body.count!==count))return siteAlert('Retry the previous case action first.');
 if(!pending)pending={token:s.token,body:{action,count,caseId:currentCase.id,requestId:makeItemId()}};
 isSpinning=true;updateCoins();try{const result=await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/cases',{method:'POST',token:s.token,body:pending.body});pending=null;if(session()?.token!==s.token)return;for(const item of result.rewards||[]){if(session()?.token!==s.token)break;await spinToItem(item);if(session()?.token!==s.token)break;const box=$('winner-name');box.className=`winner-active ${qualityClass(item.rarity)}`;box.textContent=`✦ ${item.name}  ·  ⛃ ${money(item.price)}`;}}catch(e){pending=null;if(session()?.token===s.token)await siteAlert(e.message);}finally{isSpinning=false;await econ().refresh();updateCoins();}};
window.addEventListener('tf2grand:accountchange',()=>{pending=null;});
})();
