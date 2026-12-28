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
test('الحركة المحفوظة مقفولة: بتفتح للقراءة من كل مكان، و«تعديل» بيفتح الفورم، ومن التقارير بيرجع للتقارير', { timeout: 120000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  const dr = await a.page.evaluate(() => [...HOST.book.state.idx.entities].find(([, e]) => e.kind === 'driver')[0]);
  await a.run('advance', { driverId: dr, amount: 33300, date: '2026-12-20' });
  const n = (await a.ledger()).length, ids = await a.page.evaluate(() => { const o = {}, st = HOST.book.state; for (const r of st.live) { const t = r.type === 'box' ? `box ${r.from?.kind || r.from}>${r.to?.kind || r.to}` : r.type; if (/^(entity|settings|feed_(?!trip)|cycle|route|commission|cost|settlement_|alert)/.test(r.type) || r.type === 'sale' && !r.amount || r.unsorted) continue; o[t] = r.id; } return o; });
  assert.ok(ids.driver_advance && ids.settlement && ids.feed_trip, Object.keys(ids).join());
  for (const [t, id] of Object.entries(ids)) {
    await a.f.evaluate(id => APP.open('vw', id, ''), id); await a.quiet(); if (t !== 'settlement' && !await a.f.locator('.ovw').count()) { assert.equal(t, 'opening_feed', 'مابيفتحش'); continue; }
    if (t === 'settlement') { assert.match(await a.f.locator('main').innerText(), /العمولة/); continue; }
    const x = await a.f.locator('.ovw').innerText(); assert.ok(!/undefined|NaN|null|\bcl?\d+\b/.test(x), t + ': ' + x); assert.equal(await a.f.locator('.ovw input').count(), 0);
    await a.tap('.ovw [data-a=vwx]'); assert.equal(await a.f.locator('.ovw').count(), 0, t);
  }
  assert.equal((await a.ledger()).length, n);
  // من كشف التقارير: قراية ورجوع، وبعدها تعديل وحفظ، والاتنين بيرجعوا لنفس الكشف
  const on = p => a.page.waitForFunction(p => document.querySelector('iframe.on').src.includes(p), p, { timeout: 4000 });
  const col = await a.page.evaluate(() => HOST.book.state.live.findLast(r => r.type === 'collection'));
  await a.page.evaluate(id => HOST.show('reports', r => r.open('st', id, 'screens')), col.merchantId); await on('reports');
  const row = () => a.rep.locator(`[data-a=edit][data-v="${col.id}"]`).first(); await row().click(); await on('screens'); await a.f.locator('.ovw').waitFor();
  await a.page.goBack(); await on('reports'); await row().click(); await on('screens'); await a.tap('.ovw [data-a=edit]'); await a.put('n', 777); await a.save(); await on('reports');
  assert.equal((await a.ledger()).length, n + 1);
  // حذف من ورقة القراءة: يرجع لنفس الكشف والحركة مش فيه
  const last = await a.page.evaluate(m => HOST.book.state.live.findLast(r => r.type === 'collection' && r.merchantId === m).id, col.merchantId), at = a.rep.locator(`[data-a=edit][data-v="${last}"]`);
  await at.first().click(); await on('screens'); await a.tap('.ovw [data-a=dlq]'); await a.tap('.askw [data-a=void]'); await on('reports'); assert.equal(await a.rep.evaluate(() => !!document.querySelector('main')), true); assert.equal(await at.count(), 0); assert.ok(!await a.page.evaluate(id => HOST.book.state.live.some(r => r.id === id), last));
  // ورقة تصفية من التقارير، ورجوعها
  await a.page.evaluate(id => HOST.api('screens').open('vw', id, 'reports'), ids.settlement); await a.page.evaluate(() => HOST.show('screens')); assert.match(await a.f.locator('main').innerText(), /العمولة/); await a.tap('main [data-a=back]'); await on('reports');
  assert.deepEqual(a.errors, []); await c.close();
});

