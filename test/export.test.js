// ملفات Excel للتحليل: كل حركة صف، والمجاميع نفس أرقام البرنامج، والملغي مش موجود، واللي من غير سعر مش صفر
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { EGP, sale, settle } from './helpers.js';
import { example } from './feed-helpers.js';
import { exportAgrees, sheets } from './export-agrees.js';
import { exportSheets } from '../src/export.js';
import { workbook } from '../src/xlsx.js';

const today = '2026-12-20';
function full() {
  const { b, batch, corn, sell } = example();
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  b.do('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع ألف', phone: '01000000001', manager: 'مسئول متخيّل' });
  b.do('openCash', { date: '2026-12-18', entityId: 'm1', amount: EGP(5000) }); b.do('openBox', { date: '2026-12-01', loc: 'WH', intact: 500, damaged: 10 });
  b.do('sale', sale({ date: '2026-11-20', boxes: 40, amount: EGP(60000), driverId: 'd1', note: 'بيان & <خاص>' })); b.do('sale', sale({ date: '2026-12-02', boxes: 30, amount: EGP(45000.5) }));
  b.do('expense', { date: '2026-11-20', farmId: 'f1', category: 'عمال', amount: EGP(300) }); b.ice({ date: '2026-11-20', farmId: 'f1', factoryId: 'i1', driverId: 'd1', qty: 60, supplierPrice: EGP(50), farmPrice: EGP(55) });
  b.do('trip', { date: '2026-11-20', farmId: 'f1', driverId: 'd1', supplierFare: EGP(700), farmFare: EGP(800) });
  b.do('settle', settle({ date: '2026-12-05' })); b.do('payFarm', { date: '2026-12-06', farmId: 'f1', amount: EGP(20000) });
  b.do('sale', sale({ date: '2026-12-10', boxes: 25, amount: 0, merchantId: 'm2' })); const dead = b.do('sale', sale({ date: '2026-12-11', boxes: 7, amount: EGP(7777) })); b.do('cancel', { id: dead.id, note: 'غلط' });
  b.do('ice', { date: '2026-12-10', farmId: 'f1', factoryId: 'i1', qty: 50, supplierPrice: EGP(50), farmPrice: EGP(55) });
  b.do('collect', { date: '2026-12-07', merchantId: 'm1', amount: EGP(30000) }); b.do('discount', { date: '2026-12-07', merchantId: 'm1', amount: EGP(100), kind: 'discount', note: 'سماح' }); b.do('discount', { date: '2026-12-08', merchantId: 'm1', amount: EGP(50), kind: 'bad_debt', note: 'راح' });
  b.do('advance', { date: '2026-12-08', driverId: 'd1', amount: EGP(200) }); b.do('payFactory', { date: '2026-12-08', factoryId: 'i1', amount: EGP(1000) }); b.do('companyExpense', { date: '2026-12-09', category: 'إيجار', amount: EGP(2500) });
  b.do('box', { date: '2026-12-03', from: '#PURCHASE', to: 'WH', intact: 100, cost: EGP(9000) }); b.do('box', { date: '2026-12-04', from: 'm1', to: 'WH', intact: 20, damaged: 2, driverId: 'd1' }); b.do('swapBoxes', { date: '2026-12-05', damaged: 5, intact: 4, cost: EGP(50) }); b.do('audit', { date: '2026-12-06', loc: 'WH', intact: 600, damaged: 6 });
  const s1 = sell({ driverId: undefined, farmId: 'f9', trips: [{ driverId: 'd1', freight: EGP(500) }] }); b.do('confirmFeedTrip', { saleId: s1.id, driverId: 'd1', freight: EGP(500) });
  sell({ date: '2026-12-15', clientId: 'c2', kg: 1250, driverId: undefined }); b.do('feedReturn', { date: '2026-12-16', saleId: s1.id, kg: 500 });
  b.do('feedSale', { date: '2026-12-17', clientId: 'c2', source: corn.id, kg: 300, price: EGP(13000) });
  b.do('feedLine', { date: '2026-12-17', supplierId: 'v1', name: 'شكاير', unit: 'piece', qty: 200 }); b.do('feedWaste', { date: '2026-12-18', line: corn.id, kg: 50 });
  b.do('payFeedSupplier', { date: '2026-12-18', supplierId: 'v1', amount: EGP(10000) }); b.do('feedCollect', { date: '2026-12-18', clientId: 'c1', farmId: 'f9', amount: EGP(5000) }); b.do('feedOrder', { date: '2026-12-19', clientId: 'c2', feedTypeId: 't1', kg: 3000 }); b.do('feedTrip', { date: '2026-12-19', driverId: 'd1', fare: EGP(400) });
  return { b, batch };
}

