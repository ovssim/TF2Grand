(()=>{
'use strict';
const session=()=>window.TF2GRAND_ACCOUNT?.getSession(),econ=()=>window.TF2GRAND_ECONOMY;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const api=(s,path,body)=>window.TF2GRAND_ACCOUNT.api('/api/tf2grand/cases'+path,{method:'POST',token:s.token,body});
const key=s=>'tf2grand-case-pending-'+(s.record?.id||s.player?.id||s.token);
async function claim(s,body){while(session()?.token===s.token){const r=await api(s,'/claim',{requestId:body.requestId});if(!r.waiting)return r;await sleep(Math.max(50,r.waitMs));}}
window.TF2GRAND_ACCOUNT_CASES=async function(action,count){const s=session();if(!s||action!=='direct'||isSpinning||!currentCase||(typeof CaseBattle!=='undefined'&&CaseBattle.running))return;
 const k=key(s);let body;try{body=JSON.parse(localStorage.getItem(k)||'null');}catch(_){};
 if(!body)body={action,count:Math.max(1,Math.min(10,Math.floor(Number(count)||1))),caseId:currentCase.id,quick:caseQuick(),requestId:makeItemId()};
 if(body.caseId!==currentCase.id)return siteAlert('Select the previous case to recover its opening.');
 localStorage.setItem(k,JSON.stringify(body));isSpinning=true;updateCoins();
 try{const result=await api(s,'',body);if(session()?.token!==s.token)return;await econ().refresh();updateCoins();
 for(const item of result.rewards||[]){if(session()?.token!==s.token)return;await spinToItem(item,body.quick,true);if(session()?.token!==s.token)return;const box=$('winner-name');box.className=`winner-active ${qualityClass(item.rarity)}`;box.textContent=`✦ ${item.name}  ·  ⛃ ${money(item.price)}`;}
 if(await claim(s,body))localStorage.removeItem(k);
 }catch(e){if(session()?.token===s.token){if(/Not enough virtual coins|Unknown case|Invalid case request|Invalid catalog/.test(e.message))localStorage.removeItem(k);await siteAlert(e.message);}}finally{isSpinning=false;await econ().refresh();updateCoins();}};
})();
