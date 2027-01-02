// أرقام السواق: رقم أو أكتر، اختياري. كل الأسامي والأرقام متخيّلة
import test from 'node:test';
import assert from 'node:assert/strict';
import { book } from './helpers.js';
import { kit } from './bridge.test.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
const A = '01000000001', B = '01000000002', C = '01000000003';
const field = e => e.code === 'FIELD';

test('أكتر من رقم على السواق، وتعديل الاسم أو الإيقاف مابيشيلهمش، والفاضي بيمسح', () => {
  const b = book(), e = () => b.s.idx.entities.get('q');
  b.do('setEntity', { entityId: 'q', kind: 'driver', name: 'سواق قاف', phone: A, phones: [B, C] });
  b.do('setEntity', { entityId: 'q', name: 'سواق قاف الجديد' }); b.do('setEntity', { entityId: 'q', archived: true });
  assert.deepEqual([e().phone, e().phones], [A, [B, C]]);
  b.do('setEntity', { entityId: 'q', phones: null }); assert.deepEqual([e().phone, e().phones], [A, undefined]);
});
test('أرقام زيادة للسواق بس، ومن غير مكرر ولا فاضي', () => {
  const b = book(), put = (kind, phones) => () => b.do('setEntity', { entityId: 'q', kind, name: 'اسم قاف', phones });
  assert.throws(put('merchant', [B]), field);
  for (const bad of [[], [B, B], [''], [5], B]) assert.throws(put('driver', bad), field, JSON.stringify(bad));
});
test('الشاشة والدفتر: أرقام على سواق قديم في حركة واحدة، ورصيده زي ما هو، وبترجع من النسخة', async () => {
  const k = kit(), E = () => k.p.X.E.d1, was = JSON.stringify([...k.state.cash]);
  const tx = k.do(db => { Object.assign(db.E.find(e => e.id === 'd1'), { ph: A, phs: [B] }); });
  assert.equal(tx.recs.length, 1); assert.deepEqual([E().ph, E().phs], [A, [B]]); assert.equal(JSON.stringify([...k.state.cash]), was);
  assert.equal(k.do(() => {}).recs.length, 0, 'من غير تغيير مافيش حركة');
  assert.deepEqual((await planImport([], exportBook(await chain('', k.ledger)))).findLast(r => r.entityId === 'd1').phones, [B]);
  k.do(db => { Object.assign(db.E.find(e => e.id === 'd1'), { ph: '', phs: [] }); }); assert.deepEqual([E().ph, E().phs], [undefined, undefined]);
});
