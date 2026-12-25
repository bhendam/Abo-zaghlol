// تعديل عمولة ومصاريف تصفية محفوظة، والمصاريف اللي ماتنزلش تحت الصفر، والدفعة اللي اتعدّلت بعد «اتحاسبنا».
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { settleSuggestion } from '../src/settle.js';
import { statement } from '../src/derive.js';

const code = c => e => e.code === c;
const start = ({ total = 96000, costs = [], paid, ...o } = {}) => {
  const b = book('2026-12-28');
  b.x = b.do('sale', sale({ date: '2026-12-10', amount: EGP(total) }));
  b.costs = costs.map(n => b.do('expense', { farmId: 'f1', category: 'عمال', amount: EGP(n), date: '2026-12-10' }));
  b.do('settle', settle({ date: '2026-12-11', ...o }));
  b.id = b.s.settlements[0].id;
  if (paid) b.p = b.do('payFarm', { farmId: 'f1', amount: EGP(paid), date: '2026-12-12' });
  return b;
};
const st = b => b.s.settlements.find(s => s.id === b.id);
const farm = b => b.cash('f1') / 100;
const net = b => st(b).net / 100;
// زي الشاشة: يشوف الفرق ويوافق
const ok = (b, op, input) => {
  try { return b.do(op, input); } catch (e) { if (e.code !== 'CONFIRM') throw e; b.saw = e; return b.do(op, input, { acceptNetDelta: e.netDelta }); }
};
const fix = (b, o) => ok(b, 'fixSettlement', { id: b.id, ...o });
const answer = (b, how = 'acceptClose') => {
  try { return b.do('reconfirm', { id: b.id }); } catch (e) { if (e.code !== 'CONFIRM') throw e; b.saw = e; return b.do('reconfirm', { id: b.id }, { [how]: e.close }); }
};

test('عمولة تصفية مدفوعة نزلت: نفس التصفية، والسؤال يظهر، وكل إجابة برصيدها', () => {
  for (const [how, left] of [['acceptClose', 0], ['keepOpen', 1000]]) {
    const b = start({ paid: 92000 });
    assert.throws(() => b.do('fixSettlement', { id: b.id, commission: EGP(3000) }), e => e.code === 'CONFIRM' && e.settlementId === b.id && e.commissionDelta === -EGP(1000) && e.netDelta === EGP(1000) && e.oldNet === EGP(92000) && e.newNet === EGP(93000));
    fix(b, { commission: EGP(3000) });
    assert.deepEqual([b.s.settlements.length, st(b).id, st(b).commissionNow, st(b).pending.diff, st(b).reason], [1, b.id, EGP(3000), EGP(1000), 'تعديل عمولة']);
    answer(b, how);
    assert.equal(b.saw.close, EGP(1000));
    assert.deepEqual([farm(b), st(b).pending], [left, null]);
  }
});

test('العمولة طلعت، ومش مدفوعة: الرصيد يبقى الصافي الجديد من غير سؤال', () => {
  const b = start(); fix(b, { commission: EGP(5000), reason: 'اتفاق' });
  assert.equal(st(b).reason, 'اتفاق');
  assert.deepEqual([b.do('reconfirm', { id: b.id }).closed, farm(b)], [0, 91000]);
});

test('دورة أحدث مفتوحة وفيها بيع: التعديل يعدّي، والدورة زي ما هي', () => {
  const b = start({ paid: 92000 });
  b.do('sale', sale({ date: '2026-12-20', amount: EGP(50000) }), { openCycle: true });
  fix(b, { commission: EGP(3000), costTotal: EGP(500) }); answer(b, 'keepOpen');
  assert.deepEqual([farm(b), b.s.cycles.get('f1').total / 100, b.s.cycles.get('f1').costTotal], [50500, 50000, 0]);
});

