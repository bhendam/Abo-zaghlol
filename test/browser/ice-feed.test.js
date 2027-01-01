// مزرعة لا تأخذ ثلج، وعلف العميل في التصفية، ودفعة اتعدّلت ومعاها فرق جديد: بالضغط على البرنامج المركّب
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
async function start(at) {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); if (at) await c.clock.install({ time: new Date(at) });
  const a = await app(c, s.url); a.c = c;
  a.day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  await a.run('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل', farmId: 'f1', farmName: 'بحري' }); await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  await a.run('setEntity', { entityId: 'i1', kind: 'factory', name: 'مصنع', price: 5000, farmPrice: 5500 });
  a.sale = async (amount = 9600000, date = a.day) => (await a.run('sale', { farmId: 'f1', merchantId: 'm1', boxes: 70, amount, date }, { openCycle: true })).find(r => r.type === 'sale').id;
  a.ni = () => a.page.evaluate(() => !!HOST.book.state.idx.entities.get('f1').noIce);
  a.st = () => a.page.evaluate(() => { const x = HOST.book.state.settlements[0]; return { id: x.id, pending: !!x.pending, confirms: x.confirms.map(c => [c.closed / 100, c.kept / 100]) }; });
  a.open = async id => { await a.f.evaluate(id => APP.open('edit', id, ''), id); await a.f.locator('.fl [data-a=save],.fl .df,.kp2').first().waitFor(); };
  a.txt = async () => (await a.f.locator('#app').innerText()).replace(/\s+/g, ' ');
  return a;
}
const end = async a => { assert.deepEqual(a.errors, []); await a.c.close(); };

test('أول ثلج لمزرعة عليها «لا تأخذ ثلج» القديمة: يتسجّل لوحده، والعلامة بتفضل، والأيام القديمة مابتطلعش في «محتاج تأكيد»', { timeout: 60000 }, async () => {
  const a = await start('2027-01-03T12:00:00'), asked = () => a.f.evaluate(() => APP.view().X.ice.map(x => x.date).sort());
  await a.run('setEntity', { entityId: 'f1', noIce: true });
  for (const d of ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']) await a.sale(9600000, d);
  assert.deepEqual(await asked(), ['2027-01-02', '2027-01-03']);
  // ثلج من عملية الثلج نفسها
  await a.f.evaluate(() => { APP.run('tab', 'ops'); });
  await a.tap('.og5 [data-v=dr]').catch(() => {}); 
  if (!await a.f.locator('.opc [data-v=ice]').count()) for (const v of await a.f.locator('.og5 [data-v]').evaluateAll(l => l.map(x => x.dataset.v))) { await a.tap(`.og5 [data-v=${v}]`); if (await a.f.locator('.opc [data-v=ice]').count()) break; }
  await a.tap('.opc [data-v=ice]'); if (await a.f.locator('[data-a=fac]').count()) await a.tap('[data-a=fac]'); await a.tap('[data-a=party][data-v$="f1"]');
  const n = (await a.ledger()).length; await a.put('n', 40); await a.save();
  const L = (await a.ledger()).slice(n); assert.equal(await a.ni(), true, 'العلامة بتفضل عشان الأيام القديمة'); assert.ok(L.some(r => r.type === 'ice') && !L.some(r => r.type === 'entity')); assert.equal(new Set(L.map(r => r.opId)).size, 1);
  assert.deepEqual(await asked(), ['2027-01-02', '2027-01-03'], 'سحبة المصنع مستنية تأكيد، والأيام القديمة ساكتة');
  await end(a);
});

test('علف العميل في التصفية: «لا يوجد»، ومعاه علف ومرتجع، والتصفية القديمة برقم وقتها', { timeout: 60000 }, async () => {
  const a = await start(); await a.sale();
  const [none] = await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: a.day }); await a.open(none.id);
  assert.match(await a.txt(), /علف العميل لا يوجد/);
  await a.run('setEntity', { entityId: 's1', kind: 'feed_supplier', name: 'مورد' }); await a.run('setEntity', { entityId: 't1', kind: 'feed_type', name: 'نوع' });
  await a.run('feedLine', { id: 'l1', supplierId: 's1', name: 'علف', kg: 3000, price: 1000000, feedTypeId: 't1', salePrice: 1200000, date: a.day });
  await a.run('feedSale', { clientId: 'c1', source: 'l1', kg: 1000, price: 1200000, date: a.day });
  await a.sale(); const [now] = await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: a.day }, { acceptPending: true });
  await a.open(now.id); const t = await a.txt(); assert.match(t, /علف العميل، للعلم/); assert.match(t, /12,000/); assert.equal(t.split('علف العميل').length, 2, 'مرة واحدة');
  await a.run('feedSale', { clientId: 'c1', source: 'l1', kg: 500, price: 1200000, date: a.day });
  await a.open(none.id); assert.match(await a.txt(), /علف العميل لا يوجد/, 'القديمة مابتتغيّرش باللي بعدها');
  await a.open(now.id); assert.doesNotMatch(await a.txt(), /18,000/);
  await end(a);
});