test('المجاميع نفس أرقام البرنامج: الدفتر كله، وشهر، ومدة في النص', () => {
  const { b } = full();
  for (const p of [{}, { from: '2026-12-01', to: '2026-12-31' }, { from: '2026-11-01', to: '2026-11-30' }, { from: '2026-12-05', to: '2026-12-16' }, { to: '2026-12-10' }]) exportAgrees(b.ledger, { ...p, today });
});

test('عمولة تصفية اتصحّحت بعد آخر المدة: رصيد المزرعة في الملف زي كشفها لنفس اليوم', () => {
  const { b } = full(), id = b.ledger.find(r => r.type === 'settlement').id, o = { id, commission: EGP(3000) };
  try { b.do('fixSettlement', o); } catch (e) { if (e.code !== 'CONFIRM') throw e; b.do('fixSettlement', o, { acceptNetDelta: e.netDelta }); }
  for (const p of [{ to: '2026-12-10' }, { from: '2026-12-01', to: '2026-12-14' }, { to: '2026-12-15' }, {}]) exportAgrees(b.ledger, { ...p, today });
});

test('كل ورقة فيها صفوف، والملغي مش موجود، واللي من غير سعر خانته فاضية ومكتوب', () => {
  const { b } = full(), { fish, feed } = exportAgrees(b.ledger, { today });
  for (const t of [...Object.values(fish), ...Object.values(feed)]) assert.ok(t.rows.length, `${t.name} فاضية`);
  assert.ok(!JSON.stringify(fish.sales.rows).includes('7777'), 'الفاتورة الملغية');
  const draft = fish.sales.rows.find(r => fish.sales.get(r, 'السعر مسجّل') === 'بدون سعر'); assert.equal(fish.sales.get(draft, 'المبلغ'), null); assert.equal(fish.sales.get(draft, 'البكش'), 25);
  const bare = feed.supply.rows.find(r => feed.supply.get(r, 'السعر مسجّل') === 'بدون سعر'); assert.equal(feed.supply.get(bare, 'المبلغ'), null); assert.deepEqual(['الكمية', 'الوحدة'].map(h => feed.supply.get(bare, h)), [200, 'وحدة']);
  const wait = fish.ice.rows.find(r => fish.ice.get(r, 'الحالة') === 'بانتظار التأكيد'); assert.equal(fish.ice.get(wait, 'على المزرعة'), null);
  const s0 = fish.sales.rows[0]; assert.deepEqual(['التاريخ', 'الشهر', 'العميل', 'المزرعة', 'المبيع', 'السائق', 'البكش', 'المبلغ', 'سعر البكشة', 'تاريخ التصفية'].map(h => fish.sales.get(s0, h)), ['2026-11-20', '2026-11', 'عميل ألف', 'مزرعة ألف', 'مبيع ألف', 'سواق ألف', 40, 60000, 1500, '2026-12-05']);
  const d0 = feed.sales.rows[0]; assert.deepEqual(['العميل', 'المزرعة', 'الصنف', 'الكمية', 'الوحدة', 'سعر الوحدة', 'المبلغ بدون نقل', 'النقل', 'المبلغ مع النقل', 'السائقون'].map(h => feed.sales.get(d0, h)), ['عميل ألف', 'مزرعة تانية', 'علف ٢٥٪', 2.5, 'طن', 15500, 38750, 500, 39250, 'سواق ألف']);
  assert.equal(feed.sales.get(feed.sales.rows.find(r => feed.sales.get(r, 'العميل') === 'عميل باء'), 'المزرعة'), 'مزرعة باء', 'العميل اللي ليه مزرعة واحدة');
  assert.equal(fish.buyerBalances.get(fish.buyerBalances.rows[0], 'رقم الهاتف'), '01000000001');
});