test('مجموع المصاريف: الفرق بند واحد، وبيتعدّل مش بيتكرر، ويختفي لو رجع لأصله', () => {
  const b = start({ costs: [1000] });
  const lines = () => b.s.live.filter(r => ['expense', 'expense_cut'].includes(r.type)).map(r => [r.type, r.amount / 100, r.note]);
  fix(b, { costTotal: EGP(1500) });
  assert.deepEqual([net(b), st(b).costDiff / 100], [90500, 500]);
  fix(b, { costTotal: EGP(1700), costReason: 'ونش' });
  assert.deepEqual(lines(), [['expense', 1000, undefined], ['expense', 700, 'ونش']]);
  fix(b, { costTotal: EGP(400) });
  assert.deepEqual([lines().at(-1), net(b), st(b).costDiff / 100], [['expense_cut', 600, 'فرق مصاريف'], 91600, -600]);
  fix(b, { costTotal: EGP(1000) });
  assert.deepEqual([lines().length, net(b), st(b).pending, st(b).costDiff], [1, 91000, null, 0]);
  assert.throws(() => b.do('fixSettlement', { id: b.id, costTotal: -5 }), code('FIELD'));
  assert.throws(() => b.do('fixSettlement', { id: b.id, costTotal: EGP(1000) }), code('EMPTY'));
  assert.throws(() => b.do('fixSettlement', { id: b.x.id, costTotal: 5 }), code('TARGET'));
  assert.throws(() => b.do('fixSettlement', { id: b.id, commission: -5 }), code('FIELD'));
});

test('فرق المصاريف اللي اتكتب مع التصفية هو نفسه اللي بيتعدّل، وإلغاء التصفية بيشيله', () => {
  const b = start({ costs: [1000], costTotal: EGP(1500) });
  fix(b, { costTotal: EGP(2000) });
  assert.equal(b.s.live.filter(r => r.type === 'expense').length, 2);
  b.do('cancel', { id: b.id });
  assert.deepEqual([farm(b), b.s.cycles.get('f1').costTotal / 100], [95000, 1000]);
  const c = start({ costs: [1000] }); fix(c, { costTotal: EGP(1500) }); c.do('cancel', { id: c.id });
  assert.deepEqual([farm(c), c.s.cycles.get('f1').costTotal / 100], [95000, 1000]);
});

test('بيعة تتصلّح بعد تعديل العمولة: التعديل اليدوي بيفضل فوق العمولة الجديدة', () => {
  const b = start(); fix(b, { commission: EGP(3000) });
  ok(b, 'edit', { id: b.x.id, amount: EGP(48000) });
  assert.equal(st(b).commissionNow, EGP(1000)); // ٢٠٠٠ ناقص ١٠٠٠
  fix(b, { commission: EGP(2000) }); // رجعت آلي
  ok(b, 'edit', { id: st(b) && b.s.live.find(r => r.type === 'sale').id, amount: EGP(96000) });
  assert.equal(st(b).commissionNow, EGP(4000));
  assert.equal(st(b).reason, undefined);
});

test('العمولة كانت وصلت صفر وبعدها اتكتبت: الرقم المكتوب هو اللي يتحسب', () => {
  const b = start({ commission: 0 });
  ok(b, 'edit', { id: b.x.id, amount: EGP(48000) });
  assert.equal(st(b).commissionNow, 0);
  fix(b, { commission: EGP(500) });
  ok(b, 'edit', { id: b.s.live.find(r => r.type === 'sale').id, amount: EGP(96000) });
  assert.equal(st(b).commissionNow, EGP(2500));
});

test('النسبة اتغيّرت على التصفية: العمولة منها، وتصليح البيعة والتصفية الجاية عليها', () => {
  const b = start(); fix(b, { num: 5, den: 95 });
  assert.deepEqual([st(b).commissionNow / 100, st(b).num, st(b).den, st(b).reason], [5050, 5, 95, undefined]);
  ok(b, 'edit', { id: b.x.id, amount: EGP(190000) });
  assert.equal(st(b).commissionNow, EGP(10000));
  answer(b);
  b.do('sale', sale({ date: '2026-12-20', amount: EGP(95000) }), { openCycle: true });
  assert.equal(settleSuggestion(b.s, { farmId: 'f1' }).commission, EGP(5000));
  assert.throws(() => b.do('fixSettlement', { id: b.id, num: 5 }), code('FIELD'));
});

test('تصفية بيعها كله اتلغى: مالهاش عمولة', () => {
  const b = start(); ok(b, 'cancel', { id: b.x.id });
  assert.throws(() => b.do('fixSettlement', { id: b.id, commission: 5 }), code('SETTLE'));
  assert.equal(net(b), 0);
});

test('السبب بيتغيّر بعد التعديل، والتراجع بيرجّع كل حاجة في مرة', () => {
  const b = start({ costs: [1000], paid: 91000 }), was = JSON.stringify(b.s.settlements);
  fix(b, { commission: EGP(3000), costTotal: EGP(400) });
  const last = b.s.idx.lastOp;
  b.do('edit', { id: b.id, reason: 'صاحبنا' });
  assert.equal(st(b).reason, 'صاحبنا');
  b.do('undo', { opId: b.s.idx.lastOp }); b.do('undo', { opId: last });
  assert.equal(JSON.stringify(b.s.settlements), was);
});

