// وحدات أصناف العلف: طن (الافتراضي) أو كيلو أو وحدة بالعدد، والوزن المقترح للتشغيلة من مكوناتها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { feedBook, example, T } from './feed-helpers.js';
import { feedNet, feedAlerts, feedSupplier, feedBatchWeight, feedSupplies } from '../src/feed.js';
import { preview } from '../src/preview.js';
import { feedLine } from '../src/ops.js';

const code = c => e => e.code === c;
const D = '2026-12-10', KG = n => Math.round(n * 1000); // كيلو لجرام
const units = [{ name: 'فيتامين', unit: 'kilo' }, { name: 'شكاير', unit: 'piece', grams: 100 }, { name: 'براميل', unit: 'piece' }];
const line = (b, o) => b.do('feedLine', { supplierId: 'v1', date: D, ...o });
const start = () => {
  const b = feedBook(); b.do('setSettings', { feedUnits: units });
  b.corn = line(b, { name: 'دُرة', kg: T(8), price: EGP(12000) }).id;
  b.vit = line(b, { name: 'فيتامين', unit: 'kilo', qty: KG(50.5), price: EGP(80) }).id;
  b.bags = line(b, { name: 'شكاير', unit: 'piece', qty: 300, price: EGP(7) }).id;
  b.barrel = line(b, { name: 'براميل', unit: 'piece', qty: 4, amount: EGP(100) }).id;
  b.fee = line(b, { name: 'أجرة تصنيع', amount: EGP(4000) }).id;
  b.batch = (parts, o = {}) => b.do('feedBatch', { date: '2026-12-12', feedTypeId: 't1', kg: T(10), parts, ...o });
  return b;
};

test('سعر الكيلو والوحدة: مبلغ البند، ورصيد المورد وكشفه', () => {
  const b = start(), get = id => { const l = b.line(id); return [l.unit, l.kg, l.qty, l.amount / 100, l.left, l.unpriced]; };
  assert.deepEqual(get(b.corn), ['kg', 8000, undefined, 96000, 8000, false]);
  assert.deepEqual(get(b.vit), ['kilo', undefined, 50500, 4040, 50500, false]);
  assert.deepEqual(get(b.bags), ['piece', undefined, 300, 2100, 300, false]);
  assert.deepEqual(get(b.barrel), ['piece', undefined, 4, 100, 4, false]);
  assert.equal(get(b.fee)[0], 'money');
  assert.equal(b.owed('v1'), EGP(96000 + 4040 + 2100 + 100 + 4000));
  const s = feedSupplier(b.s, 'v1');
  assert.equal(s.closing, b.owed('v1'));
  assert.deepEqual(s.rows.map(r => [r.unit, r.qty]).slice(1), [['kg', undefined], ['kilo', 50500], ['piece', 300], ['piece', 4], ['money', undefined]]);
});

test('من غير سعر: ناقص سعره، ويطلع في المحتاج تأكيد بوحدته', () => {
  const b = start(), l = line(b, { name: 'فيتامين', unit: 'kilo', qty: 500 });
  assert.deepEqual([b.line(l.id).unpriced, b.line(l.id).amount], [true, 0]);
  const c = feedAlerts(b.s).confirm.items;
  assert.deepEqual(c.map(x => [x.id, x.unit, x.qty]), [[l.id, 'kilo', 500]]);
  b.do('edit', { id: l.id, price: EGP(80) });
  assert.equal(b.line(l.id).amount, EGP(40));
});

