// «المزيد» في فاتورة البيع: بكش فارغ راح على نفس العربية. مخفي لحد ما يتفتح، وبيرجع مخفي وفاضي مع كل فاتورة
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const start = async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  a.c = c; a.pick = (k, i, box = 'main') => a.tap(`${box} .fx [data-a=party][data-v^="${k}|"]`, i);
  a.emp = (box = 'main') => a.f.locator(`${box} [data-n=emp]`).count(); a.fx = (box = 'main') => a.f.locator(`${box} .fx`).innerText();
  a.sales = async n => (await a.ledger()).slice(n).filter(r => r.type === 'sale');
  a.open = async id => { await a.f.evaluate(id => APP.open('edit', id, ''), id); await a.f.locator('.ov [data-n=n]').waitFor(); };
  a.live = root => a.page.evaluate(root => HOST.book.state.live.find(r => (r.root || r.id) === root), root);
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=fish]'); await a.tap('.opc [data-v=sale]');
  return a;
};
const LINE = /\+2\s*فارغ، على العربية\s*80/;
test('مقفول: مافيش خانة. مفتوح: 2 فارغ، وسطرها بيفضل باين. وبعد الحفظ كل حاجة بترجع مخفية وفاضية', { timeout: 90000 }, async () => {
  const a = await start(), n = (await a.ledger()).length;
  assert.equal(await a.emp(), 0); assert.doesNotMatch(await a.fx(), /فارغ/);
  await a.pick('a', 0); await a.pick('b', 0); await a.put('n', 78); await a.put('pr', 70000); assert.equal(await a.emp(), 0);
  await a.tap('main [data-a=mo]'); assert.equal(await a.f.evaluate(() => document.activeElement.dataset.n), 'emp', 'الكيبورد على الخانة');
  await a.put('emp', 2); assert.match(await a.fx(), LINE);
  await a.tap('main [data-a=mo]'); assert.equal(await a.emp(), 0); assert.match(await a.fx(), LINE, 'السطر باين والخانة مقفولة');
  const before = await a.page.evaluate(() => Object.fromEntries([...HOST.book.state.boxes].map(([k, v]) => [k, v.intact])));
  await a.page.waitForTimeout(470); await a.tap('[data-a=save][data-v=g]');
  assert.match(await a.toast(), /78 بكشة? و2 فارغ/);
  const [r, ...more] = await a.sales(n); assert.deepEqual([r.boxes, r.empties, r.amount, more.length], [78, 2, 7000000, 0]);
  assert.deepEqual([await a.boxes(r.farmId) - (before[r.farmId] || 0), await a.boxes(r.merchantId) - (before[r.merchantId] || 0)], [-80, 80]);
  assert.equal(await a.emp(), 0); assert.doesNotMatch((await a.fx()), /\+2/);
  await a.pick('b', 1); await a.put('n', 60); await a.put('pr', 54000); await a.save();
  const last = (await a.sales(n)).at(-1); assert.deepEqual([last.boxes, 'empties' in last], [60, false]);
  assert.deepEqual(a.errors, []); await a.c.close();
});
test('التعديل: الفارغ قدامك، وبيروح مع المبيع الجديد، ويتمسح، والحذف والتراجع بياخدوه', { timeout: 90000 }, async () => {
  const a = await start(), n = (await a.ledger()).length;
  await a.pick('a', 0); await a.pick('b', 0); await a.put('n', 78); await a.tap('main [data-a=mo]'); await a.put('emp', 2); await a.save();
  const [r] = await a.sales(n), m0 = await a.boxes(r.merchantId); assert.equal(r.amount, 0, 'مسودة');
  await a.open(r.id); assert.equal(await a.val('emp'), '2'); const n1 = (await a.ledger()).length; await a.save(); assert.equal((await a.ledger()).length, n1); assert.match(await a.toast(), /لا يوجد تغيير/);
  await a.open(r.id); await a.put('pr', 70000); await a.save(); assert.deepEqual([(await a.live(r.id)).amount, (await a.live(r.id)).empties], [7000000, 2], 'السعر على المسودة بيسيب الفارغ');
  const id = (await a.live(r.id)).id; await a.f.evaluate(id => APP.open('vw', id, ''), id); const sheet = await a.f.locator('.vw').innerText(); assert.match(sheet, /بكش فارغ\s*2/); assert.match(sheet, /إجمالي البكش\s*80/);
  await a.tap('.vw [data-a=edit]'); const other = a.f.locator('.ov .fx [data-a=party][data-v^="b|"]:not(.on)').first(); if (!await other.count()) await a.f.locator('.ov [data-k=f-b] [data-q]').click(); await other.click(); await a.quiet(); await a.save();
  const e = await a.live(r.id); assert.notEqual(e.merchantId, r.merchantId); assert.equal(e.empties, 2); assert.equal(await a.boxes(r.merchantId), m0 - 80);
  const to = await a.boxes(e.merchantId); await a.open(e.id); const x = a.f.locator('.ov [data-n=emp]'); await x.click(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.press('Backspace'); await a.quiet(); await a.save();
  const z = await a.live(r.id); assert.equal(z.empties, undefined); assert.equal(await a.boxes(e.merchantId), to - 2);
  await a.open(z.id); assert.equal(await a.emp('.ov'), 0); await a.tap('.ov [data-a=mo]'); await a.put('emp', 5); await a.save(); assert.equal(await a.boxes(e.merchantId), to + 3);
  await a.open((await a.live(r.id)).id); await a.tap('.ov [data-a=dlq]'); assert.match(await a.f.locator('.askw').innerText(), /78 بكشة? و5 فارغ/); await a.tap('.askw [data-a=void]'); assert.equal(await a.boxes(e.merchantId), to - 80);
  await a.tap('.tin [data-a=undo]'); assert.equal(await a.boxes(e.merchantId), to + 3);
  assert.deepEqual(a.errors, []); await a.c.close();
});
test('نقل بكش لوحده بعد فاتورة معها نفس الفارغ: بينبّه. وكشف بكش المبيع سطر واحد بالـ80', { timeout: 90000 }, async () => {
  const a = await start(), n = (await a.ledger()).length;
  await a.pick('a', 0); await a.pick('b', 0); await a.put('n', 78); await a.put('pr', 70000); await a.tap('main [data-a=mo]'); await a.put('emp', 2); await a.save();
  const [r] = await a.sales(n);
  await a.f.evaluate(id => { const v = APP.view(); v.S.d = null; v.S.tab = 'st'; v.S.sid = id; APP.refresh(); }, r.merchantId); const row = a.f.locator(`.l3[data-v="${r.id}"]`);
  assert.equal(await row.count(), 1); assert.match(await row.innerText(), /78 فاتورة و2 فارغ[\s\S]*\+80/); await row.click(); await a.quiet(); assert.match(await a.f.locator('.vw').innerText(), /بكش فارغ\s*2/, 'من كشف البكش بيفتح الفاتورة نفسها'); await a.tap('.vw [data-a=vwx]');
  await a.f.locator('nav [data-v=ops]').click();
  await a.tap('.og5 [data-v=bk]'); await a.page.waitForTimeout(460); await a.tap('.opc [data-v=mv]'); await a.page.waitForTimeout(460); await a.tap('[data-a=kd][data-v=emp]');
  for (const [k, id] of [['a', r.farmId], ['b', r.merchantId]]) { const x = a.f.locator(`main .fx [data-v="${k}|${id}"]`); if (!await x.count()) await a.f.locator(`main [data-k=f-${k}] [data-q]`).click(); await x.first().click(); await a.quiet(); }
  await a.put('n', 2); assert.match(await a.f.locator('#body > .ft .wn').innerText(), /2 بكشة? فارغ في فاتورة/);
  assert.deepEqual(a.errors, []); await a.c.close();
});
