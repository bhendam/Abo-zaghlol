// دفاتر علف عشوائية: كل سجل مقبول بيرجع من نسخته، وأرصدته بتساوي حساب تاني بسيط مكتوب لوحده.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sale as fishSale } from '/home/user/Abo-zaghlol/test/helpers.js';
import { feedBook } from '/home/user/Abo-zaghlol/test/feed-helpers.js';
import { chain } from '/home/user/Abo-zaghlol/src/chain.js';
import { exportBook, planImport } from '/home/user/Abo-zaghlol/src/backup.js';
import { derive } from '/home/user/Abo-zaghlol/src/derive.js';
import { appendChecked, checkIntegrity } from '/home/user/Abo-zaghlol/src/rules.js';
import { BookError } from '/home/user/Abo-zaghlol/src/errors.js';
import { plan } from '/home/user/Abo-zaghlol/src/run.js';
import { feedNet, feedClient, feedSupplier, feedAtSettlement, feedAlerts } from '/home/user/Abo-zaghlol/src/feed.js';

const seen = s => [s.feed, [...s.cash].filter(x => x[1]).sort(), s.settlements.map(x => feedAtSettlement(s, { settlementId: x.id }))];

export function randomFeed(seed, steps, done) {
  const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  const b = feedBook();
  for (let i = 0; i < steps; i++) {
    const s = derive(b.ledger), f = s.feed, roots = t => [...s.idx.current].filter(([, r]) => r.type === t).map(([k]) => k);
    const date = `2026-12-${10 + upTo(11)}`, amount = 1 + upTo(900000), kg = 1 + upTo(5000), clientId = pick(['c1', 'c2']), feedTypeId = pick(['t1', 't2']), any = pick(s.live.filter(r => r.type.includes('feed')))?.id;
    const line = pick([...f.lines.keys()]), source = pick([...f.sources.keys()]), saleId = pick(roots('feed_sale')), settlementId = pick(s.settlements)?.id;
    const part = () => { const l = pick([...f.lines.keys()]); return pick([{ line: l }, { line: l, kg: 1 + upTo(2000) }, { line: l, amount: 1 + upTo(5000) }]); };
    const [op, input] = pick([
      ['feedBill', { date, supplierId: pick(['v1', 'v2', 'OFFICE']) }],
      ['feedLine', { date, supplierId: pick(['v1', 'v2', 'OFFICE']), name: 'بند', kg, price: pick([amount, amount, undefined]) }],
      ['feedLine', { date, billId: pick([...f.bills.keys()]), name: 'خدمة', amount }],
      ['feedLine', { date, supplierId: 'v1', feedTypeId, kg, amount, salePrice: amount }],
      ['feedBatch', { date, feedTypeId, makerId: pick(['v2', undefined]), kg: pick([kg, kg, undefined]), salePrice: amount, parts: [part(), part()] }], ['feedBatch', { date, feedTypeId, kg, salePrice: amount, parts: [part()] }],
      ['feedSale', { date, clientId, source, kg, price: pick([undefined, amount]), driverId: pick([undefined, 'd1']) }], ['feedSale', { date, clientId, source, kg: 1 + upTo(500), price: amount }],
      ['feedReturn', { date, saleId, kg: 1 + upTo(300) }], ['feedClear', { date, source }], ['feedOrder', { date, clientId, feedTypeId, kg }],
      ['feedCollect', { date, clientId, amount }], ['payFeedSupplier', { date, supplierId: 'v1', amount }], ['feedTrip', { date, driverId: 'd1' }],
      ['closeFeedCycle', { date: pick([date, '2026-12-20']), clientId }], ['sale', fishSale({ date })], ['settle', { farmId: 'f1', feedDeduct: pick([undefined, 1 + upTo(9000)]) }], ['feedDeduct', { settlementId, amount: 1 + upTo(9000) }],
      ['edit', { id: any, amount, note: 'س' }], ['edit', { id: any, kg, note: 'س' }], ['edit', { id: any, date, note: 'س' }], ['edit', { id: any, clientId, note: 'س' }], ['edit', { id: any, price: amount, note: 'س' }],
      ['cancel', { id: any, note: 'س' }], ['cancel', { id: pick([...f.bills.values()])?.recId }], ['cancel', { id: pick(f.orders)?.recId }], ['cancel', { id: settlementId }], ['undo', { opId: s.idx.lastOp }],
    ]);
    const opts = { acceptPending: true, openCycle: true }, go = () => plan(b.ledger, [{ op, input, opts }], b.ctx(), s);
    let recs;
    try {
      try { recs = go(); } catch (e) {
        if (e.code !== 'CONFIRM') throw e;
        if (e.amount) input.amount = e.amount;
        opts.acceptClosed = e.closedDelta;
        if (e.closedDelta) done.closed = (done.closed || 0) + 1;
        recs = go();
      }
    } catch (e) { if (!(e instanceof BookError)) throw e; continue; }
    b.ledger = appendChecked(b.ledger, recs);
    done[op] = (done[op] || 0) + 1;
    try { checkIntegrity(b.ledger); } catch (e) { assert.fail(`${op} رقم ${i}: ${e.message}`); }
  }
  return b.ledger;
}