test('جزء من بند بالكيلو أو بالوحدة: التكلفة بنصيبه، والفاضل بوحدته، ومافيش قرش يضيع', () => {
  const b = start();
  const x = b.batch([{ line: b.corn }, { line: b.vit, qty: KG(20.5) }, { line: b.bags, qty: 200 }, { line: b.fee }]).id;
  assert.equal(b.source(x).cost, EGP(96000 + 1640 + 1400 + 4000));
  assert.deepEqual([b.line(b.vit).left, b.line(b.vit).leftAmount, b.line(b.bags).left, b.line(b.bags).leftAmount], [30000, EGP(2400), 100, EGP(700)]);
  assert.deepEqual(feedNet(b.s).stock.materials, { kg: 30, cost: EGP(2400 + 700 + 100) }); // الوزن للكيلو والطن بس، والتكلفة للكل
  const y = b.batch([{ line: b.vit }, { line: b.bags }, { line: b.barrel, qty: 5 }]).id;
  assert.equal(b.source(y).cost, EGP(2400 + 700 + 125));
  assert.deepEqual(feedAlerts(b.s).know.items.map(i => [i.id, i.over, i.unit]), [[b.barrel, 1, 'piece']]);
  assert.deepEqual(feedSupplies(b.s, { free: true }), []);
});

test('الجزء لازم بوحدة بنده', () => {
  const b = start();
  for (const p of [{ line: b.vit, kg: 5 }, { line: b.vit, amount: 5 }, { line: b.corn, qty: 5 }, { line: b.fee, qty: 5 }, { line: b.bags, kg: 1 }]) assert.throws(() => b.batch([p]), code('PARTS'), JSON.stringify(p));
  for (const p of [{ line: b.vit, qty: 5, kg: 5 }, { line: b.vit, qty: 1.5 }, { line: b.vit, qty: 0 }]) assert.throws(() => b.batch([p]), code('FIELD'), JSON.stringify(p));
  b.batch([{ line: b.bags, qty: 300 }]);
  assert.throws(() => b.batch([{ line: b.bags }]), code('PARTS')); // متاخد كله
});

test('شكل السطر: الوحدة معاها كمية ومن غير وزن، ومش علف جاهز', () => {
  const b = start(), bad = o => assert.throws(() => line(b, { name: 'بند', ...o }), code('FIELD'), JSON.stringify(o));
  bad({ unit: 'kilo', price: 5 }); bad({ unit: 'kilo', qty: 5, kg: 5, price: 5 }); bad({ qty: 5, price: 5 }); bad({ kg: 5, qty: 5, price: 5 });
  bad({ unit: 'kg', qty: 5 }); bad({ unit: 'ton', kg: 5 }); bad({ unit: 'piece', qty: 5, price: 5, amount: 5 }); bad({ unit: 'piece', qty: 5, feedTypeId: 't1' }); bad({ unit: 'piece', qty: 1.5 });
});

test('تعديل سطر: الكمية والسعر عادي، والوحدة لو التشغيلة ماخدتش منه كمية محددة', () => {
  const b = start(), x = b.batch([{ line: b.vit, qty: KG(10) }, { line: b.bags }]).id;
  const id = root => b.line(root).recId;
  b.do('edit', { id: id(b.vit), qty: KG(40), price: EGP(100) });
  assert.equal(b.source(x).cost, EGP(1000 + 2100));
  for (const p of [{ unit: 'piece' }, { unit: null, qty: null, kg: 40 }, { unit: null, qty: null, price: null, amount: 5 }]) assert.throws(() => b.do('edit', { id: id(b.vit), ...p }), code('USED'), JSON.stringify(p));
  b.do('edit', { id: id(b.bags), unit: 'kilo', qty: KG(30), price: EGP(20) }); // واخدها كلها
  assert.equal(b.source(x).cost, EGP(1000 + 600));
  b.do('edit', { id: id(b.corn), kg: null, unit: 'kilo', qty: KG(8000), price: EGP(12) }); // بره أي تشغيلة
  assert.deepEqual([b.line(b.corn).unit, b.line(b.corn).amount], ['kilo', EGP(96000)]);
});

