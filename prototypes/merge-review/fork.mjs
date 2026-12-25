// دمج نسخة بعد تفرّع: موبايلين بدأوا من نفس السجل
import {book,EGP} from '/home/user/Abo-zaghlol/test/helpers.js';
import {chain} from '/home/user/Abo-zaghlol/src/chain.js';
import {exportBook,planImport} from '/home/user/Abo-zaghlol/src/backup.js';
import {derive} from '/home/user/Abo-zaghlol/src/derive.js';
import * as ops from '/home/user/Abo-zaghlol/src/ops.js';
import {appendChecked} from '/home/user/Abo-zaghlol/src/rules.js';
const b=book('2026-12-20');const base=b.ledger;let k=0;const c=()=>({today:'2026-12-20',now:`2026-12-20T1${++k}:00:00.000Z`,newId:()=>crypto.randomUUID()});
const add=(l,o,i)=>appendChecked(l,ops[o](derive(l),i,c()));
const A=add(base,'collect',{merchantId:'m1',amount:EGP(5000)}),B=add(base,'collect',{merchantId:'m1',amount:EGP(5000)});
const f=exportBook((await chain('',B)).map((r,i)=>({...r,seq:i+1})));
const fresh=await planImport(A,f);console.log('دمج متفرّع: دخل',fresh.length,'رصيد المبيع',derive([...A,...fresh]).cash.get('m1')/100,'(التحصيل حصل مرة: -5000)');
