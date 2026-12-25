// سجل تالف: نسخته متعلّمة، ورجوعه من نسخة سليمة بيكمّل باللي بعدها، واللي ضاع بيتعرض.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { chain, verifyChain } from '../src/chain.js';
import { exportBook, planImport, pack } from '../src/backup.js';
import { planRecover } from '../src/recover.js';
import { derive } from '../src/derive.js';

const rows = async l => (await chain('', l)).map((r, i) => ({ ...r, seq: i + 1 }));
const code = c => e => e.code === c;
const pay = (b, amount) => b.do('collect', { merchantId: 'm1', amount: EGP(amount) });
const spoil = (l, id, patch = { amount: 1 }) => l.map(r => r.id === id ? { ...r, ...patch } : r);
const cashOf = (list, id = 'm1') => derive(list).cash.get(id);

test('التالف موجود في النسخة: بيرجع منها، واللي بعدها بيكمّل', async () => {
  const b = book(); b.do('sale', sale()); const old = pay(b, 100);
  const good = exportBook(await rows(b.ledger));
  pay(b, 200);
  const all = await rows(b.ledger), r = await planRecover(spoil(all, old.id), good);
  assert.deepEqual([r.lost, r.missing, r.list.length], [[], 0, all.length]);
  assert.equal(cashOf(r.list), EGP(100000 - 300));
  assert.equal((await verifyChain(await chain('', r.list))).ok, true);
});

test('التالف بعد النسخة: بيتعرض بحركات عمليته، والباقي بيكمّل', async () => {
  const b = book(); b.do('sale', sale());
  const good = exportBook(await rows(b.ledger));
  const bad = pay(b, 200), fine = pay(b, 50);
  const r = await planRecover(spoil(await rows(b.ledger), bad.id), good);
  assert.deepEqual(r.lost.map(o => [o.why, o.recs.map(x => [x.id, x.type, x.date, x.merchantId])]), [['damaged', [[bad.id, 'collection', '2026-12-20', 'm1']]]]);
  assert.ok(r.list.some(x => x.id === fine.id));
  assert.equal(cashOf(r.list), EGP(100000 - 50));
});

test('حركة معتمدة على الضايعة بتتعرض هي كمان، ومابتسقطش في صمت', async () => {
  const b = book(), good = exportBook(await rows(b.ledger));
  const s = b.do('sale', sale()), e = b.do('edit', { id: s.id, amount: EGP(5000) }), st = b.do('settle', { farmId: 'f1', costTotal: EGP(300) });
  const last = b.do('collect', { merchantId: 'm2', amount: EGP(7) });
  const r = await planRecover(spoil(await rows(b.ledger), s.id), good);
  assert.deepEqual(r.lost.map(o => o.why), ['damaged', 'depends', 'depends']);
  assert.deepEqual(r.lost.map(o => o.recs.length), [1, 1, 2], 'التصفية وفرق مصاريفها مع بعض');
  assert.ok(r.lost[1].recs[0].id === e.id && r.lost[2].recs.some(x => x.id === st.id) && r.list.some(x => x.id === last.id));
});

test('ضايعة كان متراجع عنها: مش محتاجة تتكتب تاني', async () => {
  const b = book(), good = exportBook(await rows(b.ledger));
  b.do('sale', sale()); const x = pay(b, 200); b.do('undo', { opId: x.opId }); pay(b, 10);
  const r = await planRecover(spoil(await rows(b.ledger), x.id), good);
  assert.deepEqual([r.lost, cashOf(r.list)], [[], EGP(100000 - 10)]);
});

test('حركة ناقصة خالص من السجل: بتتعدّ', async () => {
  const b = book(); b.do('sale', sale());
  const good = exportBook(await rows(b.ledger)); const x = pay(b, 200); pay(b, 10);
  const r = await planRecover((await rows(b.ledger)).filter(y => y.id !== x.id), good);
  assert.deepEqual([r.missing, r.lost.length, cashOf(r.list)], [1, 0, EGP(100000 - 10)]);
});

test('من غير نسخة خالص: السليم يفضل والتالف يتعرض', async () => {
  const b = book(); b.do('sale', sale()); const x = pay(b, 200); pay(b, 10);
  const r = await planRecover(spoil(await rows(b.ledger), x.id));
  assert.deepEqual([r.lost.length, cashOf(r.list)], [1, EGP(100000 - 10)]);
});

test('توقيع حركة اتعدّل مع أرقامها: بتتكشف من اللي بعدها', async () => {
  const b = book(); b.do('sale', sale()); const good = exportBook(await rows(b.ledger));
  const x = pay(b, 200); pay(b, 10);
  const all = await rows(b.ledger), i = all.findIndex(r => r.id === x.id);
  const [forged] = await chain(all[i - 1].hash, [{ ...x, amount: 1 }]);
  const r = await planRecover(all.map((y, k) => k === i ? { ...forged, seq: y.seq } : y), good);
  assert.deepEqual(r.lost.map(o => o.recs[0].id), [x.id]);
});

test('سجل سليم، ونسخة من دفتر تاني: مرفوضين', async () => {
  const b = book(); b.do('sale', sale()); const x = pay(b, 200), all = await rows(b.ledger), good = exportBook(all);
  await assert.rejects(planRecover(all, good), code('NOTHING'));
  const other = book(); other.do('sale', sale({ amount: EGP(7) })); pay(other, 5);
  await assert.rejects(planRecover(spoil(all, x.id), exportBook(await rows(other.ledger))), code('DIVERGED'));
});

test('النسخة المتعلّمة تالفة ماترجعش مكان السليم، والمضغوط بيرجع زي النص', async () => {
  const b = book(); b.do('sale', sale()); const all = await rows(b.ledger);
  await assert.rejects(planImport([], exportBook(all, { damaged: true })), code('CHAIN'));
  const gz = await pack(exportBook(all));
  assert.ok(gz.length < exportBook(all).length / 2);
  assert.equal((await planImport([], gz)).length, all.length);
  assert.equal((await planImport([], new Blob([gz]))).length, all.length);
  await assert.rejects(planImport([], gz.slice(0, 200)), code('FILE'));
});