test('الاختيار: الورق المطلوب بس، والدفتر الفاضي مابيقعش', () => {
  const { b } = full();
  assert.deepEqual(exportSheets(b.ledger, 'fish', { today, pick: ['trips', 'sales'] }).map(t => t.key), ['sales', 'trips']);
  for (const k of ['fish', 'feed']) for (const t of exportSheets([], k, { today })) assert.equal(t.key === 'summary' || !t.rows.length, true, t.name);
  const all = ['fish', 'feed'].map(k => exportSheets([], k, { today })); for (const L of all) { assert.equal(new Set(L.map(t => t.name)).size, L.length); for (const t of L) assert.ok(t.name.length <= 31 && !/[\\/?*:[\]]/.test(t.name), t.name); }
});

const py = (() => { try { execFileSync('python3', ['-c', 'import openpyxl'], { stdio: 'ignore' }); return true; } catch { return false; } })();
test('الملف بيتقري بأداة تانية: أرقام وتواريخ حقيقية، والهاتف نص، ومن اليمين، وعليه فلتر', { skip: !py && 'openpyxl مش موجود' }, async () => {
  const { b } = full(), list = exportSheets(b.ledger, 'fish', { today }), d = fs.mkdtempSync(path.join(os.tmpdir(), 'xl-')), f = path.join(d, 'a.xlsx');
  try {
    const bytes = await workbook(list); fs.writeFileSync(f, bytes);
    const code = `
import openpyxl,json,sys
w=openpyxl.load_workbook(sys.argv[1]); o=[]
for s in w: o.append([s.title,bool(s.sheet_view.rightToLeft),s.freeze_panes,s.auto_filter.ref,[[(type(c.value).__name__,str(c.value)) for c in r] for r in s.iter_rows()]])
print(json.dumps(o))`;
    const out = JSON.parse(execFileSync('python3', ['-I', '-c', code, f], { maxBuffer: 1e8 }).toString());
    assert.deepEqual(out.map(x => x[0]), list.map(t => t.name));
    out.forEach(([name, rtl, freeze, filter, rows], i) => {
      assert.deepEqual([rtl, freeze], [true, 'A2'], name); assert.ok(filter.startsWith('A1:')); assert.equal(rows.length, list[i].rows.length + 1);
      list[i].rows.forEach((r, y) => r.forEach((v, c) => {
        const [type, text] = rows[y + 1][c], kind = list[i].cols[c][1];
        if (v === null || v === '' || v === undefined) assert.equal(type, 'NoneType');
        else if (kind === 'num') { assert.ok(type === 'int' || type === 'float', `${name}: ${type}`); assert.equal(+text, v); }
        else if (kind === 'date') { assert.equal(type, 'datetime'); assert.equal(text.slice(0, 10), v); }
        else assert.deepEqual([type, text], ['str', v]);
      }));
    });
  } finally { fs.rmSync(d, { recursive: true }); }
});

test('الفارغ اللي راح مع الفاتورة: عمود لوحده في الفواتير، وحركة لوحدها في البكش، وسعر البكشة على بكش الفاتورة بس', () => {
  const { b } = full(), day = { from: '2026-12-12', to: '2026-12-13', today }; // مدة مافيهاش غير الفاتورتين
  b.do('sale', sale({ date: '2026-12-12', boxes: 78, empties: 2, amount: EGP(78000) })); b.do('sale', sale({ date: '2026-12-13', boxes: 10, amount: EGP(10000) }));
  const f = sheets(b.ledger, 'fish', day), [x, y] = f.sales.rows;
  assert.deepEqual(['البكش', 'فارغ', 'سعر البكشة'].map(k => f.sales.get(x, k)), [78, 2, 1000]); assert.equal(f.sales.get(y, 'فارغ'), 0);
  assert.deepEqual(f.boxes.rows.map(r => [f.boxes.get(r, 'الحركة'), f.boxes.get(r, 'سليم')]), [['مع فاتورة بيع', 78], ['فارغ مع فاتورة بيع', 2], ['مع فاتورة بيع', 10]]);
  for (const p of [{}, day]) exportAgrees(b.ledger, { ...p, today });
});
