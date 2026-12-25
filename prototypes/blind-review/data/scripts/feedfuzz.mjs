// علف: حساب مستقل للموردين والعملاء والصافي والمخزن وتكلفة التشغيلات
import {B,P,derive,checkIntegrity} from './lib.mjs';import {feedNet,feedClient,feedSupplier,feedAtSettlement} from '/tmp/app/src/feed.js';
const seed=+process.argv[2]||1,runs=+process.argv[3]||60,steps=130;const bad=new Map(),codes={};const note=(k,x)=>{bad.has(k)||bad.set(k,[]);bad.get(k).push(x)};
const amt=r=>r.price===undefined?r.amount||0:Math.floor((r.price*r.kg*2+1000)/2000);
for(let run=0;run<runs;run++){let z=seed*777+run;const R=()=>{z=(z*1664525+1013904223)>>>0;return z/2**32},ri=n=>Math.floor(R()*n),pk=a=>a[ri(a.length)];
 const b=B();b.do('setEntity',{entityId:'s1',kind:'feed_supplier',name:'م1'});b.do('setEntity',{entityId:'s2',kind:'feed_supplier',name:'م2',maker:true});b.do('setEntity',{entityId:'t1',kind:'feed_type',name:'16'});b.do('setEntity',{entityId:'r2',kind:'route',name:'نقل علف',business:'feed',fare:P(300),isDefault:true});
 const day=()=>'2026-03-'+String(1+ri(31)).padStart(2,'0');let F=new Map(),hist=[],ord=0;
 const roots=t=>[...F].filter(([,v])=>v.r.type==t);
 for(let i=0;i<steps;i++){const x=R(),d=day();let op,inp;
  if(x<.2){op='feedLine';const k=ri(3);inp={date:d,supplierId:pk(['s1','s2','OFFICE']),name:'بند',...(k==0?{amount:P(100+ri(5000))}:k==1?{kg:1+ri(9000),price:R()<.1?undefined:P(5000+ri(9000))}:{name:undefined,kg:1+ri(9000),price:P(9000+ri(9000)),feedTypeId:'t1',salePrice:P(20000)})}}
  else if(x<.3){const L=roots('feed_line').filter(([,v])=>!v.r.feedTypeId);if(!L.length)continue;op='feedBatch';const ps=[...new Set([pk(L)[0],pk(L)[0]])];inp={date:d,feedTypeId:'t1',makerId:'s2',kg:R()<.85?1+ri(9000):undefined,salePrice:P(21000),parts:ps.map(l=>{const r=F.get(l).r,q=R();return q<.4?{line:l}:r.kg?{line:l,kg:1+ri(r.kg)}:{line:l,amount:1+ri(r.amount)}})}}
  else if(x<.5){const S=[...b.s.feed.sources.keys()];if(!S.length)continue;op='feedSale';inp={date:d,clientId:pk(['c1','c2']),source:pk(S),kg:1+ri(3000),price:R()<.3?P(15000+ri(9999)):undefined,driverId:R()<.4?'d1':undefined}}
  else if(x<.57){const S=roots('feed_sale');if(!S.length)continue;const[id,v]=pk(S);op='feedReturn';inp={date:v.r.date,saleId:id,kg:1+ri(v.r.kg),price:R()<.2?P(10000):undefined}}
  else if(x<.63){op='feedCollect';inp={date:d,clientId:pk(['c1','c2']),amount:P(1+ri(5000))}}
  else if(x<.68){op='payFeedSupplier';inp={date:d,supplierId:pk(['s1','s2']),amount:P(1+ri(9000))}}
  else if(x<.70){op='openFeed';inp={date:d,supplierId:pk(['s1','s2']),amount:P(ri(9999)-3000)}}
  else if(x<.73){const S=[...b.s.feed.sources.keys()];if(!S.length)continue;op='feedClear';inp={date:d,source:pk(S)}}
  else if(x<.77){op='closeFeedCycle';const c=pk(['c1','c2']);inp={clientId:c,date:'2026-03-31',amount:b.s.feed.clients.get(c)?.left||0}}
  else if(x<.79){op='feedTrip';inp={date:d,driverId:'d1'}}
  else if(x<.9){const S=[...F].filter(([,v])=>['feed_line','feed_sale','feed_collection','feed_batch','feed_payment','feed_return'].includes(v.r.type));if(!S.length)continue;const r=pk(S)[1].r;op='edit';inp={id:r.id,note:'سبب'};if(R()<.4)inp.date=d;if(r.kg)inp.kg=1+ri(5000);if(r.price&&r.type!='feed_return')inp.price=P(9000+ri(9999));if(r.amount)inp.amount=P(1+ri(5000))}
  else if(x<.97){const S=[...F].filter(([,v])=>v.r.type.startsWith('feed')||v.r.type=='opening_feed');if(!S.length)continue;op='cancel';inp={id:pk(S)[1].r.id,note:'سبب'}}
  else{const o=b.s.idx.lastOp;if(!hist.length)continue;b.do('undo',{opId:o});F=hist.pop();check('undo');continue}
  let recs;const n=b.L.length;try{recs=b.do(op,inp)}catch(e){codes[op+':'+(e.code||'CRASH '+e.message)]=(codes[op+':'+(e.code||'CRASH '+e.message)]||0)+1;if(!e.code)note('crash',[run,i,op,inp,e.stack.slice(0,300)]);continue}
  hist.push(F);F=new Map(F);for(const r of recs)if(r.type=='void'){for(const[k,v]of F)if(v.r.id==r.voidOf)F.delete(k)}else if(r.replaces){for(const[k,v]of F)if(v.r.id==r.replaces)F.set(k,{...v,r})}else F.set(r.id,{r,o:ord++});check(op,inp)}
 function check(op,inp){const s=b.s,sup={},cl={},rows=[...F].map(([id,v])=>({id,...v})).sort((a,b)=>a.r.date<b.r.date?-1:a.r.date>b.r.date?1:a.o-b.o);let dist=0,supply=0,car=0;
  for(const{r}of rows){if(r.type=='feed_line'){supply+=amt(r);if(r.supplierId!='OFFICE')sup[r.supplierId]=(sup[r.supplierId]||0)+amt(r)}else if(r.type=='opening_feed')sup[r.supplierId]=(sup[r.supplierId]||0)+r.amount;else if(r.type=='feed_payment')sup[r.supplierId]=(sup[r.supplierId]||0)-r.amount;
   else if(r.type=='feed_sale'){dist+=amt(r);car+=r.freight||0;cl[r.clientId]=(cl[r.clientId]||0)+amt(r)+(r.freight||0)}else if(r.type=='feed_return'){const q=F.get(r.saleId).r,a=amt({kg:r.kg,price:r.price??q.price});dist-=a;cl[q.clientId]=(cl[q.clientId]||0)-a}else if(r.type=='feed_collection')cl[r.clientId]=(cl[r.clientId]||0)-r.amount;else if(r.type=='feed_close')cl[r.clientId]=0;else if(r.type=='feed_trip')car+=r.fare}
  for(const k of['s1','s2']){if((s.feed.suppliers.get(k)||0)!==(sup[k]||0))note('مورد',[run,op,inp,s.feed.suppliers.get(k),sup[k]]);if(feedSupplier(s,k).closing!==(sup[k]||0))note('كشف مورد',[run,op])}
  for(const k of['c1','c2']){if((s.feed.clients.get(k)?.left||0)!==(cl[k]||0))note('عميل',[run,op,inp,s.feed.clients.get(k)?.left,cl[k]]);if(feedClient(s,k).left!==(s.feed.clients.get(k)?.left||0))note('كشف عميل',[run,op])}
  const n=feedNet(s);if(n.net!==dist-supply)note('صافي',[run,op,n.net,dist-supply]);if((s.cash.get('d1')||0)!==car)note('سواق',[run,op]);
  // حفظ القيمة: تكلفة البنود = المتاخد + الفاضل، لما مافيش استهلاك زيادة
  for(const l of s.feed.lines.values())if(!l.feedTypeId&&l.left>=0){const used=l.amount-l.leftAmount;if(used<0||used>l.amount)note('توزيع بند',[run,op])}
  const over=[...s.feed.lines.values()].some(l=>l.left<0);if(!over){let c=0,a=0;for(const q of s.feed.sources.values())c+=q.cost;for(const l of s.feed.lines.values())a+=l.amount-(l.feedTypeId?0:l.leftAmount);if(c!==a)note('تكلفة التشغيلات ≠ المستخدم',[run,op,c,a])}
  let st=0;const half=feedNet(s,{to:'2026-03-15'}),hb=feedNet(s,{from:'2026-03-16'});if(half.net+hb.net!==n.net)note('صافي المدد لا يجمع',[run,op])
 }
 checkIntegrity(b.L)}
for(const[k,v]of bad){console.log('!!',k,v.length);v.slice(0,2).forEach(x=>console.log('  ',JSON.stringify(x)))}console.log(codes,'done');
