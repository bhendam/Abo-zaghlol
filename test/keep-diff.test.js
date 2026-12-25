// تصليح في مزرعة اتصفّت واندفعت: الفرق «اتحاسبنا» عليه بره، أو «لسه في حسابه».
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { settleSuggestion } from '../src/settle.js';
import { preview } from '../src/preview.js';
import { payFarm, collectFarm } from '../src/ops.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive } from '../src/derive.js';

const code = c => e => e.code === c;
const start = (amount = 100000) => {
  const b = book('2026-12-28');
  const x = b.do('sale', sale({ date: '2026-12-10', amount: EGP(amount) })), s = b.do('settle', settle({ date: '2026-12-11' }));
  b.id = x.id; b.st = s.id;
  b.pay = (n, date = '2026-12-12') => b.do('payFarm', { farmId: 'f1', amount: EGP(n), date });
  b.fix = n => { // تصليح البيعة الأولى
    const ask = o => { const r = b.do('edit', { id: b.id, amount: EGP(n) }, o); b.id = r.id; };
    try { ask(); } catch (e) { if (e.code !== 'CONFIRM') throw e; ask({ acceptNetDelta: e.netDelta }); }
  };
  b.asked = (id = b.st) => { try { b.do('reconfirm', { id }); return 0; } catch (e) { if (e.code !== 'CONFIRM') throw e; return e.close / 100; } };
  b.ok = (how, id = b.st) => { const n = EGP(b.asked(id)); b.ledger = n ? b.ledger : b.ledger.slice(0, -1); return b.do('reconfirm', { id }, n ? { [how]: n } : {}); };
  b.farm = () => b.cash('f1') / 100;
  return b;
};

test('«لسه في حسابه»: الفرق فاضل في الرصيد لحد التحصيل، والتأكيد خلص', () => {
  const b = start(); b.pay(95850); b.fix(90000);
  assert.equal(b.asked(), -9600);
  assert.throws(() => b.do('reconfirm', { id: b.st }, { keepOpen: 5 }), code('CONFIRM'));
  assert.throws(() => b.do('reconfirm', { id: b.st }, { keepOpen: -EGP(9600), acceptClose: -EGP(9600) }), code('FIELD'));
  const c = b.ok('keepOpen');
  assert.deepEqual([c.closed, c.kept, b.farm()], [0, -EGP(9600), -9600]);
  const st = b.s.settlements[0];
  assert.equal(st.pending, null);
  assert.deepEqual(st.confirms, [{ id: c.id, date: c.date, note: undefined, closed: 0, kept: -EGP(9600) }]);
  b.do('collectFarm', { farmId: 'f1', amount: EGP(9600), date: '2026-12-15' });
  assert.equal(b.farm(), 0);
  // اتحصّل، فتصليح تاني بيسأل على الجديد بس
  b.fix(80000);
  assert.equal(b.asked(), -(86250 - 76650));
  b.fix(100000); // رجعت لأصلها بعد ما حصّلنا الفرق: كله بقى ليه
  assert.equal(b.asked(), 9600);
});

test('الفرق ليه: فاضل لحد ما يتدفع', () => {
  const b = start(90000); b.pay(86250); b.fix(100000); b.ok('keepOpen');
  assert.equal(b.farm(), 9600);
  b.pay(9600, '2026-12-15');
  assert.equal(b.farm(), 0);
});

test('تصليح تاني وتالت: كل واحد بيسأل على اللي جديد عليه بس', () => {
  const b = start(); b.pay(95850);
  b.fix(90000); b.ok('keepOpen'); // −٩٦٠٠
  b.fix(80000);
  assert.equal(b.asked(), -9600); // الفرق الجديد لوحده، مش ١٩٢٠٠
  b.ok('acceptClose');
  assert.equal(b.farm(), -9600); // الأول لسه في حسابه
  b.fix(85000); // رجع ٤٨٠٠: بيقلّل اللي عليه، من غير سؤال
  assert.equal(b.asked(), 0);
  assert.equal(b.farm(), -(9600 - (81450 - 76650)));
  b.fix(100000);
  // الصافي ٩٥٨٥٠ زي الأول، واتحاسبنا على −٩٦٠٠ بره: يبقى له ٩٦٠٠ عندك
  assert.equal(b.farm(), 9600);
});

test('الفرق بيدخل باقي الدورة الجديدة مرة واحدة', () => {
  const b = start(); b.pay(95850); b.fix(90000); b.ok('keepOpen');
  b.do('openCycle', { farmId: 'f1', date: '2026-12-15' });
  b.do('sale', sale({ date: '2026-12-16', amount: EGP(100000) }));
  const g = settleSuggestion(b.s, { farmId: 'f1' });
  assert.deepEqual([g.net, g.before, g.paid, g.left].map(v => v / 100), [95850, -9600, 0, 86250]);
  const s2 = b.do('settle', settle({ date: '2026-12-17' }));
  assert.equal(b.farm(), 86250);
  b.pay(86250, '2026-12-18');
  assert.equal(b.farm(), 0);
  // اتخصم من الدورة الجديدة خلاص، فرجوع البيعة لأصلها فرق جديد كله
  b.fix(100000);
  assert.equal(b.asked(), 9600);
  b.ok('keepOpen');
  assert.equal(b.farm(), 9600);
  assert.ok(s2);
});

