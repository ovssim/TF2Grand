// Whole-item fee, at most 5% of the gross item pot. Never confiscate an
// over-value item or charge coins to make up an indivisible remainder.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TF2GRAND_ITEM_FEE=api;})(typeof window==='object'?window:this,function(){
 function plan(values){
  if(!Array.isArray(values)||values.some(v=>!Number.isSafeInteger(v)||v<0))throw new Error('Invalid item fee values');
  const gross=values.reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(gross))throw new Error('Item fee value overflow');
  const target=Math.floor(gross/20),eligible=values.map((v,i)=>({v,i})).filter(x=>x.v>0&&x.v<=target).sort((a,b)=>b.v-a.v||a.i-b.i);
  let fee=0,indices=[];for(const x of eligible){if(fee+x.v<=target){fee+=x.v;indices.push(x.i);}}
  // Bounded exact subset search for ordinary inventories, greedy fallback
  // for unusually large pools. Both paths obey the same upper bound.
  if(fee<target&&eligible.length){const dp=new Map([[0,null]]);let steps=0,best=fee;
   outer:for(const x of eligible){for(const [s,prev] of Array.from(dp.entries())){if(++steps>120000||dp.size>=16000)break outer;const n=s+x.v;if(n>target||dp.has(n))continue;const node={i:x.i,prev};dp.set(n,node);if(n>best){best=n;fee=n;indices=[];for(let p=node;p;p=p.prev)indices.push(p.i);if(n===target)break outer;}}}
  }
  return {gross,target,fee,net:gross-fee,indices:indices.sort((a,b)=>a-b)};
 }
 return {plan};
});