test('تصفية اتلغت فاتورتها الوحيدة: التأكيد من جديد بيتحفظ بمصاريفها بس، ومابتفضلش في «محتاج تأكيد»', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url), T = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع ألف' }); await a.run('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل ألف', farmId: 'f1' });
  const sale = (await a.run('sale', { farmId: 'f1', merchantId: 'm1', amount: 1000000, date: T }, { openCycle: true })).find(r => r.type === 'sale').id;
  await a.run('expense', { farmId: 'f1', category: 'عمال', amount: 20000, date: T }); await a.run('settle', { farmId: 'f1', date: T }); await a.run('cancel', { id: sale });
  const st = () => a.page.evaluate(() => HOST.book.state.settlements.map(x => [x.net, !!x.pending]));
  assert.deepEqual((await st())[0][1], true);
  await a.f.locator('nav [data-v=home]').click(); await a.act('sec', 'cf'); await a.f.locator('main [data-a=edit]', { hasText: 'مراجعة وتأكيد' }).click(); await a.quiet();
  assert.match(await a.f.locator('.ov').innerText(), /أُلغيت كل فواتير هذه التصفية/); await a.page.waitForTimeout(470); await a.act('save', 'k'); // الفرق 200 عليه: «لسه في حسابه»
  assert.deepEqual(await st(), [[-20000, false]]); assert.equal(await a.cash('f1'), -200);
  assert.deepEqual(a.errors, []); await c.close();
});

test('اختيار الجهة بالبحث في كل عملية: النتايج بتقفل بعد الاختيار، والاسم بيتكتب، و× يفضّي، والرجوع والمسودة سليمين', { timeout: 180000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' }), bad = []; let tried = 0;
  const q = i => a.f.locator('main .fx [data-q]').nth(i), dd = () => a.f.locator('main .dd').count();
  for (const [g, o, kd] of OPS) {
    const name = [g, o, kd].join('/');
    try {
      await a.f.locator('nav [data-v=ops]').click(); await a.tap(`.og5 [data-v=${g}]`); await a.page.waitForTimeout(460); await a.tap(`.opc [data-v="${o}"]`); await a.page.waitForTimeout(460); if (kd) { await a.tap(`[data-a=kd][data-v="${kd}"]`); await a.page.waitForTimeout(460); }
      for (let i = 0; i < await a.f.locator('main .fx [data-q]').count(); i++) {
        if (await q(i).inputValue()) { await a.f.locator('main .fx .bsb').nth(i).locator('.qx').click(); await a.quiet(); assert.equal(await q(i).inputValue(), '', '× مافضّاش'); }
        await q(i).click(); await a.f.locator('main .dd .cp:not(.ad1)').first().waitFor({ timeout: 3000 });
        const opts = a.f.locator('main .dd .cp:not(.ad1)'), pick = opts.nth(Math.min(i + 1, await opts.count() - 1)), want = (await pick.locator('span').first().innerText()).trim();
        await a.page.keyboard.type(want); await a.page.waitForTimeout(60); assert.ok(await opts.count(), 'مالقاش ' + want);
        await a.f.locator('main .dd .cp:not(.ad1)', { hasText: want }).first().click(); await a.page.waitForTimeout(250); await a.quiet();
        assert.equal(await dd(), 0, 'النتايج لسه مفتوحة'); assert.ok((await q(i).inputValue()).includes(want), `${want} ← ${await q(i).inputValue()}`); tried++;
      }
    } catch (e) { bad.push(name + ': ' + e.message.slice(0, 300)); await a.page.reload(); await a.up(); }
  }
  assert.deepEqual(bad, []); assert.ok(tried >= 17, String(tried));
  // فاتورة من البحث لحد الحفظ، واسم مش موجود، والخروج من غير اختيار
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=fish]'); await a.page.waitForTimeout(460); await a.tap('.opc [data-v=sale]'); await a.page.waitForTimeout(460);
  for (const i of [0, 1]) { if (await q(i).inputValue()) await a.f.locator('main .fx .bsb').nth(i).locator('.qx').click(); await q(i).click(); await a.page.keyboard.type('ققققق'); await a.f.locator('main .dd', { hasText: 'لا توجد نتائج' }).waitFor(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.press('Backspace'); await a.f.locator('main .dd .cp:not(.ad1)').nth(1).click(); await a.quiet(); }
  await a.put('n', 11); await a.put('pr', 7000); const n = (await a.ledger()).length; await a.save(); const r = (await a.ledger()).slice(n).find(x => x.type === 'sale');
  assert.ok(r?.farmId && r.merchantId && r.boxes === 11, JSON.stringify(r));
  await q(0).click(); await a.f.locator('main .dd').waitFor(); await a.f.locator('main .fxt, main .fxh').first().click(); await a.page.waitForTimeout(300); assert.equal(await dd(), 0, 'ضغطة بره');
  assert.deepEqual(a.errors, []); await c.close();
});

