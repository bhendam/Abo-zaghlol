// مبدئي: سيناريوهات تاريخ وتصفيات متتالية وتأكيد التصفية
import {B,P,T} from './lib.mjs';
const S=(d,a,x={})=>({date:d,farmId:'f1',merchantId:'m1',boxes:10,amount:P(a),...x});
T('typo old year then forgotten sale goes to which settlement',()=>{const b=B('2026-06-30');
 b.do('sale',S('2026-03-01',96000));b.do('settle',{farmId:'f1',date:'2026-03-10'});
 const [,x]=b.do('sale',S('2025-04-10',50000));const s0=b.s.cycles.get('f1').open.date;
 b.do('edit',{id:x.id,date:'2026-04-10'});const s1=b.s.cycles.get('f1').open.date;
 b.do('settle',{farmId:'f1',date:'2026-04-15'});
 let r;try{b.do('sale',S('2026-03-05',9600),{raw:true})}catch(e){r=e}
 const hit=b.s.settlements.find(q=>q.id==r.settled);
 return {openAfterTypo:s0,openAfterFix:s1,start2:b.s.settlements[1].start,forgottenSaleOf5MarchOfferedTo:hit?.date}});
T('cancel older settlement while a later settlement exists',()=>{const b=B('2026-06-30');
 b.do('sale',S('2026-03-01',96000));const a=b.do('settle',{farmId:'f1',date:'2026-03-10'}).find(r=>r.type=='settlement');b.do('sale',S('2026-04-01',96000));b.do('settle',{farmId:'f1',date:'2026-04-10'});
 b.do('cancel',{id:a.id});const m=b.cash('f1');b.do('sale',S('2026-06-01',9600));return {bal:m,open:b.s.cycles.get('f1').open.date,sales:b.s.cycles.get('f1').sales.map(x=>x.date)}});
T('settle twice same commission after ratio change & edit costs',()=>{const b=B('2026-06-30');b.do('sale',S('2026-03-01',96000));b.do('settle',{farmId:'f1',date:'2026-03-10',num:5,den:100});b.do('sale',S('2026-04-01',96000));return b.do('settle',{farmId:'f1',date:'2026-04-10'}).find(r=>r.type=='settlement').commission/100});
T('rounding small totals',()=>{const o=[];for(const a of [500,599,600,601,1199,1800]){const b=B();b.do('sale',S('2026-03-01',a));o.push([a,b.do('settle',{farmId:'f1',date:'2026-03-10'}).find(r=>r.type=='settlement').commission/100])}return o});
