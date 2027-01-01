// المسئول ورقم الهاتف للمبيع، ورقم الهاتف للعميل، ومزرعته الرئيسية. كل الأسامي والأرقام متخيّلة
import test from 'node:test';
import assert from 'node:assert/strict';
import { book } from './helpers.js';
import { kit } from './bridge.test.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { clientsTable } from '../src/clients.js';
const ent = (b, id) => b.s.idx.entities.get(id);

test('المسئول ورقم الهاتف بيتحفظوا على المبيع، والتعديل مابيشيلش الباقي، والفاضي بيمسح', () => {
  const b = book();
  b.do('setEntity', { entityId: 'z', kind: 'merchant', name: 'مبيع زين', manager: 'مسئول زين', phone: '01000000001' });
  b.do('setEntity', { entityId: 'z', name: 'مبيع زين الجديد' });
  assert.deepEqual([ent(b, 'z').manager, ent(b, 'z').phone], ['مسئول زين', '01000000001']);
  b.do('setEntity', { entityId: 'z', phone: null });
  assert.deepEqual([ent(b, 'z').manager, ent(b, 'z').phone], ['مسئول زين', undefined]);
  b.do('removeEntity', { entityId: 'z' }); assert.equal(ent(b, 'z').manager, 'مسئول زين');
});
test('المسئول للمبيع بس', () => {
  const b = book();
  assert.throws(() => b.do('setEntity', { entityId: 'y', kind: 'driver', name: 'سواق', manager: 'حد' }), e => e.code === 'FIELD');
});
test('مبيع بمسئول بيرجع من النسخة الاحتياطية', async () => {
  const k = kit(); k.do(db => { Object.assign(db.E.find(e => e.id === 'm1'), { mg: 'مسئول', ph: '01000000002' }); });
  const back = await planImport([], exportBook(await chain('', k.ledger)));
  assert.equal(back.findLast(r => r.entityId === 'm1').manager, 'مسئول');
});
test('الشاشة والدفتر: عميل جديد برقمه ومزرعته في عملية واحدة، والرقم على العميل مش على المزرعة', () => {
  const k = kit(), E = id => k.p.X.E[id];
  const tx = k.do(db => { db.E.push({ id: 'c9', kind: 'client', name: 'عميل تسعة', ph: '01000000009' }, { id: 'f9', kind: 'farm', name: 'مزرعة تسعة', c: 'c9', def: 1 }); });
  assert.equal(new Set(tx.recs.map(r => r.opId)).size, 1); assert.equal(tx.recs.length, 2);
  assert.deepEqual([E('c9').ph, E('f9').ph, E('f9').name], ['01000000009', undefined, 'مزرعة تسعة']);
  k.do(db => { db.E.push({ id: 'm9', kind: 'merch', name: 'مبيع تسعة', mg: 'مسئول تسعة', ph: '01000000008' }); });
  assert.deepEqual([E('m9').mg, E('m9').ph], ['مسئول تسعة', '01000000008']);
  k.do(db => { const e = db.E.find(e => e.id === 'm9'); e.mg = ''; e.ph = '01000000007'; });
  assert.deepEqual([E('m9').mg, E('m9').ph], [undefined, '01000000007']);
  assert.equal(k.do(() => {}).recs.length, 0);
});
test('جدول العملاء: الاسم والرقم والمزرعة الرئيسية زي ما هم، والعمود الفاضي عند الكل مابيظهرش', () => {
  const k = kit();
  k.do(db => { db.E.find(e => e.id === 'f2').off = 1; db.E = db.E.filter(e => e.id !== 'zz'); });
  k.do(db => { db.E.push({ id: 'c0', kind: 'client', name: 'أول عميل', ph: '01000000003' }, { id: 'f0', kind: 'farm', name: 'أول عميل', c: 'c0', def: 1 }); });
  assert.deepEqual(clientsTable(k.state), { head: ['اسم العميل', 'رقم الهاتف', 'المزرعة الرئيسية', 'مزارع أخرى'], rows: [['أول عميل', '01000000003', 'أول عميل', ''], ['عميل', '', 'بحري', 'قبلي (موقوفة)']] });
  const b = book('2026-12-20'), one = { idx: { entities: new Map([...b.s.idx.entities].filter(([, e]) => e.kind === 'client' || (e.kind === 'farm' && e.isDefault))) } };
  assert.deepEqual(clientsTable(one).head, ['اسم العميل', 'رقم الهاتف', 'المزرعة الرئيسية']);
  k.do(db => { db.E.find(e => e.id === 'c0').off = 1; });
  assert.deepEqual(clientsTable(k.state).rows[0], ['أول عميل', '01000000003', 'أول عميل', '', 'موقوف']);
});
