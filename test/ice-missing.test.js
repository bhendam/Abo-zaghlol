// تطليعة من غير تلج متسجّل: بتفضل في القايمة لحد ما يتكتب أو يتقال «مافيش تلج». ومابتمنعش حاجة.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { alerts } from '../src/alerts.js';
import { settleSuggestion } from '../src/settle.js';

const list = b => alerts(b.s, { today: b.today }).confirm.items.filter(x => x.kind === 'ice_missing').map(x => [x.farmId, x.date]);
const D = '2026-12-20', E = '2026-12-19';

test('مرة لكل مزرعة في اليوم، مهما كانت البيعات، والمسودة تطليعة برضه', () => {
  const b = book();
  b.do('sale', sale({ driverId: 'd1' })); b.do('sale', sale({ merchantId: 'm2' })); b.do('sale', sale({ date: E, amount: 0, boxes: 5 })); b.do('sale', sale({ farmId: 'f2' }));
  assert.deepEqual(list(b), [['f1', E], ['f1', D], ['f2', D]]);
  assert.deepEqual(list(book()), []);
});

test('بتتشال بأي تلج متسجّل ولو مستني تأكيد، أو «مافيش تلج»، وترجع لو اتلغى', () => {
  const b = book(); b.do('sale', sale()); b.do('sale', sale({ date: E }));
  const ice = b.do('ice', { farmId: 'f1', factoryId: 'i1', qty: 5, supplierPrice: 100 });
  assert.deepEqual(list(b), [['f1', E]]);
  assert.equal(alerts(b.s, { today: D }).confirm.items.filter(x => x.kind === 'ice').length, 1, 'المستني تأكيد سطره لوحده');
  const no = b.do('noIce', { farmId: 'f1', date: E });
  assert.deepEqual(list(b), []);
  b.do('cancel', { id: ice.id }); b.do('cancel', { id: no.id });
  assert.equal(list(b).length, 2);
});

test('للعلم بس: التصفية بتقول الأيام ومابتقفش', () => {
  const b = book(); b.do('sale', sale({ date: E })); b.do('sale', sale()); b.do('sale', sale({ farmId: 'f2' }));
  assert.deepEqual(settleSuggestion(b.s, { farmId: 'f1', date: D }).iceMissing, [E, D]);
  assert.deepEqual(settleSuggestion(b.s, { farmId: 'f1', date: E }).iceMissing, [E]);
  b.do('settle', { farmId: 'f1' });
  assert.equal(list(b).length, 3, 'بعد التصفية كمان، لأن التلج المنسي لسه بيتكتب عليها');
  assert.deepEqual(settleSuggestion(b.s, { farmId: 'f1' }).iceMissing, []);
});

test('مزرعة مابتاخدش ثلج: مابتطلعش في القايمة ولا في التصفية، وترجع لما العلامة تتشال في نفس حفظة الثلج', () => {
  const b = book(); b.do('sale', sale({ date: E })); b.do('sale', sale({ farmId: 'f2' }));
  b.do('setEntity', { entityId: 'f1', noIce: true });
  assert.deepEqual(list(b), [['f2', D]]);
  assert.deepEqual(settleSuggestion(b.s, { farmId: 'f1' }).iceMissing, []);
  b.do('setEntity', { entityId: 'f1', name: 'اسم جديد' });
  assert.equal(b.s.idx.entities.get('f1').noIce, true, 'تعديل الاسم مابيشيلش العلامة');
  for (const off of [false, null]) {
    b.do('setEntity', { entityId: 'f1', noIce: true });
    b.do('setEntity', { entityId: 'f1', noIce: off });
    assert.deepEqual(list(b), [['f1', E], ['f2', D]]);
  }
  assert.throws(() => b.do('setEntity', { entityId: 'm1', noIce: true }), e => e.code === 'FIELD');
});

test('علامة «مابتاخدش ثلج» اتلغت من 2027-01-02: الأيام اللي بعدها بتتسأل، واللي قبلها ساكتة زي ما كانت، والعلامة ماتمسحتش', () => {
  const b = book('2027-01-03'); b.do('setEntity', { entityId: 'f1', noIce: true });
  for (const date of [E, '2027-01-01', '2027-01-02']) b.do('sale', sale({ date }));
  assert.deepEqual(list(b), [['f1', '2027-01-02']]);
  assert.equal(b.s.idx.entities.get('f1').noIce, true);
  b.do('noIce', { farmId: 'f1', date: '2027-01-02' });
  assert.deepEqual(list(b), [], '«مافيش ثلج» لليوم لسه شغالة');
});
