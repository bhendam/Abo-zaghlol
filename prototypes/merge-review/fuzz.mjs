// عمليات عشوائية متخيّلة: كل سجل مقبول لازم يرجع من نسخته، وكل تراجع يرجّع الأرصدة
import {book,EGP} from '/home/user/Abo-zaghlol/test/helpers.js';
import {derive} from '/home/user/Abo-zaghlol/src/derive.js';
import {appendChecked,checkIntegrity} from '/home/user/Abo-zaghlol/src/rules.js';
import {plan} from '/home/user/Abo-zaghlol/src/run.js';
let seed=+process.argv[2]||1;const R=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,P=a=>a[Math.floor(R()*a.length)];
const see=s=>JSON.stringify([[...s.cash].filter(x=>x[1]).sort(),[...s.boxes].filter(([,v])=>v.intact||v.damaged).map(([k,v])=>[k,v.intact,v.damaged]).sort(),s.settlements.map(t=>[t.id,t.totalNow,t.commissionNow])]);
const okc={},bad={},undoBad={};
for(let k=0;k<+process.argv[3];k++){const b=book('2026-12-20');let L=b.ledger;
 for(let i=0;i<40;i++){const s=derive(L),live=s.live.filter(r=>!['entity','cycle_open'].includes(r.type)),any=P(live),f=P(['f1','f2']),m=P(['m1','m2']),amt=EGP(1+Math.floor(R()*9000)),date='2026-12-'+(10+Math.floor(R()*11));
  const o=P([['sale',{date,farmId:f,merchantId:m,boxes:Math.floor(R()*20),amount:R()<.2?0:amt}],['sale',{date,farmId:f,merchantId:m,driverId:'d1',boxes:3,amount:amt}],['collect',{date,merchantId:m,amount:amt}],['expense',{date,farmId:f,category:'عمال',amount:amt}],['ice',{date,farmId:f,factoryId:'i1',qty:3,supplierPrice:100}],['settle',{farmId:f,...(R()<.5?{costTotal:EGP(Math.floor(R()*900))}:{})}],['openCycle',{farmId:f}],any&&['cancel',{id:any.id}],any&&['cancel',{id:any.id}],any&&['edit',{id:any.id,amount:amt}],any&&['edit',{id:any.id,amount:amt}],any&&['confirmIce',{id:any.id}],['confirmSettlement',{settlementId:s.settlements[0]?.id,id:s.settlements[0]?.id}],['undo',{opId:s.idx.lastOp}]].filter(Boolean));
  const ctx=()=>b.ctx();let recs,opts={acceptPending:true};
  const go=()=>plan(L,[{op:o[0],input:o[1],opts}],ctx());
  try{try{recs=go()}catch(e){const d=e.delta??e.netDelta??e.extra?.delta;if(d===undefined)throw e;opts.acceptNetDelta=d;recs=go()}
   const n=appendChecked(L,recs);
   if(o[0]!=='undo'){const u=appendChecked(n,plan(n,[{op:'undo',input:{opId:recs[0].opId}}],ctx()));if(see(derive(u))!==see(s))undoBad[o[0]]=(undoBad[o[0]]||0)+1;}
   L=n;okc[o[0]]=(okc[o[0]]||0)+1;if(opts.acceptNetDelta!==undefined)okc['متصفّي '+o[0]]=(okc['متصفّي '+o[0]]||0)+1;
   try{checkIntegrity(L);if(see(derive(L))!==see(derive(JSON.parse(JSON.stringify(L)))))throw Error('diff')}catch(e){const key=o[0]+' '+(e.code||'')+' '+e.message;bad[key]=(bad[key]||0)+1;break}
  }catch(e){const c='رفض '+o[0]+' '+(e.code||e.message);okc[c]=(okc[c]||0)+1}}}
console.log(okc,'\nسجل مقبول مابيرجعش:',bad,'\nتراجع غلط:',undoBad);