test('عميل بمزرعتين: التصفية فيها علف المزرعة وعلف حسابه الشخصي، وخصم من كل واحد، والتعديل كمان', { timeout: 60000 }, async () => {
  const a = await start(); await a.run('setEntity', { entityId: 'f2', kind: 'farm', clientId: 'c1', name: 'قبلي' });
  await a.run('setEntity', { entityId: 's1', kind: 'feed_supplier', name: 'مورد' }); await a.run('setEntity', { entityId: 't1', kind: 'feed_type', name: 'نوع' });
  await a.run('feedLine', { id: 'l1', supplierId: 's1', name: 'علف', kg: 9000, price: 1000000, feedTypeId: 't1', date: a.day });
  for (const [farmId, kg] of [['f1', 3000], ['f2', 2000], [undefined, 1000]]) await a.run('feedSale', { clientId: 'c1', farmId, source: 'l1', kg, price: 1000000, date: a.day });
  await a.sale(); const [st] = await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: a.day, feedDeductFarm: 500000 }, { acceptPending: true });
  await a.open(st.id); const t = await a.txt(); assert.match(t, /علف المزرعة، للعلم/); assert.match(t, /علف الحساب الشخصي، للعلم/); assert.match(t, /30,000/); assert.doesNotMatch(t, /20,000/, 'علف المزرعة التانية مش هنا');
  const cuts = () => a.page.evaluate(() => HOST.book.state.live.filter(r => r.type === 'feed_deduct').map(r => [!!r.farmAccount, r.amount / 100]).sort()), left = () => a.page.evaluate(() => Object.fromEntries(HOST.engine.feedAccounts(HOST.book.state, 'c1').map(x => [x.id, x.left / 100])));
  await a.put('fef', 7000); await a.put('fe', 2000); await a.save();
  assert.deepEqual([await cuts(), await left()], [[[false, 2000], [true, 7000]], { c1: 8000, f1: 23000, f2: 20000 }]);
  await a.open(st.id); await a.put('fef', 0); await a.save();
  assert.deepEqual(await cuts(), [[false, 2000]]);
  await end(a);
});

