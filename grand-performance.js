/* Phase 5G.1 — opt-in, in-flight-only wallet request sharing. */
(()=>{'use strict';
 const A=window.TF2GRAND_ACCOUNT;
 if(!A||typeof A.api!=='function'||window.TF2GRAND_PERFORMANCE)return;
 const original=A.api.bind(A), flights=new Map();
 const counters={walletRequests:0,joinedWalletRequests:0,invalidations:0};
 function invalidate(){flights.clear();counters.invalidations++;}
 const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
 function api(path,options){
   const opts=options||{};
   const token=opts.token;
   const share=path==='/api/tf2grand/wallet'&&String(opts.method||'GET').toUpperCase()==='GET'&&opts.body===undefined&&typeof token==='string'&&token.length>0&&token===A.getSession()?.token;
   // Other API calls can advance or settle a game even if they use GET.
   // Do not allow a later read to join a read from before such a call.
   if(!share){invalidate();return Promise.resolve().then(()=>original(path,options)).finally(invalidate);}
   let flight=flights.get(token);
   if(flight){counters.joinedWalletRequests++;return flight.then(clone);}
   counters.walletRequests++;
   flight=Promise.resolve().then(()=>original(path,options));
   flights.set(token,flight);
   const cleanup=()=>{if(flights.get(token)===flight)flights.delete(token);};
   flight.then(cleanup,cleanup);
   return flight.then(clone);
 }
 A.api=api;
 let lastToken=A.getSession()?.token||null;
 window.addEventListener('tf2grand:accountchange',()=>{const next=A.getSession()?.token||null;if(next!==lastToken){lastToken=next;invalidate();}});
 window.TF2GRAND_PERFORMANCE=Object.freeze({invalidate,stats:()=>({...counters,inFlightWalletRequests:flights.size})});
})();
