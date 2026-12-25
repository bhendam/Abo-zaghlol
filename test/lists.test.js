// بند المصروف، و«مافيش تلج»، وقوايم الإعدادات، ونسبة العمولة العامة، وترتيب السجل.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { iceSuggestion } from '../src/trips.js';
import { settleSuggestion } from '../src/settle.js';
import * as ops from '../src/ops.js';
import { appendChecked } from '../src/rules.js';

const D = '2026-12-20';

test('«مافيش تلج النهارده» لمزرعة في يوم، ومابيحرّكش رصيد، وتلج بعده بيلغيه', () => {
  const b = book(), no = (f = 'f1', d = D) => iceSuggestion(b.s, f, d).none;
  assert.equal(no(), false);
  const x = b.do('noIce', { farmId: 'f1' });
  assert.deepEqual([no(), no('f2'), no('f1', '2026-12-19'), b.s.cash.size], [true, false, false, 0]);
  assert.throws(() => b.do('noIce', { farmId: 'f1' }), /متسجّل/);
  b.do('cancel', { id: x.id });
  assert.equal(no(), false);
  b.do('noIce', { farmId: 'f1' });
  b.do('ice', { farmId: 'f1', factoryId: 'i1', qty: 1, supplierPrice: 5 });
  assert.equal(no(), false);
  assert.throws(() => b.do('noIce', { farmId: 'f1' }), /تلج/);
});

test('قوايم الإعدادات: بداية جاهزة، وكل قايمة تتغيّر لوحدها وتتفضّى', () => {
  const b = book(), s = () => b.s.settings;
  assert.deepEqual([s().boxCounts, s().iceCounts, s().farmItems, s().companyItems, s().discountReasons, s().plus],
    [[70, 84, 60], [60, 70, 90], ['عمال', 'نثريات'], ['إيجار', 'مرتبات', 'كهربا', 'بنزين', 'أخرى'], ['سماح', 'خصم بضاعة', 'فرق حساب'], []]);
  b.do('setSettings', { boxCounts: [70, 84], farmItems: ['عمال', 'شباك'] });
  b.do('setSettings', { boxCounts: [], discountReasons: ['وزن ناقص'], plus: ['sale', 'box'] });
  assert.deepEqual([s().boxCounts, s().farmItems, s().discountReasons, s().plus], [[], ['عمال', 'شباك'], ['وزن ناقص'], ['sale', 'box']]);
  for (const o of [{ boxCounts: [0] }, { boxCounts: ['7'] }, { iceCounts: [1, 1] }, { farmItems: [' '] }, { farmItems: 'عمال' }, { plus: [3] }, { companyItems: Array.from({ length: 101 }, (_, i) => 'ب' + i) }]) assert.throws(() => b.do('setSettings', o));
});

test('بند اتشال من القايمة يفضل في الحركات القديمة، وبند بره القايمة مقبول', () => {
  const b = book(), e = b.do('expense', { farmId: 'f1', category: 'شباك', amount: 5 });
  b.do('setSettings', { farmItems: ['عمال'] });
  assert.equal(b.s.live.find(r => r.id === e.id).category, 'شباك');
  assert.equal(b.do('edit', { id: e.id, category: 'عمال' }).category, 'عمال');
});

test('النسبة العامة مكان 4/96 بس: المزرعة وآخر تصفية قبلها', () => {
  const b = book(), r = () => { const g = settleSuggestion(b.s, { farmId: 'f1' }); return [g.num, g.den]; };
  assert.deepEqual(r(), [4, 96]);
  b.do('setSettings', { num: 5, den: 95 });
  assert.deepEqual(r(), [5, 95]);
  b.do('sale', sale());
  b.do('settle', settle({ num: 3, den: 97 }));
  assert.deepEqual(r(), [3, 97]);
  b.do('setEntity', { entityId: 'f1', num: 6, den: 94 });
  assert.deepEqual(r(), [6, 94]);
  assert.throws(() => b.do('setSettings', { num: 5 }), /النسبة/);
});

test('ساعة الموبايل رجعت أو سبقت: آخر حركة في السجل هي اللي تكسب', () => {
  const b = book(), at = now => (op, i) => { b.ledger = appendChecked(b.ledger, ops[op](b.s, i, { ...b.ctx(), now })); };
  const back = at('2020-01-01T00:00:00.000Z'), ahead = at('2062-01-01T00:00:00.000Z');
  ahead('setEntity', { entityId: 'm1', name: 'سابق' }); ahead('setCompany', { name: 'سابقة' }); ahead('setSettings', { lateDays: 9 });
  back('setEntity', { entityId: 'm1', name: 'الأخير' }); back('setCompany', { name: 'الأخيرة' }); back('setSettings', { lateDays: 3 }); back('removeEntity', { entityId: 'm2' });
  assert.deepEqual([b.s.idx.entities.get('m1').name, b.s.company.name, b.s.settings.lateDays, b.s.idx.entities.get('m2').deleted], ['الأخير', 'الأخيرة', 3, true]);
});