// مرجع مستقل: من السجل الخام، من غير idx ولا feed.js
function oracle(L){const undone=new Set(),st=[];for(const r of L){if(r.type==='undo'){undone.add(r.undoOf);st.pop()}else if(st.at(-1)!==r.opId)st.push(r.opId)}
 const cur=new Map(),pos=new Map(),byId=new Map();let n=0;const dead=new Set();
 for(const r of L){if(r.type==='undo'||undone.has(r.opId))continue;byId.set(r.id,r);if(r.type==='void'){const t=byId.get(r.voidOf);cur.delete(t.root||t.id);dead.add(t.id);continue}const k=r.root||r.id;if(!pos.has(k))pos.set(k,n++);cur.set(k,r)}
 const rs=[...cur].map(([k,r])=>({k,...r})).filter(r=>!(r.settlementId&&dead.has(r.settlementId)));const key=r=>{const h=r.settlementId?byId.get(r.settlementId):r;return[h.date,pos.get(h.root||h.id),pos.get(r.k)]};
 rs.sort((a,b)=>{const x=key(a),y=key(b);return x[0]<y[0]?-1:x[0]>y[0]?1:x[1]-y[1]||x[2]-y[2]});
 const farm={f1:'c1',f2:'c2'},amt=r=>r.price===undefined?(r.amount||0):Math.round(r.price*r.kg/1000);const left={},pf={},settles={},ord=[],lines={},src={};
 for(const r of rs){if(r.type==='feed_order')ord.push({k:r.k,c:r.clientId,t:r.feedTypeId,left:r.kg})}
 for(const r of rs.filter(r=>r.type==='feed_line'))lines[r.k]=r;const typeOf=s=>cur.get(s).feedTypeId;const seenO=new Set();
 for(const r of rs){const c=r.type==='feed_return'?cur.get(r.saleId).clientId:r.type==='feed_deduct'||r.type==='settlement'?farm[r.farmId]:r.clientId;const z=pf[c]??=[0,0];let d=0;
  if(r.type==='feed_order')seenO.add(r.k);
  if(r.type==='settlement'){settles[r.id]=[z[0]+z[1]];settles[r.id].p=z[0]+z[1]-z[1];settles[r.id].f=z[1];z[0]+=z[1];z[1]=0;continue}
  if(r.type==='feed_close'){left[c]=0;z[0]=z[1]=0;continue}
  if(r.type==='feed_sale'){d=amt(r)+(r.freight||0);let kg=r.kg;for(const o of ord)if(seenO.has(o.k)&&o.c===c&&o.t===typeOf(r.source)){const q=Math.min(kg,o.left);o.left-=q;kg-=q}}else if(r.type==='feed_return')d=-amt({kg:r.kg,price:r.price??cur.get(r.saleId).price});else if(r.type==='feed_collection'||r.type==='feed_deduct')d=-r.amount;else continue;
  left[c]=(left[c]||0)+d;if(r.type==='feed_deduct')z[0]+=d;else z[1]+=d}
 return{left,settles,orders:ord.filter(o=>o.left).map(o=>[o.k,o.left]),cost:k=>{const b=cur.get(k);if(b.type==='feed_line')return amt(b);let t=0;for(const p of b.parts){const l=lines[p.line],size=l.kg||l.amount;const given=rs.filter(x=>x.type==='feed_batch').flatMap(x=>x.parts).filter(q=>q.line===p.line).reduce((s,q)=>s+(q.kg||q.amount||0),0);const q=p.kg||p.amount||Math.max(0,size-given);t+=amt(l)*q/size}return t}}}
let bad=0,cmp=0,neg=0;const say=(w,a,b)=>{cmp++;if(JSON.stringify(a)!==JSON.stringify(b)){bad++;if(bad<8)console.log('فرق',w,JSON.stringify(a),JSON.stringify(b))}};const base=+process.argv[2]||9;
for(let k=1;k<=+process.argv[3];k++){const L=randomFeed(base*7919+k*104729,80,{}),s=derive(L),o=oracle(L);for(const c of['c1','c2'])say(k+' باقي '+c,s.feed.clients.get(c)?.left||0,o.left[c]||0);
 say(k+' طلبات',s.feed.orders.map(x=>[x.id,x.left]),o.orders);for(const t of s.settlements){const f=feedAtSettlement(s,{settlementId:t.id}),e=o.settles[t.id];say(k+' تصفية',[f.previous,f.fresh],[e.p,e.f])}
 for(const x of s.feed.sources.values()){cmp++;if(Math.abs(x.cost-o.cost(x.id))>x.parts?.length+1){bad++;console.log('تكلفة',k,x.id,x.cost,o.cost(x.id))}}}
console.log('مقارنات',cmp,'فروق',bad);