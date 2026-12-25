// تصفية مزرعة تانية بتأثر على حساب المزرعة دي؟ بيانات متخيّلة. المفروض السطرين في كل زوج زي بعض
import {book,EGP} from '/home/user/Abo-zaghlol/test/helpers.js';import {settleSuggestion} from '/home/user/Abo-zaghlol/src/settle.js';import {statement} from '/home/user/Abo-zaghlol/src/derive.js';
const S=(b,f,d,a,m='m1')=>b.do('sale',{date:d,farmId:f,merchantId:m,boxes:1,amount:EGP(a)});
for(const other of [false,true]){const b=book('2026-12-24');S(b,'f1','2026-12-10',10000);b.do('payFarm',{date:'2026-12-12',farmId:'f1',amount:EGP(3000)});
 if(other){S(b,'f2','2026-12-15',5000);b.do('settle',{farmId:'f2',date:'2026-12-20'})}
 const g=settleSuggestion(b.s,{farmId:'f1'});console.log('تصفية مزرعة تانية:',other,'| من قبل',g.before/100,'مدفوع',g.paid/100,'باقي',g.left/100,'| سطور تصفية في كشف f1:',statement(b.s,'f1').filter(r=>r.type=='settlement').length)}
for(const first of ['sale','expense'])for(const other of [false,true]){const b=book('2026-12-24');const x=S(b,'f1','2026-12-10',10000);b.do('settle',{farmId:'f1',date:'2026-12-10'});const due=b.cash('f1');
 if(first=='sale')S(b,'f1','2026-12-13',8000);else{S(b,'f1','2026-12-13',1);b.do('expense',{farmId:'f1',date:'2026-12-13',category:'عمال',amount:EGP(6000)})}
 if(other){S(b,'f2','2026-12-15',5000);b.do('settle',{farmId:'f2',date:'2026-12-20'})}
 b.do('payFarm',{date:'2026-12-22',farmId:'f1',amount:due});
 for(const to of [9000]){let d;try{b.do('edit',{id:x.id,amount:EGP(to)})}catch(e){d=e.netDelta;b.do('edit',{id:x.id,amount:EGP(to)},{acceptNetDelta:d})}
 const st=b.s.settlements.find(s=>s.farmId=='f1');let c=0;try{b.do('reconfirm',{id:st.id})}catch(e){c=e.close}console.log(first,'تصفية تانية:',other,'فرق',d/100,'بره البرنامج',c/100);if(c)b.do('reconfirm',{id:st.id},{acceptClose:c});console.log('   رصيد f1 بعد التأكيد',b.cash('f1')/100)}}
