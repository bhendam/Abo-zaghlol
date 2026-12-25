import {B,P,derive,checkIntegrity} from './lib.mjs';
import { accountStatement, statement } from '/tmp/app/src/derive.js';
import { figures } from '/tmp/app/docs/app/figures.js';
import { alerts } from '/tmp/app/src/alerts.js';
import { buyerAges } from '/tmp/app/src/buyers.js';
import { monthSummary, periodSummary } from '/tmp/app/src/report.js';
let seed=+process.argv[2]||1,runs=+process.argv[3]||40,steps=+process.argv[4]||150;
const problems=new Map(),codes=new Map();const note=(k,x)=>{if(!problems.has(k))problems.set(k,[]);problems.get(k).push(x)};
for(let run=0;run<runs;run++){let z=seed*1000+run;const R=()=>{z=(z*1664525+1013904223)>>>0;return z/2**32},ri=n=>Math.floor(R()*n),pk=a=>a[ri(a.length)];
 const b=B('2026-03-31'),day=()=>'2026-03-'+String(1+ri(31)).padStart(2,'0');
 // oracle: facts by root, with creation order
 let F=new Map(),ord=0,hist=[];
 const F_=['f1','f2'],M=['m1','m2','m3'];
 const farmCharge=r=>r.type=='expense'?r.amount:r.type=='expense_cut'?-r.amount:r.type=='ice'?(r.confirmed?r.qty*r.farmPrice:0):r.type=='trip'&&r.farmId?r.farmFare:0;
 const absorb=recs=>{const G=new Map(F);for(const r of recs){if(r.type=='void'){for(const[k,v]of G)if(v.r.id==r.voidOf){G.delete(k);if(v.r.type=='settlement')for(const[k2,v2]of G){if(v2.r.settlementId==v.r.id)G.delete(k2)}}}
   else if(r.replaces){for(const[k,v]of G)if(v.r.id==r.replaces)G.set(k,{...v,r})}else G.set(r.id,{r,o:ord++})}return G};
 const oracle=G=>{const c={},add=(k,v)=>c[k]=(c[k]||0)+v;const rows=[...G.values()];
  const commNow=new Map();
  for(const{r}of rows){switch(r.type){case'sale':add(r.merchantId,r.amount);add(r.farmId,r.amount);break;case'collection':case'discount':add(r.merchantId,-r.amount);break;case'farm_payment':add(r.farmId,-r.amount);break;case'driver_advance':case'driver_payment':add(r.driverId,-r.amount);break;case'factory_payment':add(r.factoryId,-r.amount);break;case'ice':add(r.factoryId,r.qty*r.supplierPrice);add(r.farmId,-farmCharge(r));break;case'trip':add(r.driverId,r.supplierFare);if(r.farmId)add(r.farmId,-r.farmFare);break;case'expense':add(r.farmId,-r.amount);break;case'expense_cut':add(r.farmId,r.amount);break;case'opening_cash':case'forgive':add(r.entityId,r.type=='forgive'?-r.amount:r.amount);break;case'settlement_confirm':add(r.farmId,-r.closed);break}
   if(r.type=='settlement'){const late=rows.filter(x=>x.r.type=='sale'&&x.r.lateTo==r.id).map(x=>x.r.root||x.r.id);const roots=[...new Set([...r.sales,...late])];let t=0;for(const k of roots)t+=G.get(k)?.r.amount||0;const auto=x=>{const e=x*4/96/5000;return Math.floor(e+0.5+1e-9)*5000};const man=r.commission-auto(r.total);const cm=t===0?0:Math.max(0,auto(t)+man);commNow.set(r.id,cm);add(r.farmId,-cm)}}
  // boxes
  const bx={},bd={WH:0},ab=(k,a,d=0)=>{bx[k]=(bx[k]||0)+a;bd[k]=(bd[k]||0)+d};let un=0;
  rows.sort((a,q)=>a.r.date<q.r.date?-1:a.r.date>q.r.date?1:((a.r.type.startsWith('opening')?-1:a.o)-(q.r.type.startsWith('opening')?-1:q.o)));
  for(const{r}of rows){if(r.type=='sale'){ab(r.farmId,-r.boxes);ab(r.merchantId,r.boxes)}else if(r.type=='box'){const u=r.unsorted||0;un+=u;if(r.from=='WH'||r.from[0]=='#')ab(r.from,-r.intact,-r.damaged);else ab(r.from,-r.intact-r.damaged-u);ab(r.to,r.intact,r.damaged)}else if(r.type=='box_swap')ab('WH',r.intact,-r.damaged);else if(r.type=='box_fix')ab('WH',r.to=='intact'?r.count:-r.count,r.to=='intact'?-r.count:r.count);else if(r.type=='opening_box')ab(r.loc,r.intact,r.damaged||0);else if(r.type=='audit'){bx[r.loc]=r.intact;if(r.damaged!==undefined)bd[r.loc]=r.damaged}}
  return{c,bx,bd,un,commNow}};
 for(let i=0;i<steps;i++){const d=day(),am=()=>P(50*(1+ri(2000)))+(R()<.2?ri(100):0),x=R();let op,inp,before=b.L;
  if(x<.25){op='sale';inp={date:d,farmId:pk(F_),merchantId:pk(M),driverId:R()<.7?pk(['d1','d2']):undefined,boxes:ri(80),amount:R()<.15?0:am()}; if(!inp.boxes&&!inp.amount)continue}
  else if(x<.31){op='collect';inp={date:d,merchantId:pk(M),amount:am()}}
  else if(x<.35){op='payFarm';inp={date:d,farmId:pk(F_),amount:am()}}
  else if(x<.40){op='ice';inp={date:d,farmId:pk(F_),factoryId:'i1',qty:1+ri(100)}}
  else if(x<.44){op='expense';inp={date:d,farmId:pk(F_),category:'ع',amount:am()/10|0||1}}
  else if(x<.48){op='trip';inp={date:d,driverId:pk(['d1','d2']),farmId:R()<.7?pk(F_):undefined,routeId:'r1'}}
  else if(x<.52){const q=b.s.live.filter(r=>r.type=='ice'&&!r.confirmed);if(!q.length)continue;op='confirmIce';inp={id:pk(q).id}}
  else if(x<.60){const f=pk(['WH',...F_,...M]),t=pk(['WH',...F_,...M]);op='box';const u=t=='WH'&&f!='WH'&&R()<.3;inp={date:d,from:f,to:t,...(u?{unsorted:1+ri(40)}:{intact:1+ri(40),damaged:t=='WH'&&f!='WH'?ri(4):0})}}
  else if(x<.62){const q=b.s.live.filter(r=>r.unsorted);if(!q.length)continue;const r=pk(q);op='sortBoxes';inp={id:r.id,damaged:ri(r.unsorted+1)}}
  else if(x<.65){op='audit';const l=pk(['WH',...M,...F_]);inp={date:d,loc:l,intact:ri(200),...(l=='WH'?{damaged:ri(9)}:{})}}
  else if(x<.67){op=pk(['openCash','openBox']);inp=op=='openCash'?{entityId:pk([...M,...F_,'d1','i1']),amount:am()*(R()<.2?-1:1),date:d}:{loc:pk(['WH',...M,...F_]),intact:ri(100),date:d}}
  else if(x<.72){op='settle';const f=pk(F_),s=b.s,c=s.cycles.get(f);if(!c.sales.length)continue;inp={farmId:f,date:c.sales.at(-1).date};if(R()<.3)inp.commission=P(50*ri(100));if(R()<.2)inp.costTotal=P(ri(5000))}
  else if(x<.76){const q=b.s.settlements.filter(s=>s.pending);if(!q.length)continue;op='reconfirm';inp={id:pk(q).id}}
  else if(x<.88){const q=b.s.live.filter(r=>['sale','collection','ice','expense','trip','box','farm_payment','audit','opening_cash'].includes(r.type));if(!q.length)continue;const r=pk(q);op='edit';inp={id:r.id};if(R()<.3)inp.date=d;if('amount'in r)inp.amount=r.type=='sale'&&R()<.1?0:am();if(r.type=='ice')inp.qty=1+ri(100);if(r.type=='trip')inp.supplierFare=am();if(r.type=='box'&&!r.unsorted)inp.intact=1+ri(50);if(r.type=='sale'&&R()<.3)inp.merchantId=pk(M);if(r.farmId&&R()<.15)inp.farmId=pk(F_)}
  else if(x<.97){const q=b.s.live.filter(r=>!['commission_adjust','late_cost','feed_deduct'].includes(r.type));if(!q.length)continue;op='cancel';inp={id:pk(q).id}}
  else{const o=b.s.idx.lastOp;if(!o||hist.length<1)continue;b.do('undo',{opId:o});F=hist.pop();check('undo');continue}
  let recs;try{recs=b.do(op,inp)}catch(e){const k=op+':'+(e.code||'CRASH '+e.message);codes.set(k,(codes.get(k)||0)+1);if(!e.code)note('crash',[run,i,op,inp,e.stack]);if(b.L!==before)note('ledger changed on error',[run,i]);continue}
  hist.push(F);F=absorb(recs);check(op,inp);
  function check(op,inp){const s=b.s,o=oracle(F);for(const k of new Set([...Object.keys(o.c),...s.cash.keys()]))if((o.c[k]||0)!==(s.cash.get(k)||0)){note('cash',[run,i,op,inp,k,'oracle',o.c[k]/100,'app',s.cash.get(k)/100]);break}
   for(const k of['WH',...F_,...M]){const a=s.boxes.get(k)||{intact:0,damaged:0};if((o.bx[k]||0)!==a.intact||(o.bd[k]||0)!==a.damaged)note('box',[run,i,op,inp,k,o.bx[k],o.bd[k],a])}
   if(o.un!==s.unsorted)note('unsorted',[run,i]);
   for(const k of[...F_,...M,'d1','i1']){const a=accountStatement(s,k);if(a.closing!==(s.cash.get(k)||0))note('statement',[run,i,k]);const p=accountStatement(s,k,{from:'2026-03-10',to:'2026-03-20'}),q=accountStatement(s,k,{to:'2026-03-20'}),y=derive(b.L,{asOf:'2026-03-20'});if(p.closing!==q.closing||q.closing!==(y.cash.get(k)||0))note('statement vs asOf',[run,i,op,k,q.closing/100,(y.cash.get(k)||0)/100]);if((y.boxes.get(k)?.intact||0)!==q.closingBoxes.intact)note('box asOf',[run,i,k])}
   for(const f of F_){const c=s.cycles.get(f);if(c.sales.length&&!c.open)note('sales without cycle',[run,i,op,inp,f])
     for(const x of c.sales)if(c.open&&x.date<c.open.date)note('sale before cycle',[run,i,op])}
   if(i%25==0){checkIntegrity(b.L);const g=figures(b.L,{today:'2026-03-31'});alerts(s,{today:'2026-03-31'});for(const st of g.X.live.filter(r=>r.type=='settle')){const z=g.BK.setB(st);const lastOne=!s.live.some(r=>r.type=='settlement'&&r.farmId==st.f&&(r.date>st.date));
      const alone=!s.cycles.get(st.f).open&&lastOne&&!s.cycles.get(st.f).costs.length&&s.settlements.filter(q=>q.farmId==st.f&&q.date==st.date).length==1;
      if(alone&&z.left!==(s.cash.get(st.f)||0))note('settlement paper left != balance',[run,i,st.f,z,s.cash.get(st.f)/100])}
     for(const [id,a] of buyerAges(s,{today:'2026-03-31'}))if(a.balance!==a.recent.owed+a.older.owed)note('ages',[run,i])}
  }}
 checkIntegrity(b.L)}
for(const[k,v]of problems){console.log('!!',k,v.length);for(const x of v.slice(0,3))console.log('   ',JSON.stringify(x))}
console.log('refusals',Object.fromEntries([...codes].sort((a,b)=>b[1]-a[1]).slice(0,25)));console.log('done');
