// رصيد البداية بالفلوس قبل أول حركة، مهما كان يوم كتابته. بداية البكش بتاريخها زي ما هي.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { derive, accountStatement, iceStatement, statement } from '../src/derive.js';
import { stateAt, deliveryChanges, sinceAgreement } from '../src/papers.js';
import { partiesReport, weekStatement } from '../src/report.js';
import { settleSuggestion } from '../src/settle.js';
import { buyerAges } from '../src/buyers.js';
import { feedAtSettlement } from '../src/feed.js';

const n = v => v / 100;
// حركات من ١٠ لـ١٣، وبعدها البدايات اتكتبت يوم ٢٠
function late() {
  const b = book('2026-12-25');
  b.do('sale', sale({ date: '2026-12-10' }));
  b.do('collect', { merchantId: 'm1', amount: EGP(30000), date: '2026-12-12' });
  b.do('payFarm', { farmId: 'f1', amount: EGP(10000), date: '2026-12-13' });
  b.do('trip', { driverId: 'd1', supplierFare: EGP(700), date: '2026-12-10' });
  b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50), farmPrice: EGP(50), date: '2026-12-10' });
  b.open = () => { for (const [entityId, v] of [['m1', 45000], ['f1', 20000], ['d1', 1000], ['i1', 3000]]) b.do('openCash', { entityId, amount: EGP(v), date: '2026-12-20' }); };
  return b;
}
const IDS = ['m1', 'f1', 'd1', 'i1'];

test('رصيد يوم قديم فيه رصيد البداية', () => {
  const b = late(); b.open();
  const s = derive(b.ledger, { asOf: '2026-12-15' });
  assert.deepEqual(IDS.map(id => n(s.cash.get(id))), [115000, 109500, 1700, 3500]);
  assert.equal(n(buyerAges(s, { today: '2026-12-15' }).get('m1').balance), 115000);
  assert.deepEqual([buyerAges(derive(b.ledger, { asOf: '2026-12-15' }), { today: '2026-12-15' }).get('m1').older].map(o => [o.since, o.days]), [['2026-12-15', 0]]);
  assert.deepEqual(IDS.map(id => n(derive(b.ledger, { asOf: '2026-12-01' }).cash.get(id))), [45000, 20000, 1000, 3000]);
  assert.deepEqual([...derive(b.ledger, { asOf: '2026-12-25' }).cash], [...b.s.cash]);
  b.do('setEntity', { entityId: 'v1', kind: 'feed_supplier', name: 'مورد', openingCash: EGP(9) });
  assert.equal(n(derive(b.ledger, { asOf: '2026-12-01' }).feed.suppliers.get('v1')), 9);
});

test('بداية البكش بتاريخها: مابتدخلش يوم أقدم ومابتغيّرش جرد قديم', () => {
  const b = book('2026-12-25');
  b.do('audit', { loc: 'WH', intact: 50, date: '2026-12-10' });
  b.do('openBox', { loc: 'WH', intact: 100, date: '2026-12-20' });
  assert.equal(derive(b.ledger, { asOf: '2026-12-15' }).boxes.get('WH').intact, 50);
  assert.equal(b.s.audits[0].diffIntact, 50);
});

test('الكشف: البداية أول سطر، وفي أي مدة جوه أول المدة', () => {
  const b = late(); b.open();
  const get = p => { const s = accountStatement(b.s, 'm1', p); return [s.opening, ...s.rows.map(r => r.after), s.closing].map(n); };
  assert.deepEqual(get(), [0, 45000, 145000, 115000, 115000]);
  assert.deepEqual(get({ from: '2026-12-10', to: '2026-12-15' }), [45000, 145000, 115000, 115000]);
  assert.deepEqual(get({ from: '2026-12-18', to: '2026-12-25' }), [115000, 115000]);
  assert.equal(statement(b.s, 'm1')[0].type, 'opening_cash');
  assert.deepEqual(b.s.live.map(r => r.date), b.s.live.map(r => r.date).sort()); // قايمة الحركات نفسها بالتاريخ
});

test('كشف السواقين والمصانع: البداية في أول المدة، مش «غير كده» ولا بتجر الأسابيع القديمة', () => {
  const b = late(); b.open();
  const d = partiesReport(b.s, 'driver', { from: '2026-12-01', to: '2026-12-15' }).list[0];
  assert.deepEqual([d.opening, d.earned, d.other, d.closing].map(n), [1000, 700, 0, 1700]);
  const ice = iceStatement(b.s, 'i1', { from: '2026-12-01', to: '2026-12-15' });
  assert.deepEqual([ice.opening, ice.iceAmount, ice.closing].map(n), [3000, 500, 3500]);
  const w = weekStatement(b.s, 'd1', '2026-12-22'); // من الخميس ١٧، والبداية اتكتبت جواه
  assert.deepEqual([w.opening, w.earned, w.other, w.closing].map(n), [1700, 0, 0, 1700]);
  assert.equal(w.rows.length, 0);
});

test('التصفية بتاريخ قبل يوم كتابة البداية: الباقي للعميل فيه البداية', () => {
  const b = late(); b.open();
  const g = settleSuggestion(b.s, { farmId: 'f1', date: '2026-12-15' });
  assert.deepEqual([g.before, g.paid].map(n), [20000, 10000]);
  assert.equal(g.left, g.before + g.net - g.paid);
  assert.equal(feedAtSettlement(b.s, { farmId: 'f1', date: '2026-12-15' }).total, 0);
});

test('تسليم اليوم: بداية اتكتبت بعد التسليم بتبان إن الرصيد اتغيّر، وقبله مابتبانش', () => {
  const b = late(), d = b.do('deliver', { date: '2026-12-15' });
  assert.equal(deliveryChanges(b.ledger, d).same, true);
  b.open();
  assert.deepEqual(deliveryChanges(b.ledger, d), { same: false, rows: [], balances: [{ id: 'm1', what: 'cash', was: EGP(70000), now: EGP(115000) }] });
  const d2 = b.do('deliver', { date: '2026-12-15' });
  assert.equal(deliveryChanges(b.ledger, d2).same, true);
  assert.equal(n(stateAt(b.ledger, d2.lastId, { asOf: '2026-12-15' }).cash.get('m1')), 115000);
});

test('اتفقنا على مدة قديمة: الرصيد فيه البداية، واتفاق قديم من غيرها كشفه لسه بيقفل صح', () => {
  const b = late(), was = b.do('agree', { entityId: 'm1', date: '2026-12-15' });
  b.open();
  const now = b.do('agree', { entityId: 'm1', date: '2026-12-15', amount: EGP(115000) });
  assert.equal(n(now.amount), 115000);
  for (const a of [was, now, { ...now, amount: EGP(70000) }]) assert.equal(n(sinceAgreement(b.ledger, a).closing), 115000); // الأخير زي ما الإصدار القديم كان بيكتبه
  assert.equal(sinceAgreement(b.ledger, now).rows.length, 0);
});
