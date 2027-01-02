// رجوع النسخة: سلامة السجل بس، والدمج لما الموبايل يبقى بداية الملف، وغير كده استبدال.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { book, sale, settle, EGP } from './helpers.js';
import { chain } from '../src/chain.js';
import { exportBook, inspectImport, planImport, planReplace } from '../src/backup.js';
import { derive } from '../src/derive.js';
import { commissionOf } from '../src/money.js';

const file = async l => exportBook(await chain('', l));
const code = c => e => e.code === c;
const grow = (b, n = 1) => { for (let i = 0; i < n; i++) b.do('collect', { merchantId: 'm1', amount: EGP(5) }); return b; };

test('التصفية بتحفظ تقريبها، والقديمة بتقريب تاني ترجع وتتعدّل بيه', async () => {
  const b = book(), x = b.do('sale', sale({ amount: EGP(99000) }));
  assert.equal(b.do('settle', settle()).round, 5000);
  const at10 = commissionOf(EGP(99000), 4, 96, 1000);
  assert.equal(at10, EGP(4130));
  const old = b.ledger.map(r => r.type === 'settlement' ? { ...r, round: 1000, autoCommission: at10, commission: at10 } : r);
  const back = await planImport([], await file(old));
  assert.equal(derive(back).settlements[0].commissionNow, at10);
  b.ledger = back;
  b.do('edit', { id: x.id, amount: EGP(98000) }, { acceptNetDelta: -EGP(1000) + (at10 - commissionOf(EGP(98000), 4, 96, 1000)) });
  assert.equal(b.s.settlements[0].commissionNow, commissionOf(EGP(98000), 4, 96, 1000));
});

test('قواعد القبول مابتترجعش على القديم: حركة مقبولة زمان ومرفوضة دلوقتي بترجع', async () => {
  const b = book();
  b.do('sale', sale());
  b.do('settle', settle({ commission: EGP(4000) }));
  const old = b.ledger.map(r => r.type === 'settlement' ? (({ reason, ...o }) => o)(r) : r);
  assert.equal((await planImport([], await file(old))).length, old.length);
});

test('السلامة لسه بتتفحص: رابط لحركة مش موجودة، أو حركة متلغية مرتين، أو رقم متكرر', async () => {
  const b = book(), x = b.do('sale', sale());
  const v = b.do('cancel', { id: x.id });
  const base = b.ledger, more = async r => file([...base, { ...v, id: 'zz', opId: 'zz', ...r }]);
  await assert.rejects(planImport([], await more({ voidOf: 'مش هنا' })));
  await assert.rejects(planImport([], await more({})));
  await assert.rejects(planImport([], await more({ id: x.id, voidOf: base[3].id })));
  await assert.rejects(planImport([], await more({ type: 'undo', voidOf: undefined, undoOf: 'مش هنا' })));
});

test('ملف من إصدار أحدث: حدّث البرنامج', async () => {
  const f = JSON.parse(await file(book().ledger));
  await assert.rejects(planImport([], JSON.stringify({ ...f, format: 99 })), code('UPDATE'));
  assert.equal(f.format, 10, 'فيها تليفونات السواقين ونقل المكونات، و0.1.17 مايعرفهمش، فهو اللي يقول حدّث البرنامج');
  assert.equal((await planImport([], JSON.stringify({ ...f, format: 1 }))).length, f.count);
  for (const format of [0, null, undefined, 'x', 1.5]) await assert.rejects(planImport([], JSON.stringify({ ...f, format })), code('FILE'));
});

test('نوع حركة أو حقل مجهول في ملف سلسلته سليمة: حدّث البرنامج، مش غلطة غامضة', async () => {
  const b = book(), r = b.do('collect', { merchantId: 'm1', amount: 5 });
  for (const odd of [{ type: 'حاجة جديدة' }, { type: 'constructor' }, { type: 'collection', newField: 1 }]) await assert.rejects(planImport([], await file([...b.ledger, { ...r, id: 'zz', opId: 'zz', ...odd }])), code('UPDATE'));
  const bad = JSON.parse(await file(b.ledger)); bad.ledger[3].type = 'حاجة جديدة';
  await assert.rejects(planImport([], JSON.stringify(bad)), code('CHAIN'));
});

test('ملف ثابت من كل إصدار لسه بيرجع بنفس الأرصدة', async () => {
  const dir = new URL('./fixtures/', import.meta.url);
  for (const n of fs.readdirSync(dir)) {
    const { file: f, cash, feed, accounts, boxes } = JSON.parse(fs.readFileSync(new URL(n, dir)));
    const s = derive(await planImport([], JSON.stringify(f)));
    assert.deepEqual(Object.fromEntries(s.cash), cash, n);
    if (accounts) assert.deepEqual(Object.fromEntries(s.feed.accounts), accounts, n);
    else for (const [id, a] of s.feed.accounts) assert.deepEqual([a.clientId, a.farmId], [id, null], `${n}: القديم كله على الحساب الشخصي`);
    if (boxes) assert.deepEqual(Object.fromEntries([...s.boxes].filter(([k]) => !k.startsWith('#')).map(([k, v]) => [k, v.intact])), boxes, n);
    if (feed) assert.deepEqual(Object.fromEntries(s.feed.suppliers), feed, n);
  }
  assert.ok(fs.readdirSync(dir).length);
});

test('الدمج لما سجل الموبايل هو بداية الملف بس', async () => {
  const phone = grow(book()), text = await file(phone.ledger);
  const more = book(); more.ledger = [...phone.ledger]; more.ctx = () => ({ today: more.today, now: 'x', newId: () => crypto.randomUUID() }); grow(more, 2);
  const f = await file(more.ledger);
  assert.deepEqual([(await inspectImport(phone.ledger, f)).mode, (await planImport(phone.ledger, f)).length], ['merge', 2]);
  assert.equal((await inspectImport([], f)).mode, 'merge');
  const same = await inspectImport(phone.ledger, text);
  assert.deepEqual([same.mode, same.leaving], ['nothing', 0]);
  const older = await inspectImport(more.ledger, text);
  assert.deepEqual([older.mode, older.leaving, older.mine.count, older.file.count], ['nothing', 2, more.ledger.length, phone.ledger.length], 'ملف أقدم: مافيش جديد، والاستبدال بيشيل ٢');
  await assert.rejects(planImport(more.ledger, text), code('NOTHING'));
});

test('سجلين اتفرّعوا: التحصيل مايدخلش مرتين، والمعروض استبدال', async () => {
  const b = book(), fork = () => { const c = book(); c.ledger = [...b.ledger]; c.ctx = () => ({ today: c.today, now: 'x', newId: () => crypto.randomUUID() }); return grow(c); };
  const mine = fork(), f = await file(fork().ledger), look = await inspectImport(mine.ledger, f);
  assert.deepEqual([look.mode, look.leaving], ['replace', 1]);
  await assert.rejects(planImport(mine.ledger, f), code('DIVERGED'));
  assert.equal(derive(await planReplace(f)).cash.get('m1'), -EGP(5));
});

test('موبايل عليه أول المدة بس، أو اسم قديم في الملف: استبدال مش رفض وخلاص', async () => {
  const old = grow(book()), f = await file(old.ledger), fresh = book();
  fresh.ledger = [];
  fresh.do('openBox', { loc: 'WH', intact: 50 });
  assert.equal((await inspectImport(fresh.ledger, f)).mode, 'replace');
  assert.equal((await planReplace(f)).length, old.ledger.length);
});
