// بيانات الشركة والقوايم اللي بتتضاف من الإعدادات.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book } from './helpers.js';
import { appendChecked } from '../src/rules.js';
import { listOf } from '../src/derive.js';

const png = 'data:image/png;base64,AAAA';

test('بيانات الشركة: تغيير حقل مايمسحش الباقي ومايكررش اللوجو في السجل', () => {
  const b = book();
  assert.deepEqual(b.s.company, { name: '', phone: '', logo: '' });
  b.do('setCompany', { name: 'شركة متخيّلة', phone: '000', logo: png });
  const r = b.do('setCompany', { phone: '111' });
  assert.equal('logo' in r, false);
  assert.deepEqual(b.s.company, { name: 'شركة متخيّلة', phone: '111', logo: png });
  b.do('setCompany', { logo: '' });
  assert.deepEqual(b.s.company, { name: 'شركة متخيّلة', phone: '111', logo: '' });
});

test('الاسم مايبقاش فاضي، واللوجو صورة صغيرة بس', () => {
  const b = book();
  assert.throws(() => b.do('setCompany', { name: ' ' }), /اسم/);
  assert.throws(() => b.do('setCompany', {}), /حاجة/);
  assert.throws(() => b.do('setCompany', { logo: 'https://example.com/a.png' }), /صورة/);
  assert.throws(() => b.do('setCompany', { logo: 'data:image/svg+xml;base64,AAAA' }), /صورة/);
  assert.throws(() => b.do('setCompany', { logo: 'data:image/png;base64,' + 'A'.repeat(400000) }), /كبير/);
});

test('بيانات الشركة: كل خانة بآخر قيمة ليها في السجل، والقفل مابيمنعهاش', () => {
  const b = book();
  const old = b.do('setCompany', { name: 'الاسم القديم', phone: '000' });
  const c = book();
  c.ledger = appendChecked(c.ledger, [old, { ...old, id: 'n', opId: 'n', createdAt: '2020-01-01T00:00:00.000Z', name: 'الاسم الجديد', phone: undefined }]);
  assert.deepEqual(c.s.company, { name: 'الاسم الجديد', phone: '000', logo: '' });
  b.do('lockPeriod', { until: '2026-12-31' });
  b.do('setCompany', { phone: '1' });
});

test('مورد العلف قايمة بس: مافيش عليه أي عملية لسه', () => {
  const b = book();
  b.do('setEntity', { entityId: 'v1', kind: 'feed_supplier', name: 'مورد علف' });
  assert.throws(() => b.do('openCash', { entityId: 'v1', amount: 5 }), /رصيد/);
  assert.throws(() => b.do('box', { from: 'WH', to: 'v1', intact: 5 }), /عهدة/);
  assert.throws(() => b.do('payFactory', { factoryId: 'v1', amount: 5 }), /جهة/);
  b.do('removeEntity', { entityId: 'v1' });
});

test('القوايم: كل نوع لوحده بالترتيب، من غير المحذوف، والمؤرشف بالطلب', () => {
  const b = book();
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'أحمد المتخيّل' });
  b.do('setEntity', { entityId: 'd3', kind: 'driver', name: 'مؤرشف', archived: true });
  b.do('setEntity', { entityId: 'd4', kind: 'driver', name: 'محذوف' });
  b.do('removeEntity', { entityId: 'd4' });
  assert.deepEqual(listOf(b.s, 'driver').map(e => e.entityId), ['d2', 'd1']);
  assert.equal(listOf(b.s, 'driver', { archived: true }).length, 3);
  assert.deepEqual(listOf(b.s, 'farm', { clientId: 'c1' }).map(e => e.entityId), ['f1']);
  assert.equal(listOf(b.s, 'client').length, 2);
});

test('زر + في العلف له قايمته، ومستقل عن زر + في السمك', () => {
  const b = book();
  assert.deepEqual(b.s.settings.feedPlus, []);
  b.do('setSettings', { plus: ['out', 'in'] }); b.do('setSettings', { feedPlus: ['ret', 'dist'] });
  assert.deepEqual([b.s.settings.plus, b.s.settings.feedPlus], [['out', 'in'], ['ret', 'dist']]);
  b.do('setSettings', { plus: ['sale'] }); assert.deepEqual(b.s.settings.feedPlus, ['ret', 'dist']);
});