test('دفعة اتعدّلت بعد «اتحاسبنا» ومعاها بيعة اتعدّلت: كل سؤال بمبلغه، والرصيد المكتوب هو اللي بيحصل', { timeout: 90000 }, async () => {
  // من غير جديد مدفوع: السؤال القديم في نفس الحفظة. ومع جديد مدفوع: الجديد الأول
  for (const [paid, total, want] of [[5000000, 11000000, { s: ['3,700'], k: ['3,700'] }], [5000000, 4000000, { s: ['15,350'], k: ['15,350', '3,700'] }]]) for (const pick of ['s', 'k']) {
    const a = await start(), sale = await a.sale(); await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: a.day });
    const [pay] = await a.run('payFarm', { farmId: 'f1', amount: 9215000, date: a.day }), id = (await a.st()).id;
    const edit = (i, amount) => a.page.evaluate(([i, amount]) => { const t = HOST.book.begin().add([{ op: 'edit', input: { id: HOST.book.state.live.find(r => (r.root || r.id) === i || r.id === i).id, amount } }]); return HOST.book.commit(t, { from: 'test' }); }, [i, amount]);
    const ask = async v => {
      await a.f.locator('.kp2').waitFor(); const said = [await a.f.locator('.kpt').innerText(), await a.f.locator(`.kp2 [data-v=${v}] small`).innerText()].map(x => x.replace(/[^\d,عليهل ]/g, '').trim());
      await a.page.waitForTimeout(470); await a.f.locator(`.kp2 [data-v=${v}]`).click(); await a.quiet(); assert.equal(await a.page.locator('#dlg button').count(), 0);
      const z = await a.cash('f1'); assert.ok(said[1].includes(Math.abs(z).toLocaleString('en')) && (!z || said[1].includes(z < 0 ? 'عليه' : 'له')), said + ' / ' + z); return said[0];
    };
    await edit(sale, 10000000); await a.open(id); await ask('s'); assert.equal(await a.cash('f1'), 0);
    await edit(pay.id, paid); await edit(sale, total); const seen = [];
    while ((await a.st()).pending && seen.length < 4) { await a.open(id); seen.push(await ask(pick)); }
    // «اتحاسبنا» على الجديد بيظبط القديم معاه (الاتنين بره = اللي اندفع زيادة)، فمافيش سؤال تاني
    assert.deepEqual(seen.map(x => x.match(/[\d,]+/)[0]), want[pick], pick);
    const f = await a.page.evaluate(() => { const x = HOST.book.state.settlements[0]; return (x.net - x.confirms.reduce((t, c) => t + c.closed, 0)) / 100; }); assert.equal(await a.cash('f1'), f - paid / 100);
    await end(a);
  }
});

test('سؤال على تسوية قديمة والصافي اتغيّر: الفرق الجديد في الرصيد كله، والقديمة بتتشرح لوحدها', { timeout: 60000 }, async () => {
  // [بيعة التسوية، الدفعة بعدها، البيعة الأخيرة، كلام الجديد، كلام القديم]
  for (const [s1, paid, s2, now, old] of [[10000000, 9100000, 11000000, /الصافي كان 95,850 وبقى 105,400 9,550 أُضيف إلى رصيده المتبقي/, /بعد تسوية 3,850 له/], [9000000, 9400000, 8900000, null, null], [9000000, 8000000, 9100000, /الصافي كان 86,250 وبقى 87,200 950 أُضيف إلى رصيده المتبقي/, /بعد تسوية 5,750 عليه/]]) {
    const a = await start(), sale = await a.sale(); await a.run('settle', { farmId: 'f1', num: 4, den: 96, commission: 400000, date: a.day });
    const [pay] = await a.run('payFarm', { farmId: 'f1', amount: 9200000, date: a.day }), id = (await a.st()).id;
    const edit = (i, amount) => a.page.evaluate(([i, amount]) => { const t = HOST.book.begin().add([{ op: 'edit', input: { id: HOST.book.state.live.find(r => (r.root || r.id) === i || r.id === i).id, amount } }]); return HOST.book.commit(t, { from: 'test' }); }, [i, amount]);
    const press = async v => { await a.page.waitForTimeout(470); await a.f.locator(`.kp2 [data-v=${v}]`).click(); await a.quiet(); };
    await edit(sale, s1); await a.open(id); await press('s'); await edit(pay.id, paid); await edit(sale, s2); await a.open(id); await a.page.waitForTimeout(300);
    const t = await a.txt(), q = await a.f.locator('.kpt').count() ? await a.f.locator('.kpt').innerText() : ''; if (process.env.SHOW) { console.log(s1, paid, s2, '|', t.slice(t.indexOf('الصافي كان'), t.indexOf('الصافي كان') + 230), '|', q); await a.page.screenshot({ path: `/tmp/old-${s2}.png` }); }
    if (now) { assert.match(t, now); assert.match(t, old); assert.doesNotMatch(t, /منه/); }
    await end(a);
  }
});