test('الوزن المقترح: مجموع أوزان المكونات، واللي مالوش وزن بيتقال عليه', () => {
  const b = start(), all = [b.corn, b.vit, b.bags, b.barrel, b.fee].map(line => ({ line }));
  assert.deepEqual(feedBatchWeight(b.s, all), { kg: 8081, missing: [b.barrel] }); // ٨٠٠٠ + ٥٠٫٥ + ٣٠ = ٨٠٨٠٫٥
  assert.deepEqual(feedBatchWeight(b.s, [{ line: b.corn, kg: 2000 }, { line: b.vit, qty: KG(10) }, { line: b.bags, qty: 50 }]), { kg: 2015, missing: [] });
  assert.deepEqual(feedBatchWeight(b.s, []), { kg: 0, missing: [] });
  assert.deepEqual(feedBatchWeight(b.s, [{ line: 'مش موجود' }, { line: b.fee, amount: 5 }]), { kg: 0, missing: [] });
});

test('الوزن المقترح لـ«الباقي كله»: بعد اللي أخدته التشغيلات التانية، ومن غير اللي بتتعدّل نفسها', () => {
  const b = start(), one = b.batch([{ line: b.corn, kg: 3000 }]).id;
  assert.equal(feedBatchWeight(b.s, [{ line: b.corn }]).kg, 5000);
  assert.equal(feedBatchWeight(b.s, [{ line: b.corn }], { batchId: one }).kg, 8000);
  const two = b.batch([{ line: b.corn }]).id;
  assert.equal(feedBatchWeight(b.s, [{ line: b.corn }], { batchId: two }).kg, 5000);
  assert.equal(feedBatchWeight(b.s, [{ line: b.corn }], { batchId: one }).kg, 0); // التانية واخدة الباقي كله
  assert.equal(b.source(two).made, 10000); // اللي أكّده هو المحفوظ
});

test('الوزن التقريبي بيتغيّر من الإعدادات: الاقتراح بس، والسطور والمبالغ زي ما هي', () => {
  const b = start(), x = b.batch([{ line: b.bags }]).id, was = JSON.stringify(b.s.feed.lines.get(b.bags));
  b.do('setSettings', { feedUnits: [{ name: 'شكاير', unit: 'piece', grams: 200 }, { name: 'فيتامين', unit: 'piece' }] });
  assert.equal(feedBatchWeight(b.s, [{ line: b.bags }], { batchId: x }).kg, 60);
  assert.equal(JSON.stringify(b.s.feed.lines.get(b.bags)), was);
  assert.equal(b.line(b.vit).unit, 'kilo');
  assert.deepEqual(feedBatchWeight(b.s, [{ line: b.vit }]), { kg: 51, missing: [] });
});

test('قايمة الوحدات: شكلها بيتفحص، وفاضية في الأول', () => {
  const b = feedBook();
  assert.deepEqual(b.s.settings.feedUnits, []);
  for (const v of [{}, [{ name: 'x' }], [{ name: 'x', unit: 'kg' }], [{ name: ' ', unit: 'kilo' }], [{ name: 'x', unit: 'kilo' }, { name: 'x', unit: 'piece' }], [{ name: 'x', unit: 'piece', grams: 0 }], [{ name: 'x', unit: 'piece', grams: 1.5 }], [{ name: 'x', unit: 'kilo', grams: 5 }], [{ name: 'x', unit: 'piece', other: 1 }], [null]])
    assert.throws(() => b.do('setSettings', { feedUnits: v }), code('FIELD'), JSON.stringify(v));
  b.do('setSettings', { feedUnits: units }); b.do('setSettings', { feedUnits: [] });
  assert.deepEqual(b.s.settings.feedUnits, []);
});

test('تنبيه التكرار بيفرّق الوحدة والكمية', () => {
  const b = start(), same = o => preview(b.ledger, feedLine(b.s, { supplierId: 'v1', date: D, name: 'شكاير', price: EGP(7), ...o }, b.ctx())).similar;
  assert.deepEqual(same({ unit: 'piece', qty: 300 }), [b.bags]);
  assert.deepEqual([...same({ unit: 'piece', qty: 200 }), ...same({ unit: 'kilo', qty: 300 })], []);
});