test('إلغاء مصروف عليه تنازل: المصاريف تقف عند صفر والتأكيد يعدّي', () => {
  const b = start({ costs: [1000], costTotal: EGP(400) });
  ok(b, 'cancel', { id: b.costs[0].id });
  assert.deepEqual([b.saw.netDelta, st(b).costsNow, net(b), farm(b)], [EGP(400), 0, 92000, 92000]);
  b.do('reconfirm', { id: b.id });
  assert.equal(st(b).pending, null);
});

test('مصروفين واحد بس اتلغى أو اتعدّل: التنازل ينزل على قد اللي فاضل', () => {
  const b = start({ costs: [1000, 300], costTotal: EGP(400) }); // تنازل ٩٠٠
  ok(b, 'cancel', { id: b.costs[0].id });
  assert.deepEqual([st(b).costsNow, st(b).costDiff / 100, net(b)], [0, -300, 92000]);
  const c = start({ costs: [1000, 300], costTotal: EGP(400) });
  ok(c, 'edit', { id: c.costs[0].id, amount: EGP(700) });
  assert.deepEqual([st(c).costsNow / 100, st(c).costDiff / 100], [100, -900]);
  const cut = c.s.live.find(r => r.type === 'expense_cut');
  assert.throws(() => c.do('edit', { id: cut.id, amount: EGP(1001) }), code('FIELD'));
});

test('دفتر من نسخة قديمة وقف على مصاريف بالسالب: التأكيد بيصلّحه', () => {
  for (const paid of [undefined, 91600]) {
    const b = start({ costs: [1000], costTotal: EGP(400), paid });
    const v = b.do('cancel', { id: b.costs[0].id }, { acceptNetDelta: EGP(400) });
    b.ledger = b.ledger.filter(r => !(r.opId === v.opId && r.id !== v.id)); // القديم كان بيلغي المصروف لوحده
    assert.equal(st(b).costsNow, -EGP(600));
    answer(b, 'keepOpen');
    assert.deepEqual([st(b).costsNow, st(b).pending, net(b), farm(b)], [0, null, 92000, paid ? 400 : 92000]);
    if (paid) assert.equal(b.saw.close, EGP(400));
  }
});

// صافي ٩٢٠٠٠ اندفع، البيعة نزلت والصافي بقى ٨٢٨٠٠، واتحاسبنا على ٩٢٠٠
const settledOut = () => { const b = start({ paid: 92000 }); ok(b, 'edit', { id: b.x.id, amount: EGP(86400) }); answer(b); b.out = -st(b).confirms[0].closed / 100; return b; };

test('الدفعة اتعدّلت بعد «اتحاسبنا»: التصفية ترجع للتأكيد بالرقم الجديد', () => {
  const b = settledOut();
  assert.deepEqual([b.out, farm(b), net(b)], [9200, 0, 82800]);
  b.do('edit', { id: b.p.id, amount: EGP(50000) });
  assert.deepEqual(st(b).pending, { oldNet: EGP(82800), newNet: EGP(82800), diff: 0, outside: { was: -EGP(9200), now: 0 } });
  assert.throws(() => b.do('reconfirm', { id: b.id }), e => e.code === 'CONFIRM' && e.close === 0 && e.before === EGP(42000) && e.after === EGP(32800));
  answer(b);
  assert.deepEqual([farm(b), st(b).pending], [32800, null]);
  b.do('cancel', { id: b.id }); // مابقاش فيه حاجة اتحاسبت بره
  assert.equal(farm(b), 86400 - 50000);
});

test('الدفعة نزلت شوية: السؤال على اللي اندفع زيادة فعلاً بس', () => {
  for (const [how, left] of [['acceptClose', 0], ['keepOpen', -2200]]) {
    const b = settledOut(); b.do('edit', { id: b.p.id, amount: EGP(85000) });
    assert.deepEqual(st(b).pending.outside, { was: -EGP(9200), now: -EGP(2200) });
    answer(b, how);
    assert.deepEqual([b.saw.close, farm(b), st(b).pending], [-EGP(2200), left, null]);
    // تغيير الاختيار بعدها لسه شغّال
    const c = st(b).confirms.at(-1);
    b.do('changeClose', { id: c.id, keep: how === 'acceptClose' }, { acceptBalance: how === 'acceptClose' ? -EGP(2200) : 0 });
    assert.equal(st(b).pending, null);
  }
});

