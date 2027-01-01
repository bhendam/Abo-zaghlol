// كشف المزرعة على الشاشة والورق: الأيام بالترتيب مهما كان مكان الحركة في السجل
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// الدالة من كود الشاشة نفسه، مش نسخة منها
const src = fs.readFileSync(new URL('../app/reports/stm.js', import.meta.url), 'utf8'), at = src.indexOf('exS=(L,am)=>');
const exS = S => new Function('S', 'CO', 'sum', `let ${src.slice(at, src.indexOf('\nfunction stDoc', at))} return exS`)(S, ['ice', 'trip', 'exp', 'cut'], (l, f) => l.reduce((t, x) => t + f(x), 0));

test('تصحيح عمولة مكانه جنب تصفية قديمة مابيجرّش يومه فوق الأيام اللي قبله', () => {
  assert.ok(at > 0);
  const x = (type, date, m) => ({ r: { type, date, id: type + date }, m, b: 0, am: 0, ab: 0 });
  const L = [x('sale', '2026-11-05', 1000), x('settle', '2026-11-10', -40), x('cadj', '2026-11-26', 10), x('sale', '2026-11-20', 500), x('ice', '2026-11-20', -100), x('sale', '2026-11-26', 300)];
  for (const [S, dates, run, close] of [
    [{}, ['05', '10', '20', '26', '26'], [1000, 960, 1460, 1470, 1770], 1670],
    [{ xh: 1 }, ['05', '10', '20', '26', '26'], [1000, 960, 1460, 1470, 1770], 1770],
    [{ xdy: 1 }, ['05', '10', '20', '20', '26', '26'], [1000, 960, 1460, 1360, 1370, 1670], 1670],
  ]) {
    const E = exS(S)(L, 0);
    assert.deepEqual([E.L.map(r => r.r.date.slice(8)), E.L.map(r => r.am), E.close], [dates, run, close]);
  }
});
