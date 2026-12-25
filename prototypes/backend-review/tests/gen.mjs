// دفتر كبير متخيّل: كل حركة بتعدّي على checkNext الحقيقية
import { checkNext, indexAdd, newIndex } from '/home/user/pr1/src/rules.js';
import { commissionOf, farmCharge } from '/home/user/pr1/src/money.js';
import { chain } from '/home/user/pr1/src/chain.js';
import { addDays } from '/home/user/pr1/src/dates.js';
export async function gen(years, {clients=120, perDay=4}={}) {
  const x = newIndex(), out = []; let n = 0, seed = 7;
  const R = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
  const uuid = () => { n++; const h = (n*2654435761>>>0).toString(16).padStart(8,'0'); return `${h}-1a2b-4c3d-8e4f-${(n*99991).toString(16).padStart(12,'0')}`; };
  let date = '2022-01-01', t0 = Date.parse('2022-01-01T06:00:00Z');
  const put = (type, f, op=uuid()) => { const r = { id: uuid(), opId: op, type, date, createdAt: new Date(t0 + n*1000).toISOString(), ...f }; checkNext(x, r); indexAdd(x, r); out.push(r); return r; };
  for (let i=0;i<clients;i++){ const c=uuid(), f='f'+i; put('entity',{entityId:c,kind:'client',name:'عميل متخيّل '+i}); put('entity',{entityId:f,kind:'farm',clientId:c,name:'مزرعة '+i,isDefault:true}); }
  for (let i=0;i<30;i++) put('entity',{entityId:'m'+i,kind:'merchant',name:'مبيع '+i});
  for (let i=0;i<10;i++) put('entity',{entityId:'d'+i,kind:'driver',name:'سواق '+i});
  put('entity',{entityId:'i0',kind:'factory',name:'مصنع',price:5000,farmPrice:5500}); put('entity',{entityId:'r0',kind:'route',name:'سروح',business:'fish',fare:70000,farmFare:80000,isDefault:true});
  const cyc = new Map();
  for (let d=0; d<years*365; d++) {
    date = addDays('2022-01-01', d); t0 = Date.parse(date+'T06:00:00Z') - n*1000 + (d%7)*1000;
    for (let l=0;l<perDay;l++){ const f='f'+R(clients), dr='d'+R(10), op=uuid();
      let c = cyc.get(f); if(!c){ c={rec:put('cycle_open',{farmId:f},op),sales:[],costs:[],total:0,cost:0}; cyc.set(f,c);}
      for(let k=0;k<2+R(2);k++){ const boxes=20+R(60), s=put('sale',{farmId:f,merchantId:'m'+R(30),driverId:dr,boxes,amount:boxes*150000},op); c.sales.push(s.id); c.total+=s.amount; }
      const w=put('ice',{farmId:f,factoryId:'i0',driverId:dr,qty:60+R(40),supplierPrice:5000,farmPrice:5500},op); const ic=put('ice',{farmId:f,factoryId:'i0',driverId:dr,qty:w.qty,supplierPrice:5000,farmPrice:5500,confirmed:true,replaces:w.id,root:w.id});
      const tr=put('trip',{farmId:f,driverId:dr,routeId:'r0',supplierFare:70000,farmFare:80000,suggested:true}); const e=put('expense',{farmId:f,amount:45000,note:'عمال'},op);
      const i=[ic,tr,e]; put('day_confirm',{farmId:f,items:[...new Set([...x.current.values()].length?i.map(r=>r.id):[])]});
      for(const r of i){ c.costs.push(r.root||r.id); c.cost+=farmCharge(r);}
      put('box',{from:'WH',to:f,intact:80,damaged:0,driverId:dr});
      if(c.sales.length>12){ const a=commissionOf(c.total,4,96); put('settlement',{farmId:f,cycleId:c.rec.id,num:4,den:96,sales:c.sales,total:c.total,costs:c.costs,costTotal:c.cost,autoCommission:a,commission:a}); put('farm_payment',{farmId:f,amount:c.total-a-c.cost}); cyc.delete(f);} }
    for(let k=0;k<6;k++) put('collection',{merchantId:'m'+R(30),amount:(50+R(100))*100000});
    for(let k=0;k<4;k++) put('box',{from:'m'+R(30),to:'WH',intact:50,damaged:R(3)});
  }
  let seq=0; const rows=(await chain('',out)).map(r=>({...r,seq:++seq})); return rows;
}
