// معاد النسخة: كل ٢٠ عملية أو كل ١٢ ساعة، اللي ييجي الأول. والعدّ بالعمليات من آخر نسخة وصلت Drive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { backupStatus, backupDue, newerMark } from '../src/backup.js';
import { alerts } from '../src/alerts.js';

const L = [{ id: 'a', opId: '1' }, { id: 'b', opId: '2' }];
const due = (ledger, mark, now, auto = 20) => backupDue(backupStatus(ledger, mark), now, auto);
const mark = (o = {}) => ({ lastId: 'a', at: '2026-12-20T06:00:00.000Z', ...o });
const SOON = '2026-12-20T06:01:00.000Z';

test('كل ١٢ ساعة لو فيه جديد', () => {
  assert.equal(due([], null, SOON), false, 'دفتر فاضي');
  assert.equal(due(L, null, SOON), true, 'عمرها ما اترفعت');
  assert.equal(due(L, mark(), '2026-12-20T17:59:59.000Z'), false);
  assert.equal(due(L, mark(), '2026-12-20T18:00:00.000Z'), true);
  assert.equal(due(L, mark(), '2026-12-25T09:00:00.000Z'), true, 'كان مقفول أيام: أول ما يفتح');
  assert.equal(due(L, mark({ lastId: 'b' }), '2026-12-25T09:00:00.000Z'), false, 'مافيش جديد يترفع');
  assert.equal(due(L, mark(), '2026-12-19T06:00:00.000Z'), true, 'ساعة الموبايل رجعت');
});

const full = () => { const b = book(); return { b, m: mark({ lastId: b.ledger.at(-1).id }), n: () => b.do('collect', { merchantId: 'm1', amount: EGP(1) }) }; };
const since = (b, m) => backupStatus(b.ledger, m).since;

test('العدّ بالعمليات: الجديد والتعديل والإلغاء كل واحد بواحد، مهما كتب حركات', () => {
  const { b, m, n } = full();
  assert.equal(since(b, m), 0);
  const x = n();
  const y = b.do('edit', { id: x.id, amount: EGP(2) });
  b.do('cancel', { id: y.id });
  assert.equal(since(b, m), 3);
  const before = b.ledger.length;
  b.do('setEntity', { entityId: 'c9', kind: 'client', name: 'عميل تاء', farmId: 'f9', farmName: 'مزرعة تاء', openingCash: EGP(5), openingBoxes: 3 });
  assert.ok(b.ledger.length - before > 1);
  assert.equal(since(b, m), 4, 'عملية واحدة بكذا حركة');
  assert.throws(() => b.do('collect', { merchantId: 'm1', amount: 0 }));
  assert.equal(since(b, m), 4, 'المرفوض مايتعدّش');
});

test('تنبيه من ١٠، ونسخة من ٢٠', () => {
  const { b, m, n } = full();
  const show = () => alerts(b.s, { today: b.today, backup: { ...backupStatus(b.ledger, m), due: due(b.ledger, m, SOON) } }).know.items.filter(i => i.kind === 'backup');
  for (let i = 0; i < 9; i++) n();
  assert.deepEqual(show(), []);
  n();
  assert.deepEqual(show(), [{ kind: 'backup', since: 10, at: m.at, due: false }]);
  for (let i = 0; i < 9; i++) n();
  assert.equal(show()[0].due, false, '١٩');
  n();
  assert.deepEqual(show(), [{ kind: 'backup', since: 20, at: m.at, due: true }]);
  for (let i = 0; i < 5; i++) n();
  assert.deepEqual(show(), [{ kind: 'backup', since: 25, at: m.at, due: true }], 'من غير نت: العدد بيزيد ومعادها قايم');
});

test('رفع فشل مابيصفّرش، والرفع بياخد اللي اتسجّل لحد بدايته بس', () => {
  const { b, m, n } = full();
  for (let i = 0; i < 20; i++) n();
  const token = { lastId: b.ledger.at(-1).id }; // بداية الرفع
  n(); n();
  assert.deepEqual([since(b, m), due(b.ledger, m, SOON)], [22, true], 'من غير تأكيد مافيش حاجة اتغيّرت');
  const ok = newerMark(b.ledger, m, { ...token, at: SOON });
  assert.deepEqual([since(b, ok), due(b.ledger, ok, SOON)], [2, false], 'اللي اتسجّل وقت الرفع لسه برّه');
});

test('رفع قديم وصل متأخر مابيرجّعش العلامة لورا', () => {
  const { b, m, n } = full();
  n(); const old = { lastId: b.ledger.at(-1).id, at: SOON };
  n(); const fresh = { lastId: b.ledger.at(-1).id, at: SOON };
  assert.equal(newerMark(b.ledger, fresh, old), fresh);
  assert.equal(newerMark(b.ledger, old, fresh), fresh);
  assert.equal(newerMark(b.ledger, null, old), old);
  assert.throws(() => newerMark(b.ledger, m, { lastId: 'مش موجود', at: SOON }), /نسخة/);
});

test('الرقمين إعدادات، والتنبيه مايعدّيش النسخة', () => {
  const b = book();
  assert.deepEqual([b.s.settings.backupWarn, b.s.settings.backupAuto], [10, 20]);
  b.do('setSettings', { backupWarn: 3, backupAuto: 5 });
  assert.deepEqual([b.s.settings.backupWarn, b.s.settings.backupAuto], [3, 5]);
  for (const o of [{ backupWarn: 6 }, { backupAuto: 2 }, { backupWarn: 0 }, { backupAuto: 1.5 }]) assert.throws(() => b.do('setSettings', o));
  assert.equal(due(L, mark(), SOON, 1), true);
});
