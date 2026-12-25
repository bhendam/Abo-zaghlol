// «تجاهل» لتنبيه للعلم: بيختفي لحد ما حالته تتغيّر، وبيرجع مع النسخة
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { example, T } from './feed-helpers.js';
import { alerts } from '../src/alerts.js';
import { feedAlerts } from '../src/feed.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive } from '../src/derive.js';

const code = c => e => e.code === c;
const look = (b, o) => alerts(b.s, { today: b.today, ...o }).know;
const hide = (b, a) => b.do('ignoreAlert', { key: a.key, print: a.print });

test('التجاهل بيشيل التنبيه من القايمة والعدد، ويرجع لما رقمه يتغيّر', () => {
  const b = book(); b.do('collect', { merchantId: 'm1', amount: EGP(500) });
  const a = look(b).items.find(i => i.kind === 'negative_cash');
  hide(b, a);
  assert.deepEqual([look(b).count, look(b).items, look(b).ignored], [0, [], [a]]);
  b.do('collect', { merchantId: 'm1', amount: EGP(1) });
  assert.deepEqual([look(b).items.map(i => i.amount), look(b).ignored], [[-EGP(501)], []]);
});

test('إظهاره تاني باليد، والتراجع عن التجاهل', () => {
  const b = book(); b.do('collect', { merchantId: 'm1', amount: EGP(500) });
  const a = look(b).items[0]; hide(b, a); b.do('showAlert', { key: a.key });
  assert.equal(look(b).count, 1);
  assert.throws(() => b.do('showAlert', { key: a.key }), code('EMPTY'));
  hide(b, a); b.do('undo', { opId: b.s.idx.lastOp });
  assert.equal(look(b).count, 1);
});

test('الأيام اللي بتزيد لوحدها مابترجّعش التنبيه', () => {
  const b = book(); b.do('sale', sale({ date: '2026-12-01' }));
  const late = () => look(b).items.filter(i => ['late_payment', 'old_cycle'].includes(i.kind));
  b.today = '2026-12-25';
  assert.equal(late().length, 2);
  late().forEach(a => hide(b, a));
  b.today = '2026-12-30';
  assert.equal(late().length, 0);
});

test('تلف السجل والنسخة مالهمش تجاهل', () => {
  const b = book(), items = look(b, { damaged: true, backup: { due: true, since: 30 } }).items;
  assert.deepEqual(items.map(i => [i.kind, i.key]), [['damaged', undefined], ['backup', undefined]]);
  for (const key of ['damaged', 'backup', 'backup:x', 'x', '']) assert.throws(() => b.do('ignoreAlert', { key, print: '1' }), code('FIELD'), key);
  assert.throws(() => b.do('ignoreAlert', { key: 'negative_cash:m1' }), code('FIELD'));
});

test('تنبيهات العلف كمان، ومابتخلطش بين تنبيهين لنفس الجهة', () => {
  const { b, batch, sell } = example(); sell({ kg: 10500, driverId: undefined });
  const [a] = feedAlerts(b.s).know.items;
  assert.equal(a.kind, 'feed_over'); hide(b, a);
  assert.deepEqual([feedAlerts(b.s).know.count, feedAlerts(b.s).know.ignored.length], [0, 1]);
  sell({ kg: T(1), driverId: undefined });
  assert.equal(feedAlerts(b.s).know.count, 1);
  assert.equal(b.source(batch.id).over, 1500);
});

test('بيرجع مع النسخة، ومابيلمسش أي رصيد أو حركة', async () => {
  const b = book(); b.do('collect', { merchantId: 'm1', amount: EGP(500) });
  const was = b.s; hide(b, look(b).items[0]);
  assert.deepEqual([[...b.s.cash], b.s.live.length], [[...was.cash], was.live.length]);
  const back = derive(await planImport([], exportBook(await chain('', b.ledger))));
  assert.equal(alerts(back, { today: b.today }).know.count, 0);
  const id = b.ledger.at(-1).id;
  assert.throws(() => b.do('cancel', { id }), code('TARGET'));
  assert.throws(() => b.do('edit', { id, print: '2' }), code('TARGET'));
});

test('تصفية لم تُدفع: الباقي للمزرعة من غير دورتها المفتوحة، وبتختفي بالدفع أو التجاهل', () => {
  const b = book(), owed = () => look(b).items.filter(i => i.kind === 'unpaid_settlement').map(i => [i.id, i.amount / 100, i.date]);
  b.do('sale', sale({ date: '2026-12-10' }));
  assert.deepEqual(owed(), [], 'من غير تصفية مافيش مستحق');
  b.do('settle', settle({ date: '2026-12-10' }));
  assert.deepEqual(owed(), [['f1', 95850, '2026-12-10']]);
  b.do('sale', sale({ date: '2026-12-15', amount: EGP(7000) }));
  b.do('expense', { farmId: 'f1', category: 'عمال', amount: EGP(100), date: '2026-12-15' });
  assert.deepEqual(owed(), [['f1', 95850, '2026-12-10']], 'الدورة الجديدة مش داخلة');
  hide(b, look(b).items.find(i => i.kind === 'unpaid_settlement'));
  assert.deepEqual(owed(), []);
  b.do('payFarm', { farmId: 'f1', amount: EGP(50000), date: '2026-12-16' });
  assert.deepEqual(owed(), [['f1', 45850, '2026-12-10']]);
  b.do('payFarm', { farmId: 'f1', amount: EGP(45850), date: '2026-12-16' });
  assert.deepEqual(owed(), []);
});