test('تحصيل من العميل في الدورة المفتوحة بينزل من المدفوع، والباقي مظبوط', () => {
  const b = start(); b.pay(95850); b.fix(90000); b.ok('keepOpen');
  b.do('openCycle', { farmId: 'f1', date: '2026-12-15' });
  b.do('sale', sale({ date: '2026-12-16', amount: EGP(100000) }));
  b.pay(5000, '2026-12-16'); b.do('collectFarm', { farmId: 'f1', amount: EGP(9600), date: '2026-12-16' });
  const g = settleSuggestion(b.s, { farmId: 'f1' });
  assert.deepEqual([g.before, g.paid, g.left].map(v => v / 100), [-9600, -4600, 90850]);
});

test('تغيير الاختيار بعدين: بيسأل بالرصيد قبل وبعد، ويرجع زي ما كان', () => {
  const b = start(); b.pay(95850); b.fix(90000);
  const c = b.ok('acceptClose');
  assert.equal(b.farm(), 0);
  assert.throws(() => b.do('changeClose', { id: c.id, keep: true }), e => e.code === 'CONFIRM' && e.before === 0 && e.after === -EGP(9600));
  assert.throws(() => b.do('changeClose', { id: c.id, keep: true }, { acceptBalance: 5 }), code('CONFIRM'));
  const k = b.do('changeClose', { id: c.id, keep: true, note: 'لسه ماتحاسبناش' }, { acceptBalance: -EGP(9600) });
  assert.deepEqual([k.closed, k.kept, k.date, k.root, b.farm()], [0, -EGP(9600), c.date, c.id, -9600]);
  assert.throws(() => b.do('changeClose', { id: k.id, keep: true }), code('EMPTY'));
  b.fix(80000); b.ok('keepOpen');
  // الأول يتغيّر وبعده تصليح تاني: الأرقام المتأكدة ماتتغيّرش
  const back = b.do('changeClose', { id: k.id, keep: false }, { acceptBalance: -EGP(9600) });
  assert.equal(b.farm(), -9600);
  assert.equal(b.s.settlements[0].pending, null);
  assert.equal(b.s.settlements[0].confirms.length, 2);
  assert.throws(() => b.do('cancel', { id: back.id }), /آخر تأكيد/);
  assert.throws(() => b.do('changeClose', { id: b.st, keep: true }), code('TARGET'));
});

test('التأكيد مابيتعدّلش منه غير الاختيار والبيان', () => {
  const b = start(); b.pay(95850); b.fix(90000); const c = b.ok('acceptClose');
  for (const bad of [{ closed: 5 }, { closed: -EGP(9600), kept: 5 }, { closed: -EGP(9600) + 5, kept: -5 }, { total: 5 }, { commission: 5 }, { date: '2026-12-27' }, { closed: 0 }]) assert.throws(() => b.do('edit', { id: c.id, ...bad }), code('SETTLE'), JSON.stringify(bad));
  b.do('edit', { id: c.id, note: 'بيان' });
  assert.equal(b.farm(), 0);
});

test('إلغاء تصفية فرقها لسه في حسابه مسموح، واللي اتحاسبنا عليه لأ', () => {
  const b = start(); b.pay(95850); b.fix(90000); const c = b.ok('acceptClose');
  assert.throws(() => b.do('cancel', { id: b.st }), code('SETTLE'));
  b.do('changeClose', { id: c.id, keep: true }, { acceptBalance: -EGP(9600) });
  b.do('cancel', { id: b.st });
  assert.equal(b.farm(), 90000 - 95850);
});

test('سجل قديم من غير kept معناه «اتحاسبنا» وبيرجع بنفس الأرقام', async () => {
  const b = start(); b.pay(95850); b.fix(90000); const c = b.ok('acceptClose');
  assert.equal('kept' in c, false); // نفس شكل القديم بالظبط
  const s = derive(await planImport([], exportBook(await chain('', b.ledger))));
  assert.deepEqual([s.cash.get('f1') || 0, s.settlements], [0, b.s.settlements]);
});

test('التحصيل من العميل: نفس تنبيه التكرار، ومبلغ موجب بس', () => {
  const b = book(), r = b.do('collectFarm', { farmId: 'f1', amount: EGP(100) });
  assert.equal(b.cash('f1'), EGP(100));
  assert.deepEqual(preview(b.ledger, collectFarm(b.s, { farmId: 'f1', amount: EGP(100) }, b.ctx())).similar, [r.id]);
  assert.deepEqual(preview(b.ledger, payFarm(b.s, { farmId: 'f1', amount: EGP(100) }, b.ctx())).similar, []);
  assert.throws(() => b.do('collectFarm', { farmId: 'f1', amount: 0 }), code('FIELD'));
  b.do('edit', { id: r.id, amount: EGP(50) });
  assert.equal(b.cash('f1'), EGP(50));
});
