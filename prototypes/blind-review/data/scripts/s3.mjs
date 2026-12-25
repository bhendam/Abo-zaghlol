import {B,P,T} from './lib.mjs';
const S=(d,a,x={})=>({date:d,farmId:'f1',merchantId:'m1',boxes:10,amount:P(a),...x});
T('تنازل عن المصاريف ثم إلغاء المصروف',()=>{const b=B();b.do('sale',S('2026-03-01',96000));const e=b.do('expense',{date:'2026-03-01',farmId:'f1',category:'عمال',amount:P(1000)})[0];
 b.do('settle',{farmId:'f1',date:'2026-03-06',costTotal:P(400)});const bal=b.cash('f1');b.do('cancel',{id:e.id});const st=b.s.settlements[0];const o={bal,after:b.cash('f1'),costsNow:st.costsNow/100,pending:!!st.pending};
 try{b.do('reconfirm',{id:st.id});o.re='ok'}catch(x){o.re=x.code+' '+x.message}
 b.do('sale',S('2026-03-20',9600));try{b.do('settle',{farmId:'f1',date:'2026-03-21'});o.next='ok'}catch(x){o.next=x.code+' '+x.message}return o});