test('الدفعة اتلغت: محتاج تأكيد. ولو اتكتبت من جديد بنفس المبلغ مافيش سؤال', () => {
  const b = settledOut(); b.do('cancel', { id: b.p.id });
  assert.equal(st(b).pending.outside.now, 0);
  b.do('payFarm', { farmId: 'f1', amount: EGP(92000), date: '2026-12-13' });
  assert.deepEqual([st(b).pending, farm(b)], [null, 0]);
});

test('مابيرجّعش التأكيد من غير داعي: بيان أو تاريخ، دفعة بعده، مزرعة من غير تأكيد، أو «لسه في حسابه»', () => {
  const b = settledOut(); b.do('edit', { id: b.p.id, note: 'كاش', date: '2026-12-13' });
  const later = b.do('payFarm', { farmId: 'f1', amount: EGP(5000), date: '2026-12-14' });
  b.do('edit', { id: later.id, amount: EGP(3000) });
  assert.equal(st(b).pending, null);
  const c = start({ paid: 92000 }); c.do('edit', { id: c.p.id, amount: EGP(50000) });
  assert.deepEqual([st(c).pending, farm(c)], [null, 42000]);
  const d = start({ paid: 92000 }); ok(d, 'edit', { id: d.x.id, amount: EGP(86400) }); answer(d, 'keepOpen');
  d.do('edit', { id: d.p.id, amount: EGP(50000) });
  assert.deepEqual([st(d).pending, farm(d)], [null, 32800]);
});

test('تحصيل اتكتب بعد «اتحاسبنا» واتعدّل: ماكانش موجود وقتها، فمابيرجّعش التأكيد', () => {
  const b = settledOut(), c = b.do('collectFarm', { farmId: 'f1', amount: EGP(5000), date: '2026-12-14' });
  b.do('edit', { id: c.id, amount: EGP(6000) });
  assert.deepEqual([st(b).pending, farm(b)], [null, 6000]);
});

test('«اتحاسبنا» وبعدها «لسه في حسابه»: اللي لسه في حسابه مابيتسألش عليه تاني لما الدفعة تتعدّل', () => {
  const b = settledOut(); ok(b, 'edit', { id: b.s.live.find(r => r.type === 'sale').id, amount: EGP(76800) }); answer(b, 'keepOpen');
  b.do('edit', { id: b.p.id, amount: EGP(85000) });
  assert.deepEqual([st(b).pending, farm(b)], [null, -2200]);
});

test('الدفعة اتعدّلت والبيعة كمان قبل التأكيد: سؤال واحد بالرقم الصح', () => {
  const b = settledOut(); b.do('edit', { id: b.p.id, amount: EGP(85000) });
  ok(b, 'edit', { id: b.s.live.find(r => r.type === 'sale').id, amount: EGP(76800) }); // الصافي ٧٣٦٠٠
  answer(b);
  assert.deepEqual([b.saw.close, farm(b)], [-EGP(85000 - 73600), 0]);
});

test('دفعة لمزرعة اتنقلت لمزرعة تانية بعد «اتحاسبنا»', () => {
  const b = settledOut(); b.do('edit', { id: b.p.id, farmId: 'f2' });
  answer(b);
  assert.deepEqual([farm(b), b.cash('f2') / 100], [82800, -92000]);
});

test('تصفية أحدث بعدها: رقم الأحدث بيمشي مع الرصيد الصح', () => {
  const b = settledOut();
  b.do('sale', sale({ date: '2026-12-20', amount: EGP(48000) }), { openCycle: true });
  const s2 = b.do('settle', settle({ date: '2026-12-21' }));
  b.do('edit', { id: b.p.id, amount: EGP(50000) }); answer(b);
  assert.deepEqual([farm(b), statement(b.s, 'f1').find(r => r.id === s2.id).after / 100], [32800 + 46000, 32800 + 46000]);
});