test('مصاريف التطليع: المزارع بإجماليها، والأيام بالبنود، والمكتوب بيتركن مع التنقل والقفل، والحفظ والحذف بيغيّروا الإجمالي والرصيد', { timeout: 90000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url), day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  for (const [i, n] of [[1, 'بحري'], [2, 'قبلي']]) { await a.run('setEntity', { entityId: 'c' + i, kind: 'client', name: n, farmId: 'f' + i, farmName: n }); await a.run('sale', { farmId: 'f' + i, merchantId: 'm1', boxes: 70, amount: 9600000, date: day }, { openCycle: true }); }
  const open = async () => { await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=cash]'); await a.page.waitForTimeout(460); await a.tap('.opc [data-v=exp]'); await a.page.waitForTimeout(460); };
  const farm = async f => { await a.tap(`main [data-a=xfm][data-v=${f}]`); await a.page.waitForTimeout(460); }, card = f => a.f.locator(`[data-k="xf-${f}"] .xfb`).innerText(), tot = async f => +(await a.f.locator(`[data-k="xf-${f}"] .xt0 b`).innerText()).replace(/[^\d]/g, '');
  // اليوم كارت مقفول بإجماليه. اليوم الجديد بيفتح جاهز للكتابة، والقديم للقراءة لحد «تعديل»
  const dayOn = async () => { if (!await a.f.locator('.xd1.op').count()) { await a.tap(`main [data-a=xdd][data-v="${day}"]`); await a.page.waitForTimeout(460); } };
  const cash0 = [await a.cash('f1'), await a.cash('f2')], n = (await a.ledger()).length;
  await open(); assert.deepEqual([await tot('f1'), await tot('f2')], [0, 0]);
  await farm('f1'); assert.equal(await a.f.locator('.xd1.op').count(), 0, 'الأيام مقفولة'); await dayOn(); assert.equal(await a.f.locator('main .xde').count(), 0); await a.put('c:0', 250); await farm('f2'); assert.match(await card('f1'), /غير محفوظ/); await dayOn(); assert.equal(await a.val('c:0'), '');
  await a.put('c:0', 90); await a.page.waitForTimeout(300); await a.page.reload(); await a.up(); await open();
  assert.equal((await a.ledger()).length, n, 'اتسجّل من غير حفظ');
  if (await a.f.locator('[data-k="xf-f1"].op').count() === 0) await farm('f1'); await dayOn(); assert.equal(await a.val('c:0'), '250'); assert.match(await card('f2'), /غير محفوظ/);
  await a.save(); await a.page.waitForTimeout(300); const L = (await a.ledger()).slice(n).filter(r => r.amount === 25000); assert.equal(L.length, 1); assert.equal(L[0].farmId, 'f1');
  assert.equal(await tot('f1'), 250); assert.equal(await a.cash('f1'), cash0[0] - 250); assert.equal(await a.cash('f2'), cash0[1]); assert.match(await card('f2'), /غير محفوظ/);
  // حذف من جوه اليوم: الصفحة ماتفضاش
  if (await a.f.locator('[data-k="xf-f1"].op').count() === 0) await farm('f1'); await dayOn(); assert.equal(await a.f.locator('main [data-n="c:0"]').count(), 0, 'القديم مقفول'); await a.tap('main .xde'); await a.f.locator(`.xd1.op .xed[data-v="${L[0].id}"]`).click(); await a.f.locator('.ov [data-a=dlq]').click(); await a.page.waitForTimeout(460); await a.f.locator('.askw [data-a=void]').click(); await a.page.waitForTimeout(460);
  assert.equal(await tot('f1'), 0); assert.equal(await a.cash('f1'), cash0[0]); assert.ok(await a.f.locator('main .xf').count() === 2);
  // مزرعة اتصفّت ومالهاش دورة مفتوحة: مش في القايمة، ومصروفها المنسي بيدخل من سطر تحتها ويصحّح تصفيتها
  if (await a.f.locator('[data-k="xf-f1"].op').count()) await farm('f1'); await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: day }); await a.page.reload(); await a.up(); await open(); assert.equal(await a.f.locator('[data-k="xf-f1"]').count(), 0);
  await a.tap('main [data-a=xfo]'); await a.page.waitForTimeout(460); if (!await a.f.locator('main .dd').count()) await a.f.locator('main .fx [data-q]').first().click(); await a.page.keyboard.type('بحري'); await a.page.waitForTimeout(100); await a.f.locator('main .dd .cp').first().click(); await a.page.waitForTimeout(460); await dayOn(); if (await a.f.locator('main .xde').count()) await a.tap('main .xde');
  const net = () => a.page.evaluate(() => HOST.book.state.settlements.find(x => x.farmId === 'f1').costNow ?? HOST.book.state.settlements.find(x => x.farmId === 'f1').pending), k = (await a.ledger()).length, n0 = await net();
  await a.put('c:0', 120); await a.save(); await a.page.waitForTimeout(300); const R = (await a.ledger()).slice(k); assert.ok(R.some(r => r.farmId === 'f1' && r.amount === 12000), JSON.stringify(R) + await a.toast()); assert.notDeepEqual(await net(), n0);
  assert.deepEqual(a.errors, []); await c.close();
});

