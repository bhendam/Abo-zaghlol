// كل عملية سمك من الشاشة: تتسجّل، وتتعدّل، وتتحذف بسؤال، وترجع بالتراجع. والأرصدة بعد كل خطوة هي أرصدة السجل
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
// العملية: المجموعة، والزرار، والنوع جواه، والمتوقع في السجل، والخانات
const OPS = [
  ['fish', 'sale', '', 'sale', { n: 12, pr: 9000 }], ['cash', 'coll', '', 'collection', { n: 500 }], ['cash', 'coll', 'fcol', 'farm_collection', { n: 400 }], ['cash', 'pay:farm', '', 'farm_payment', { n: 300 }], ['cash', 'disc', '', 'discount', { n: 50 }], ['cash', 'cx', '', 'company_expense', { n: 75 }],
  ['bk', 'out', '', 'box', { n: 21 }], ['bk', 'in', '', 'box', { n: 9, bad: 2 }], ['bk', 'in', 'buy', 'box', { n: 30 }], ['bk', 'in', 'swap', 'box_swap', { n: 3, bad: 4 }], ['bk', 'out', 'rec', 'box', { bad: 2 }],
  ['bk', 'mv', 'emp', 'box', { n: 5 }], ['bk', 'mv', 'mm', 'box', { n: 4 }], ['bk', 'st', 'audit', 'audit', { n: 700, bad: 5 }], ['bk', 'st', 'fix', 'box_fix', { n: 1 }], ['bk', 'st', 'lost', 'box', { n: 2 }], ['bk', 'st', 'found', 'box', { n: 2 }],
  ['ice', 'ice', '', 'ice', { n: 40 }], ['ice', 'pay:ice', '', 'factory_payment', { n: 200 }], ['drv', 'trip', '', 'trip', { n: 650 }], ['drv', 'pay:driver', '', 'driver_payment', { n: 150 }],
];
test('كل عملية: حفظ وتعديل وحذف وتراجع', { timeout: 240000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' }), bad = [];
  const sum = () => a.page.evaluate(() => { const st = HOST.book.state, m = x => JSON.stringify([...x].filter(([, v]) => typeof v === 'number' ? v : v.intact || v.damaged).sort((p, q) => p[0] < q[0] ? -1 : 1)); return m(st.cash) + m(st.boxes); });
  const fx = () => a.f.locator('main .fx');
  for (const [g, o, kd, type, vals] of OPS) {
    const name = [g, o, kd].join('/');
    try {
      await a.f.locator('nav [data-v=ops]').click(); await a.tap(`.og5 [data-v=${g}]`); await a.page.waitForTimeout(460); await a.tap(`.opc [data-v="${o}"]`); await a.page.waitForTimeout(460); if (kd) await a.tap(`[data-a=kd][data-v="${kd}"]`);
      for (const side of ['fac', 'party', 'cat', 'rt']) for (const k of side === 'party' ? ['a', 'b'] : ['']) { const x = fx().locator(`[data-a=${side}]${k ? `[data-v^="${k}|"]` : ''}`); if (await x.count() && !await fx().locator(`[data-a=${side}]${k ? `[data-v^="${k}|"]` : ''}.on`).count()) { await x.nth(k === 'b' ? 1 : 0).click(); await a.quiet(); } }
      for (const [k, v] of Object.entries(vals)) await a.put(k, v);
      const chip = async box => { await a.f.locator(`${box} [data-n]`).first().click(); return (await a.f.locator(`${box} .fx button`, { hasText: /^(الرصيد|كله) / }).allInnerTexts()).join(); }, c0 = await chip('main');
      const b0 = await sum(), n = (await a.ledger()).length; await a.save();
      const L = (await a.ledger()).slice(n), r = L.find(r => r.type === type); assert.ok(r, `${name}: ${L.map(x => x.type)} ${await a.toast()} ${(await fx().innerText()).slice(0, 300)}`); const b1 = await sum();
      // تعديل من نفس الشاشة
      const k = Object.keys(vals)[0], live = () => a.page.evaluate(id => { const x = HOST.book.state.live.find(r => (r.root || r.id) === id); return x?.id; }, r.id);
      await a.f.evaluate(id => APP.open('edit', id, ''), r.id); await a.f.locator('.ov [data-n]').first().waitFor(); assert.equal(await a.val(k), String(vals[k]), name + ' القيمة في التعديل'); assert.equal(await chip('.ov'), c0, name + ' المقترح في التعديل'); const n1 = (await a.ledger()).length; await a.save(); assert.equal((await a.ledger()).length, n1, name + ' حفظ من غير تغيير'); assert.match(await a.toast(), /لا يوجد تغيير/, name); await a.f.evaluate(id => APP.open('edit', id, ''), r.id); await a.f.locator('.ov [data-n]').first().waitFor(); await a.put(k, vals[k] + 1); await a.save();
      const id = await live(); assert.notEqual(id, r.id, name + ' التعديل ' + await a.toast());
      // الحذف بيسأل الأول، و«رجوع» مابيحذفش
      await a.f.evaluate(id => APP.open('edit', id, ''), id); await a.tap('.ov [data-a=dlq]'); await a.tap('.askw [data-a=dlx]'); assert.equal(await live(), id); await a.tap('.ov [data-a=dlq]'); await a.tap('.askw [data-a=void]');
      assert.equal(await live(), undefined, name + ' الحذف'); assert.equal(await sum(), b0, name + ' الأرصدة بعد الحذف');
      await a.tap('.tin [data-a=undo]'); assert.equal(await live(), id, name + ' التراجع'); assert.ok(b1);
    } catch (e) { bad.push(name + ': ' + e.message.slice(0, 500)); await a.page.reload(); await a.up(); }
  }
  assert.deepEqual(bad, []); assert.deepEqual(a.errors, []); await c.close();
});
test('«حفظ وفاتورة أخرى» بيسيب المزرعة، ورجوع الموبايل بيقفل سؤال الحذف من غير ما يحذف', { timeout: 60000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=fish]'); await a.tap('.opc [data-v=sale]');
  const n = (await a.ledger()).length, pick = (k, i) => a.tap(`main .fx [data-a=party][data-v^="${k}|"]`, i);
  await pick('a', 0); await pick('b', 0); await a.put('n', 12); await a.put('pr', 3000); await a.page.waitForTimeout(470); await a.tap('[data-a=save][data-v=g]');
  assert.equal(await a.val('n'), ''); assert.equal(await a.f.locator('main .fx [data-a=party][data-v^="a|"].on').count() + await a.f.locator('main .fx .cg').count() > 0, true);
  await pick('b', 1); await a.put('n', 8); await a.put('pr', 1500); await a.save();
  const L = (await a.ledger()).slice(n).filter(r => r.type === 'sale'); assert.equal(L.length, 2); assert.equal(L[0].farmId, L[1].farmId); assert.notEqual(L[0].merchantId, L[1].merchantId);
  await a.f.evaluate(id => APP.open('edit', id, ''), L[1].id); await a.tap('.ov [data-a=dlq]'); assert.equal(await a.f.locator('.askw').count(), 1);
  await a.page.goBack(); await a.page.waitForTimeout(300); assert.equal(await a.f.locator('.askw').count(), 0); assert.equal(await a.f.locator('.ov').count(), 1); assert.equal((await a.ledger()).length, n + 2);
  assert.deepEqual(a.errors, []); await c.close();
});
test('خانة اختيارية اتفضّت في التعديل بتتشال من الدفتر: خصم العلف، وتكلفة شراء البكش، ومزرعة المشوار', { timeout: 90000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  const live = t => a.page.evaluate(t => HOST.book.state.live.findLast(r => r.type === t), t), cl = async k => { const x = a.f.locator(`.ov [data-n="${k}"]`); await x.click(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.press('Backspace'); await a.quiet(); };
  const edit = async t => { const r = await live(t); await a.f.evaluate(id => APP.open('edit', id, ''), r.id); await a.f.locator('.ov [data-n]').first().waitFor(); return r; };
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=fish]'); await a.tap('.opc [data-v=settle]'); await a.f.locator('main .fx').getByRole('button', { name: /زهران/ }).click(); await a.quiet();
  const farm = () => a.page.evaluate(() => { const st = HOST.book.state, id = st.live.findLast(r => r.type === 'settlement').farmId; return [st.cash.get(id) || 0, JSON.stringify(HOST.engine.feedClient(st, st.idx.entities.get(id).clientId)?.closing ?? null)]; });
  await a.save(); const b0 = await farm();
  await edit('settlement'); await a.put('fe', 4000); await a.save(); assert.equal((await live('feed_deduct')).amount, 400000); const b1 = await farm(); assert.notDeepEqual(b1, b0);
  await edit('settlement'); await cl('fe'); await a.save(); assert.equal(await live('feed_deduct'), undefined, 'خصم العلف اتفضّى'); assert.deepEqual(await farm(), b0);
  await edit('settlement'); await a.put('fe', 4000); await a.save(); await edit('settlement'); await a.put('fe', 0); await a.save(); assert.equal(await live('feed_deduct'), undefined, 'خصم العلف صفر'); assert.deepEqual(await farm(), b0);
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=bk]'); await a.tap('.opc [data-v=in]'); await a.tap('[data-a=kd][data-v=buy]'); await a.put('n', 30); await a.put('cost', 900); await a.save();
  assert.equal((await live('box')).cost, 90000); await edit('box'); await cl('cost'); await a.save(); assert.equal((await live('box')).cost, undefined, 'التكلفة اتفضّت');
  // مشوار متسجّل على مزرعة، وبعدها اتشال منها
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=drv]'); await a.tap('.opc [data-v=trip]'); await a.tap('main .fx [data-a=party]'); await a.tap('main .fx [data-a=rt]'); await a.tap('main .fx [data-a=tf]'); await a.save();
  const t0 = await live('trip'); assert.ok(t0.farmId); await edit('trip'); await a.tap('.ov [data-a=tf].on'); await a.save(); assert.equal((await live('trip')).farmId, undefined, 'المشوار اتشال من المزرعة');
  assert.deepEqual(a.errors, []); await c.close();
});
test('تغيير النسبة في تعديل تصفية بيتحفظ على التصفية ويفضل للتعديل اللي بعده', { timeout: 60000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  const st = () => a.page.evaluate(() => { const x = HOST.book.state.settlements.at(-1); return [x.num, x.den, x.commissionNow / 100, x.totalNow / 100]; });
  const edit = async (k, v) => { await a.f.evaluate(id => APP.open('edit', id, ''), await a.page.evaluate(() => HOST.book.state.settlements.at(-1).id)); await a.put(k, v); await a.save(); };
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=fish]'); await a.tap('.opc [data-v=settle]'); await a.f.locator('main .fx').getByRole('button', { name: /زهران/ }).click(); await a.quiet();
  // الدفتر مابيخزّنش ملاحظة على التصفية، فالزرار مايبانش
  const noNote = async box => assert.equal(await a.f.locator(`${box} [data-a=nt],${box} [data-d=note]`).count(), 0, 'ملاحظة على تصفية'); await noNote('main'); await a.save();
  const [n, d, , total] = await st(); assert.deepEqual([n, d], [4, 96]);
  await edit('pc', 5); assert.deepEqual((await st()).slice(0, 3), [5, 100, Math.round(total * 5 / 100 / 50) * 50]);
  const n1 = (await a.ledger()).length, id = await a.page.evaluate(() => HOST.book.state.settlements.at(-1).id); await a.f.evaluate(id => APP.open('edit', id, ''), id); await a.f.locator('.ov [data-n]').first().waitFor(); await noNote('.ov'); await a.save(); assert.equal((await a.ledger()).length, n1, 'تصفية من غير تغيير');
  await edit('n', 5000); assert.deepEqual((await st()).slice(0, 3), [5, 100, 5000], 'المبلغ بالإيد مايغيّرش النسبة');
  const diff = () => a.page.evaluate(() => HOST.book.state.settlements.at(-1).costDiff / 100); await edit('xs', 5000); assert.equal(await diff(), 500);
  await a.f.evaluate(id => APP.open('edit', id, ''), id); await a.f.locator('.ov [data-n=xs]').click(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.press('Backspace'); await a.save(); assert.equal(await diff(), 0, 'المصاريف اتفضّت');
  assert.deepEqual(a.errors, []); await c.close();
});
