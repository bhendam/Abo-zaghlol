// شغل مزرعة عمره ما يغيّر أرقام مزرعة تانية: كشفها، وتصفيتها، والفرق اللي بيتقفل عند تأكيدها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { statement } from '../src/derive.js';
import { settleSuggestion } from '../src/settle.js';
import { BookError } from '../src/errors.js';

const tryDo = (b, op, input, opts = {}) => {
  try { return b.do(op, input, opts); } catch (e) {
    if (!(e instanceof BookError)) throw e;
    if (e.code !== 'CONFIRM' || opts.asked) return e.code;
    return tryDo(b, op, input, { ...opts, asked: true, acceptNetDelta: e.netDelta, acceptClose: e.close });
  }
};

test('تعديل بيعة متصفّية ومدفوعة: الفرق كله بيتقفل ولو مزرعة تانية اتصفّت في النص', () => {
  const b = book(), x = b.do('sale', sale({ amount: EGP(10000) }));
  b.do('settle', { farmId: 'f1', commission: 0 });
  b.do('sale', sale({ amount: EGP(8000) }));
  b.do('sale', sale({ farmId: 'f2', amount: EGP(5000) }));
  b.do('settle', { farmId: 'f2' });
  b.do('payFarm', { farmId: 'f1', amount: EGP(10000) });
  tryDo(b, 'edit', { id: x.id, amount: EGP(9000) });
  assert.throws(() => b.do('reconfirm', { id: b.s.settlements.find(s => s.farmId === 'f1').id }), e => e.code === 'CONFIRM' && e.close === -EGP(1000));
  tryDo(b, 'reconfirm', { id: b.s.settlements.find(s => s.farmId === 'f1').id });
  assert.equal(b.cash('f1'), EGP(8000));
  assert.ok(statement(b.s, 'f1').every(r => b.s.idx.recs.get(r.id).farmId === 'f1'));
});

test('دفاتر عشوائية: أرقام المزرعة واحدة، بشغل المزرعة التانية أو من غيره', () => {
  const closes = new Set(); let paidSeen = 0;
  for (let k = 1; k <= 60; k++) {
    let seed = k * 7919;
    const R = n => Math.floor((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 * n), pick = a => a[R(a.length)];
    const alone = book(), both = book(), sales = [];
    const look = b => {
      const st = b.s.settlements.filter(s => s.farmId === 'f1'), pending = st.find(s => s.pending);
      let close = null;
      if (pending) try { b.do('reconfirm', { id: pending.id }, {}); close = 'من غير سؤال'; } catch (e) { close = e.close ?? e.code; }
      const g = settleSuggestion(b.s, { farmId: 'f1' });
      return { close, rows: statement(b.s, 'f1').map(r => [r.type, r.date, r.amount, r.after]), g: [g.before, g.net, g.paid, g.left], settled: st.map(s => [s.net, s.totalNow, s.commissionNow]) };
    };
    for (let i = 0; i < 25; i++) {
      const date = `2026-12-${10 + Math.min(10, Math.floor(i / 3) + R(2))}`, amount = EGP(1 + R(9000)), n = R(sales.length || 1);
      const act = pick(['sale', 'sale', 'expense', 'payFarm', 'payAll', 'settle', 'settle', 'edit', 'edit', 'reconfirm']);
      const run = b => {
        if (act === 'sale') return tryDo(b, 'sale', sale({ date, amount }));
        if (act === 'expense') return tryDo(b, 'expense', { date, farmId: 'f1', category: 'عمال', amount: EGP(50) });
        if (act === 'payFarm') return tryDo(b, 'payFarm', { date, farmId: 'f1', amount });
        if (act === 'payAll') return b.cash('f1') > 0 && tryDo(b, 'payFarm', { date, farmId: 'f1', amount: b.cash('f1') });
        if (act === 'settle') return tryDo(b, 'settle', { farmId: 'f1', date });
        if (act === 'reconfirm') return tryDo(b, 'reconfirm', { id: b.s.settlements.find(s => s.farmId === 'f1' && s.pending)?.id });
        const root = sales[n]?.[b === alone ? 0 : 1];
        return root && tryDo(b, 'edit', { id: b.s.idx.current.get(root)?.id, amount });
      };
      const a = run(alone);
      for (let j = R(3); j > 0; j--) {
        const f = { farmId: 'f2', date };
        pick([() => tryDo(both, 'sale', sale({ ...f, merchantId: 'm2', amount: EGP(500) })), () => tryDo(both, 'settle', f), () => tryDo(both, 'payFarm', { ...f, amount: EGP(70) })])();
      }
      const c = run(both);
      assert.equal(typeof a, typeof c, `${act} في دفتر ${k}`);
      if (act === 'sale' && a.id) sales.push([a.id, c.id]);
      const x = look(alone), y = look(both);
      assert.deepEqual(y, x, `دفتر ${k} بعد ${act}`);
      if (typeof x.close === 'number') closes.add(x.close);
      if (x.g[2]) paidSeen++;
    }
  }
  assert.ok(closes.size > 10 && paidSeen > 50, `${closes.size} ${paidSeen}`);
});