test('تعديل بنود يوم مصاريف كلها في حفظة واحدة: تصحيحات مش حركات جديدة، وتراجع واحد بيرجّعهم كلهم، وبند التصفية بيتعدّل لوحده', { timeout: 90000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url), day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' }); await a.run('setEntity', { entityId: 'd1', kind: 'driver', name: 'سائق' }); await a.run('setEntity', { entityId: 'i1', kind: 'factory', name: 'مصنع', price: 5000, farmPrice: 5500 });
  await a.run('setEntity', { entityId: 'c1', kind: 'client', name: 'بحري', farmId: 'f1', farmName: 'بحري' }); await a.run('sale', { farmId: 'f1', merchantId: 'm1', boxes: 70, amount: 9600000, date: day }, { openCycle: true });
  await a.run('setSettings', { farmItems: ['عمال', 'نثريات', 'أكياس'] });
  const one = async (op, x) => (await a.run(op, { farmId: 'f1', date: day, ...x }))[0].id;
  const e1 = await one('expense', { category: 'عمال', amount: 25000 }), e2 = await one('expense', { category: 'نثريات', amount: 9000, note: 'ملاحظة' }), t1 = await one('trip', { driverId: 'd1', supplierFare: 60000, farmFare: 80000 }), i1 = await one('ice', { factoryId: 'i1', qty: 40, supplierPrice: 5000, farmPrice: 5500 }); await a.run('confirmIce', { id: i1, farmPrice: 5500 }); await a.run('confirmDay', { farmId: 'f1', date: day });
  const live = () => a.page.evaluate(() => HOST.book.state.live.filter(r => ['expense', 'trip', 'ice'].includes(r.type)).map(r => [r.type, r.root || r.id, r.amount ?? r.farmFare ?? r.qty, r.note || '', r.driverId || r.factoryId || ''])), sum = async () => JSON.stringify([await a.cash('f1'), await a.cash('d1'), await a.cash('i1'), await live()]);
  const open = async () => { await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=cash]'); await a.page.waitForTimeout(460); await a.tap('.opc [data-v=exp]'); await a.page.waitForTimeout(460); if (!await a.f.locator('.xf.op').count()) { await a.tap('main [data-a=xfm][data-v=f1]'); await a.page.waitForTimeout(460); } if (!await a.f.locator('.xd1.op').count()) { await a.tap(`main [data-a=xdd][data-v="${day}"]`); await a.page.waitForTimeout(460); } if (await a.f.locator('main .xde').count()) await a.tap('main .xde'); };
  await open(); const was = await sum(), n = (await a.ledger()).length;
  // فتح وحفظ من غير تغيير مايسجّلش حاجة
  assert.equal(await a.f.locator('#body > .ft [data-a=save]:not([disabled])').count(), 0);
  await a.put('r:' + e1, 300); await a.put('r:' + e2, 95); await a.put('r:' + t1, 850); const i2 = await a.page.evaluate(() => HOST.book.state.live.find(r => r.type === 'ice').id); await a.put('w:' + i2, 50); await a.put('c:2', 40);
  await a.page.waitForTimeout(300); await a.page.reload(); await a.up(); await open(); assert.equal(await a.val('r:' + e1), '300', 'المكتوب بعد القفل'); assert.equal((await a.ledger()).length, n);
  await a.save(); await a.page.waitForTimeout(300); const L = (await a.ledger()).slice(n), ed = L.filter(r => r.replaces);
  assert.equal(new Set(L.map(r => r.opId)).size, 1, 'عملية واحدة'); assert.deepEqual(ed.map(r => r.root).sort(), [e1, e2, t1, i1].sort(), JSON.stringify(L));
  assert.deepEqual((await live()).map(r => r.slice(0, 4)).sort(), [['expense', e1, 30000, ''], ['expense', e2, 9500, 'ملاحظة'], ['expense', L.find(r => r.type === 'expense' && !r.replaces).id, 4000, ''], ['ice', i1, 50, ''], ['trip', t1, 85000, '']].sort());
  assert.equal(await a.cash('d1'), 600, 'أجرة السائق ثابتة');
  await a.tap('.tin [data-a=undo]'); await a.page.waitForTimeout(200); assert.equal(await sum(), was, 'تراجع واحد');
  // خانة فاضية مش حذف، والحذف بسؤاله
  await open(); await a.put('r:' + e1, ''); assert.equal(await a.f.locator('#body > .ft [data-a=save]:not([disabled])').count(), 0, 'الفاضي مايتحفظش'); await a.put('r:' + e1, 250);
  await a.f.locator(`.xd1.op .xdl[data-v="${e2}"]`).click(); await a.page.waitForTimeout(460); await a.f.locator('.askw [data-a=void]').click(); await a.page.waitForTimeout(460); assert.ok(!(await live()).some(r => r[1] === e2)); assert.equal((await live()).length, 3);
  // بند جوه تصفية: مالوش خانة في اليوم
  await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: day }); await a.page.reload(); await a.up(); assert.equal(await a.f.locator('[data-n^="r:"]').count(), 0);
  assert.deepEqual(a.errors, []); await c.close();
});

