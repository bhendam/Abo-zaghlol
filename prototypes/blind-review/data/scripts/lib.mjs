import { derive } from '/tmp/app/src/derive.js';
import * as ops from '/tmp/app/src/ops.js';
import { appendChecked, checkIntegrity } from '/tmp/app/src/rules.js';
export { derive, checkIntegrity };
export const P=n=>Math.round(n*100);
let k=0;
export function B(today='2026-03-31'){
 const b={L:[],today,get s(){return derive(b.L)},cash:i=>(b.s.cash.get(i)||0)/100,box:i=>b.s.boxes.get(i)?.intact||0,
 do(op,input,opts={}){for(let i=0;i<6;i++){let first=true,id=()=>'x'+(++k);try{const r=ops[op](b.s,input,{today:b.today,now:new Date(1.77e12+k*1e3).toISOString(),newId:id},opts);b.L=appendChecked(b.L,r);return r}catch(e){
   if(opts.raw||!e.code)throw e;
   if(e.code=='NO_CYCLE'&&!opts.toSettled)opts={...opts,openCycle:true};
   else if(e.code=='CONFIRM'&&e.settlementId)opts={...opts,acceptNetDelta:e.netDelta};
   else if(e.code=='CONFIRM'&&e.close!==undefined)opts={...opts,acceptClose:e.close};
   else if(e.code=='CONFIRM'&&e.closedDelta!==undefined)opts={...opts,acceptClosed:e.closedDelta};
   else if(e.code=='PENDING')opts={...opts,acceptPending:true};
   else throw e}}throw Error('loop')}};
 const E=(entityId,kind,x={})=>b.do('setEntity',{entityId,kind,name:entityId,...x});
 E('c1','client',{farmId:'f1'});E('c2','client',{farmId:'f2'});for(const m of['m1','m2','m3'])E(m,'merchant');E('d1','driver');E('d2','driver');E('i1','factory',{price:P(50),farmPrice:P(55)});E('r1','route',{business:'fish',fare:P(700),farmFare:P(800),isDefault:true});
 return b}
export const T=(n,f)=>{try{const r=f();console.log('•',n,'=>',typeof r=='string'?r:JSON.stringify(r))}catch(e){console.log('•',n,'=> ERR',e.code||'',e.message,e.code?'':e.stack)}};
