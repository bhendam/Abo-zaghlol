import {book,EGP} from '/home/user/Abo-zaghlol/test/helpers.js';
import {derive} from '/home/user/Abo-zaghlol/src/derive.js';
import * as ops from '/home/user/Abo-zaghlol/src/ops.js';
import {appendChecked} from '/home/user/Abo-zaghlol/src/rules.js';
const f={farmId:'f1'};
{const b=book('2026-12-20');b.do('sale',{...f,merchantId:'m1',boxes:10,amount:EGP(9600)});b.do('expense',{...f,amount:EGP(500),category:'عمال'});
 const before=b.cash('f1')/100;const r=b.do('settle',{...f,costTotal:EGP(800)});
 const st=b.s.settlements[0];b.do('cancel',{id:st.id});console.log('1 إلغاء تصفية فيها فرق مصاريف: قبل',before,'بعد',b.cash('f1')/100);}
{const b=book('2026-12-20');const L=b.ledger;const c={today:'2026-12-20',now:'2025-01-01T00:00:00.000Z',newId:()=>crypto.randomUUID()};
 const l2=appendChecked(L,ops.setEntity(derive(L),{entityId:'m1',name:'اسم جديد'},c));console.log('2 ساعة الموبايل رجعت، الاسم:',derive(l2).idx.entities.get('m1').name);
 const l3=appendChecked(L,ops.removeEntity(derive(L),{entityId:'m2'},c));console.log('2ب حذف m2 والساعة راجعة:',derive(l3).idx.entities.get('m2').deleted);}
{const b=book('2026-12-20');const s=b.do('sale',{...f,merchantId:'m1',boxes:10,amount:EGP(9600)});b.do('edit',{id:s.id,amount:EGP(5000)});const cur=b.s.live.find(r=>r.type==='sale');b.do('cancel',{id:cur.id});console.log('3 تراجع عن تعديل بالإلغاء، البيعة:',b.cash('m1')/100,'(المطلوب 9600)');}
{const b=book('2026-12-20');for(const [k,v] of [['expense',{...f,amount:100,category:'عمال'}],['ice',{factoryId:'i1',qty:3,supplierPrice:100}],['sale',{...f,merchantId:'m1',boxes:1,date:'2062-01-01'}]]){try{b.do(k,v);console.log('4',k,'اتقبل')}catch(e){console.log('4',k,e.message)}}}
{const b=book('2026-12-20');const i=b.do('ice',{...f,factoryId:'i1',qty:3,supplierPrice:100});b.do('expense',{...f,amount:100,category:'x'});try{b.do('confirmDay',f)}catch(e){console.log('5',e.message)}}
console.log(Object.keys(ops).join(' '));