test('مصروف ليوم قديم من أول ضغطة: التاريخ المضغوط هو اللي بيتسجّل، من غير كتابة قبلها وبعد القفل وبعد مزرعة تانية', { timeout: 90000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url), D = await a.page.evaluate(() => [0, 1, 2, 5].map(n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); }));
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  for (const [i, days] of [[1, [2, 0]], [2, [3, 2]]]) { await a.run('setEntity', { entityId: 'c' + i, kind: 'client', name: 'مزرعة ' + i, farmId: 'f' + i, farmName: 'مزرعة ' + i }); for (const k of days) await a.run('sale', { farmId: 'f' + i, merchantId: 'm1', boxes: 70, amount: 9600000, date: D[k] }, { openCycle: true }); }
  const go = async () => { await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=cash]'); await a.page.waitForTimeout(460); await a.tap('.opc [data-v=exp]'); await a.page.waitForTimeout(460); };
  const farm = async f => { if (!await a.f.locator(`[data-k="xf-${f}"].op`).count()) { await a.tap(`main [data-a=xfm][data-v=${f}]`); await a.page.waitForTimeout(460); } }, pick = async d => { await a.tap(`main [data-a=xdd][data-v="${d}"]`); await a.page.waitForTimeout(460); assert.equal(await a.f.locator('.xd1.op').getAttribute('data-k'), 'xd-' + d, 'الكارت المفتوح'); };
  const save = async (f, d, v) => { const n = (await a.ledger()).length; await a.put('c:0', v); await a.save(); await a.page.waitForTimeout(300); const r = (await a.ledger()).slice(n).find(r => r.type === 'expense'); assert.deepEqual([r?.farmId, r?.date, r?.amount], [f, d, v * 100]); };
  await go(); await farm('f1'); await pick(D[2]); await save('f1', D[2], 777);
  await farm('f2'); await pick(D[3]); await a.page.reload(); await a.up(); await go(); await farm('f2'); if (!await a.f.locator('.xd1.op').count()) await pick(D[3]); await save('f2', D[3], 555);
  await farm('f1'); await pick(D[0]); await save('f1', D[0], 333);
  assert.deepEqual(a.errors, []); await c.close();
});