test('عشوائي: تعديل الدفعة بعد «اتحاسبنا» بيوصل لنفس رصيد دفتر كانت الدفعة فيه صح من الأول', () => {
  let seed = 7, seen = 0;
  const upTo = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, amt = () => 1000 * (1 + upTo(120));
  for (let i = 0; i < 300; i++) {
    const [total, wrong, right, sold, second] = [amt(), amt(), amt(), amt(), amt()], two = upTo(2), drop = !upTo(4);
    const run = (paid, fixTo) => {
      const b = start({ total, paid });
      const change = n => { const id = b.s.live.find(r => r.type === 'sale').id; if (n !== b.s.idx.recs.get(id).amount / 100) ok(b, 'edit', { id, amount: EGP(n) }); };
      change(sold); if (st(b).pending) answer(b);
      b.said = st(b).confirms.some(c => c.closed);
      if (fixTo) { if (drop) { b.do('cancel', { id: b.p.id }); b.do('payFarm', { farmId: 'f1', amount: EGP(fixTo), date: '2026-12-12' }); } else b.do('edit', { id: b.p.id, amount: EGP(fixTo) }); if (st(b).pending) { seen++; if (!two) answer(b); } }
      if (two) { change(second); if (st(b).pending) answer(b); }
      assert.equal(st(b).pending, null);
      return b;
    };
    const a = run(wrong, right), b = run(right);
    // اللي ماتقالش فيها «اتحاسبنا» الدفعة فيها بتغيّر الرصيد وبس. والتأكيدين ممكن يتقفلوا في سؤال واحد، فبنقارن لما البيعة تتصلّح مرة
    if (!two && a.said) assert.equal(farm(a), farm(b), JSON.stringify({ i, total, wrong, right, sold }));
    assert.equal(farm(a), net(a) - right - st(a).confirms.reduce((t, c) => t + c.closed, 0) / 100);
  }
  assert.ok(seen > 50, seen);
});

test('المصاريف لوحدها على تصفية مدفوعة: السؤال يظهر بالرقم الصح، زيادة أو نقصان، والدفع في نفس اليوم أو بعده', () => {
  for (const date of ['2026-12-11', '2026-12-12']) for (const [costs, close] of [[700, -200], [400, 100]]) for (const how of ['acceptClose', 'keepOpen']) {
    const b = start({ costs: [500] }); b.do('payFarm', { farmId: 'f1', amount: EGP(91500), date });
    fix(b, { costTotal: EGP(costs) });
    assert.throws(() => b.do('reconfirm', { id: b.id }), e => e.code === 'CONFIRM' && e.close === EGP(close));
    answer(b, how);
    assert.deepEqual([farm(b), st(b).pending], [how === 'keepOpen' ? close : 0, null]);
  }
});

test('مصروف أو بيعة اتكتبوا متأخر بتاريخ التصفية نفسه: نفس السؤال، حتى لو بعدها تصفية في نفس اليوم', () => {
  for (const two of [false, true]) for (const late of ['expense', 'sale']) {
    const b = book('2026-12-28'), date = '2026-12-10';
    b.do('sale', sale({ date, amount: EGP(96000) })); b.do('settle', settle({ date })); b.id = b.s.settlements[0].id;
    b.do('payFarm', { farmId: 'f1', amount: EGP(92000), date });
    if (two) { b.do('sale', sale({ date, amount: EGP(48000) }), { openCycle: true }); b.do('settle', settle({ date })); b.do('payFarm', { farmId: 'f1', amount: EGP(46000), date }); }
    if (late === 'expense') { if (two) continue; ok(b, 'expense', { date, farmId: 'f1', category: 'عمال', amount: EGP(300) }); }
    else { const i = sale({ date, amount: EGP(24000) }), n = EGP(23000); b.do('sale', i, { toSettled: b.id, acceptNetDelta: n }); }
    answer(b);
    assert.deepEqual([b.saw?.close, farm(b)], [late === 'sale' ? EGP(23000) : -EGP(300), 0], `${late} ${two}`);
  }
  // مصاريف التصفية الأولى بعد تصفية تانية في نفس اليوم، والتانية مدفوعة كمان
  const b = book('2026-12-28'), date = '2026-12-10';
  b.do('sale', sale({ date, amount: EGP(96000) })); b.do('settle', settle({ date })); b.id = b.s.settlements[0].id;
  b.do('payFarm', { farmId: 'f1', amount: EGP(92000), date });
  b.do('sale', sale({ date, amount: EGP(48000) }), { openCycle: true }); b.do('settle', settle({ date }));
  fix(b, { costTotal: EGP(200) }); answer(b);
  assert.deepEqual([b.saw.close, farm(b)], [-EGP(200), 46000]);
});
