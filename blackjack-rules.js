/* Phase 5C independent rules engine. No wallet or UI side effects. */
(function(root){
'use strict';
function value(cards){let n=0,a=0;for(const c of cards){if(c.rank==='A'){n+=11;a++;}else n+=rank(c);}while(n>21&&a-- >0)n-=10;return n;}
function rank(c){return c.rank==='A'?11:['J','Q','K'].includes(c.rank)?10:Number(c.rank);}
function draw(g){if(!g.shoe.length)throw Error('Shoe exhausted');return g.shoe.pop();}
function hand(cards,stake,split=false){return {cards,stake,split,done:false};}
function settle(g){if(g.finished)return;const natural=g.dealer.length===2&&value(g.dealer)===21; if(!natural&&g.hands.some(h=>value(h.cards)<=21&&!(h.cards.length===2&&!h.split&&value(h.cards)===21)))while(value(g.dealer)<17)g.dealer.push(draw(g));const d=value(g.dealer);for(const h of g.hands){const p=value(h.cards),bj=!h.split&&h.cards.length===2&&p===21;h.result=p>21?'loss':natural?(bj?'push':'loss'):bj||d>21||p>d?'win':p===d?'push':'loss';h.payout=h.result==='loss'?0:h.result==='push'?h.stake:Math.round(h.stake*(bj?2.5:2));h.done=true;}g.finished=true;g.payout=g.hands.reduce((s,h)=>s+h.payout,0);}
function advance(g){while(g.turn<g.hands.length&&g.hands[g.turn].done)g.turn++;if(g.turn===g.hands.length)settle(g);}
function start(shoe,stake){if(!Number.isSafeInteger(stake)||stake<1||stake>Math.floor(Number.MAX_SAFE_INTEGER/8))throw Error('Invalid stake');const g={shoe:shoe.map(c=>({...c})),dealer:[],hands:[hand([],stake)],turn:0,finished:false,payout:0};for(let i=0;i<2;i++){g.hands[0].cards.push(draw(g));g.dealer.push(draw(g));}if(value(g.hands[0].cards)===21||value(g.dealer)===21)settle(g);return g;}
function options(g,available){const h=g.hands[g.turn];const active=!g.finished&&h&&!h.done;return {hit:!!active,stand:!!active,double:!!(active&&h.cards.length===2&&available>=h.stake),split:!!(active&&g.hands.length===1&&h.cards.length===2&&rank(h.cards[0])===rank(h.cards[1])&&available>=h.stake)};}
function act(state,action,available=0){const g=JSON.parse(JSON.stringify(state)),o=options(g,available);if(!Object.prototype.hasOwnProperty.call(o,action)||!o[action])throw Error('Action unavailable');const h=g.hands[g.turn];let debit=0;if(action==='split'){debit=h.stake;const [a,b]=h.cards;g.hands=[hand([a,draw(g)],h.stake,true),hand([b,draw(g)],h.stake,true)];for(const x of g.hands)x.done=a.rank==='A'||value(x.cards)===21;}else if(action==='stand')h.done=true;else{if(action==='double'){debit=h.stake;h.stake*=2;}h.cards.push(draw(g));h.done=action==='double'||value(h.cards)>=21;}advance(g);return {game:g,debit};}
function publicState(g){const copy=JSON.parse(JSON.stringify(g));delete copy.shoe;if(!copy.finished)copy.dealer=copy.dealer.slice(0,1);return copy;}
const api={value,start,options,act,publicState};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TF2BlackjackRules=api;
})(typeof window!=='undefined'?window:this);