test('رقم مكتوب ومش محفوظ في يوم متسجّل: بعد مزرعة تانية ورجوع، مسحه مابيقفلش اليوم والرقم الجديد بيتسجّل', { timeout: 90000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url), w = () => a.page.waitForTimeout(460);
  await a.run('setSettings', { farmItems: ['عمال', 'نثريات', 'أكياس'] });
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  for (const i of [1, 2]) { await a.run('setEntity', { entityId: 'c' + i, kind: 'client', name: 'مزرعة ' + i, farmId: 'f' + i, farmName: 'مزرعة ' + i }); await a.run('sale', { farmId: 'f' + i, merchantId: 'm1', boxes: 70, amount: 9600000 }, { openCycle: true }); }
  const today = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  const farm = async f => { if (!await a.f.locator(`[data-k="xf-${f}"].op`).count()) { await a.tap(`main [data-a=xfm][data-v=${f}]`); await w(); } if (!await a.f.locator('.xd1.op').count()) { await a.tap(`main [data-a=xdd][data-v="${today}"]`); await w(); } };
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=cash]'); await w(); await a.tap('.opc [data-v=exp]'); await w();
  await farm('f1'); await a.put('c:0', 100); await a.save(); await w();
  await farm('f1'); assert.equal(await a.f.locator('main [data-n="c:0"]').count(), 0, 'اليوم المتسجّل مقفول بعد الحفظ');
  await a.tap('main [data-a=xde]'); await w(); const id = await a.page.evaluate(() => HOST.book.state.live.find(r => r.type === 'expense').id), n = (await a.ledger()).length;
  await a.put('r:' + id, 250); await farm('f2'); await farm('f1');
  await a.put('r:' + id, 370); await a.save(); await w();
  await farm('f1'); await a.tap('main [data-a=xde]'); await w(); await a.put('c:2', 250); await farm('f2'); await farm('f1');
  await a.put('c:2', 480); await a.save(); await w();
  const r = (await a.ledger()).slice(n).filter(r => r.type === 'expense'); assert.deepEqual(r.map(r => [r.farmId, r.amount, !!r.replaces]), [['f1', 37000, true], ['f1', 48000, false]]);
  assert.deepEqual(a.errors, []); await c.close();
});