test('سطر الطن زي ما هو بالظبط: مثال المواصفة مابيتغيّرش', () => {
  const { b, corn, batch } = example();
  assert.equal('unit' in b.s.idx.recs.get(corn.id), false);
  assert.equal(b.source(batch.id).cost, EGP(140000));
});

/* ---- بنود حرة في التشغيلة: تكلفة بس ---- */
const extras = [{ name: 'أجرة تصنيع', kg: 5000, price: EGP(500) }, { name: 'نقل', amount: EGP(1500) }];

test('بنود حرة: بتدخل تكلفة التشغيلة ونتيجتها بس، ومابتلمسش التوريد ولا الصافي ولا أي مورد', () => {
  const b = start(), x = b.batch([{ line: b.corn }], { makerId: 'v2', salePrice: EGP(15000) }).id;
  b.do('feedSale', { date: '2026-12-13', clientId: 'c1', source: x, kg: T(4) });
  const was = b.source(x), net = feedNet(b.s), owed = [b.owed('v1'), b.owed('v2')], lines = JSON.stringify([...b.s.feed.lines]);
  b.do('edit', { id: was.recId, extras });
  const s = b.source(x), now = feedNet(b.s);
  assert.deepEqual(s.extras, [{ ...extras[0], total: EGP(2500) }, { ...extras[1], total: EGP(1500) }]);
  assert.deepEqual([s.extraCost, s.cost, s.perTon, s.leftCost, s.result], [EGP(4000), EGP(100000), EGP(10000), EGP(60000), EGP(60000 - 40000)]);
  assert.deepEqual([now.supply, now.net, now.office, [b.owed('v1'), b.owed('v2')], JSON.stringify([...b.s.feed.lines])], [net.supply, net.net, net.office, owed, lines]);
  assert.equal(now.stock.feed.cost - net.stock.feed.cost, EGP(2400)); // ٦ من ١٠ أطنان فاضلين
  assert.deepEqual(feedBatchWeight(b.s, [{ line: b.corn }], { batchId: x }).kg, 8000); // أجرة الطن مش وزن
  b.do('edit', { id: s.recId, extras: null });
  assert.deepEqual([b.source(x).cost, b.source(x).extras, b.source(x).extraCost], [EGP(96000), [], 0]);
});

test('تشغيلة ببنود حرة بس، أو من غير أي بند، أو فيها بند ناقص سعره', () => {
  const b = start(), get = (...a) => { const s = b.source(b.batch(...a).id); return [s.cost / 100, s.incomplete]; };
  assert.deepEqual(get([], { extras }), [4000, false]);
  assert.deepEqual(get([]), [0, true]);
  assert.deepEqual(get([], { extras: [] }), [0, true]);
  const l = line(b, { name: 'دُرة', kg: 5 }).id;
  assert.deepEqual(get([{ line: l }], { extras }), [4000, true]);
  const making = feedNet(b.s).stock.making; b.batch([], { kg: undefined, extras });
  assert.equal(feedNet(b.s).stock.making - making, EGP(4000));
});

test('شكل البند الحر: مبلغ، أو سعر طن مع كمية. والاسم ممكن يتكرر', () => {
  const b = start(), n = 'نقل';
  b.batch([], { extras: [{ name: n, amount: 5 }, { name: n, amount: 5 }] });
  for (const e of [{}, 5, [null], [{ amount: 5 }], [{ name: ' ', amount: 5 }], [{ name: n }], [{ name: n, kg: 5 }], [{ name: n, price: 5 }], [{ name: n, amount: 5, kg: 5, price: 5 }], [{ name: n, amount: 5, price: 5 }], [{ name: n, amount: 0 }], [{ name: n, amount: 1.5 }], [{ name: n, amount: 5, x: 1 }], Array(101).fill({ name: n, amount: 5 })])
    assert.throws(() => b.batch([], { extras: e }), code('FIELD'), JSON.stringify(e).slice(0, 60));
});
