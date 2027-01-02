// الكشوف يوم بيوم جوه البرنامج: بتتفتح من الرئيسية، والفارغ اللي مع الفاتورة واضح عند الطرفين وعلى الورق
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const start = async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' });
  // كل نص بيترسم على ورقة المعاينة، عشان الاختبار يقرا الورقة نفسها
  await c.addInitScript(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.drawn = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...x) { window.drawn.push(t); return f.call(this, t, ...x); }; });
  const a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' }); a.c = c;
  a.R = async q => { await a.page.waitForTimeout(470); await a.rep.locator(q).first().click({ timeout: 5000 }); await a.page.waitForTimeout(80); };
  a.main = () => a.rep.locator('main').innerText();
  a.home = async id => { await a.page.evaluate(() => HOST.show('screens')); await a.f.locator('nav [data-v=home]').click(); await a.quiet();
    if (!id) return; if (!await a.f.locator(`[data-a=stb][data-v="${id}"]`).count()) await a.tap(`.sm[data-v=${id[0] === 'f' ? 'farm' : 'merch'}]`); if (!await a.f.locator(`[data-a=stb][data-v="${id}"]`).count()) await a.tap('#rows [data-a=all]'); };
  // لمسة البكش أو الاسم ثم الكشف، من الرئيسية
  a.box = async id => { await a.home(id); await a.tap(`[data-a=stb][data-v="${id}"]`); await a.rep.locator('.svw').waitFor(); };
  a.cashSt = async id => { await a.home(id); if (!await a.f.locator(`[data-a=st][data-v="${id}"]`).count()) await a.tap(`button[data-a=row][data-v="${id}"]`); await a.tap(`[data-a=st][data-v="${id}"]`); await a.rep.locator('.svw').waitFor(); };
  a.paper = async () => { await a.rep.evaluate(() => { drawn.length = 0; }); await a.rep.getByRole('button', { name: 'PDF' }).first().click(); await a.rep.locator('.pv canvas,#pvs canvas').first().waitFor(); await a.page.waitForTimeout(300); const t = (await a.rep.evaluate(() => drawn.join(' '))).replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' '); await a.page.goBack(); await a.rep.locator('#fres').waitFor(); return t; };
  return a;
};
const pick = (a, q) => a.page.evaluate(q => { const L = HOST.book.state.live, r = L.filter(r => r.type === 'sale').at(-1); return { farmId: r.farmId, merchantId: r.merchantId }; }, q);

test('عربية 80 (78 فاتورة و2 فارغ): الرقمين على ورق المزرعة والمبيع وتسليم اليوم، والرصيد بـ80 مرة واحدة', { timeout: 120000 }, async () => {
  const a = await start(), k = await pick(a), was = [await a.boxes(k.farmId), await a.boxes(k.merchantId)];
  const [{ id: sale }] = await a.run('sale', { ...k, boxes: 78, empties: 2, amount: 7000000 }); await a.page.waitForTimeout(300);
  assert.deepEqual([await a.boxes(k.farmId) - was[0], await a.boxes(k.merchantId) - was[1]], [-80, 80]);
  for (const id of [k.farmId, k.merchantId]) {
    await a.box(id); await a.R('[data-a=sp][data-v=a]');
    const row = a.rep.locator(`.dyg[data-v="${sale}"]`); assert.equal(await row.count(), 1, 'سطر واحد');
    assert.deepEqual((await row.innerText()).split(/\s+/).filter(x => x === '78' || x === '2').sort(), ['2', '78']);
    assert.equal(Math.abs(+(await a.rep.locator('.hvt .hv b').first().innerText()).replace(/[^\d]/g, '')), Math.abs(await a.boxes(id)));
    assert.match(await a.paper(), /78/);
    await a.R('[data-a=sv][data-v=inv]'); assert.match(await a.main(), /ومعها 2 فارغ/); assert.match(await a.paper(), /ومعها 2 فارغ/);
    await a.cashSt(id); await a.R('[data-a=sp][data-v=a]'); assert.match((await a.main()).replace(/\s+/g, ' '), /78 فاتورة و2 فارغ/); assert.match(await a.paper(), /78 فاتورة و2 فارغ/);
  }
  await a.rep.locator('body').evaluate(() => {}); await a.home(); await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.t-hand').waitFor();
  assert.match((await a.main()).replace(/\s+/g, ' '), /ومعها 2 فارغ/);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('الكشف بيتفتح من الرئيسية كامل بالرصيد السابق، والتنبيه على الشاشة والورق لما يتخفى بس', { timeout: 120000 }, async () => {
  const a = await start(), { farmId, merchantId } = await pick(a), W = /ولا تمثل الرصيد الفعلي/;
  for (const id of [farmId, merchantId]) for (const open of [a.box, a.cashSt]) {
    await open(id); await a.R('[data-a=sp][data-v=a]'); assert.doesNotMatch(await a.main(), W); assert.doesNotMatch(await a.paper(), W);
    await a.R('[data-a=stg][data-v=nb]'); assert.match(await a.main(), W); assert.match(await a.paper(), W);
    await open(id); assert.doesNotMatch(await a.main(), W, 'الفتح من جديد بيرجّع الكشف كامل');
  }
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('كشف العميل: المصاريف إجمالي واحد بعد الفواتير وبيتخصم، وتتخفى، أو سطر كل يوم من غير خصم مرتين', { timeout: 120000 }, async () => {
  const a = await start(), { farmId } = await pick(a), N = s => +s.replace(/[^\d]/g, '') || 0;
  const real = async () => N(await a.rep.locator('.exT .n').innerText()), last = async () => N((await a.rep.locator('.exr .n').nth(1).innerText()));
  await a.cashSt(farmId); await a.R('[data-a=sp][data-v=a]');
  const all = await real(), cost = await last(); assert.ok(cost > 0);
  let m = await a.main(); assert.ok(m.lastIndexOf('إجمالي المصاريف') > m.indexOf('الأحدث الأول')); assert.doesNotMatch(m, /مصاريف اليوم/);
  let p = await a.paper(); assert.match(p, /إجمالي المصاريف/); assert.ok(p.includes(all.toLocaleString('en-US'))); assert.doesNotMatch(p, /غير مخصومة/);
  await a.R('[data-a=stg][data-v=xdy]'); assert.equal(await a.rep.locator('.exh').count(), 0); assert.match(await a.main(), /مصاريف اليوم/);
  p = await a.paper(); assert.match(p, /مصاريف اليوم/); assert.ok(p.includes(all.toLocaleString('en-US')));
  await a.R('[data-a=stg][data-v=xh]'); assert.equal(await a.rep.locator('.exh').count(), 0); m = await a.main(); assert.match(m, /قبل المصاريف/); assert.doesNotMatch(m, /مصاريف اليوم/);
  assert.match(await a.paper(), /غير مخصومة في هذا الكشف/);
  await a.cashSt(farmId); await a.R('[data-a=sp][data-v=a]'); assert.equal(await real(), all, 'الفتح من جديد بيرجّع بند المصاريف');
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('المبيع: كشف الفواتير والتحصيل مع بعض من غير بكش، ورصيده هو رصيد الكشف الكامل', { timeout: 120000 }, async () => {
  const a = await start(), { merchantId } = await pick(a), N = s => +s.replace(/[^\d]/g, '') || 0;
  await a.cashSt(merchantId); await a.R('[data-a=sp][data-v=a]');
  const full = N((await a.rep.locator('.hsm b').allInnerTexts()).at(-1));
  await a.R('[data-a=sv][data-v=mon]'); assert.equal(N(await a.rep.locator('.hvt .hv b').innerText()), full);
  assert.doesNotMatch(await a.rep.locator('#fres').innerText(), /بكش/);
  const p = await a.paper(); assert.match(p, /كشف الفواتير والتحصيل/); assert.doesNotMatch(p, /بكش/); assert.ok(p.includes(full.toLocaleString('en-US'))); assert.doesNotMatch(p, /ولا تمثل الرصيد الفعلي/);
  await a.R('[data-a=stg][data-v=nb]'); assert.match(await a.paper(), /ولا تمثل الرصيد الفعلي/);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('نقل مكونات التشغيلة: باسمه في كشف السائق على الشاشة والورق، والرصيد زاد بيه مرة واحدة', { timeout: 120000 }, async () => {
  const a = await start();
  const k = await a.page.evaluate(() => { const st = HOST.book.state; return { b: st.live.filter(r => r.type === 'feed_batch').at(-1)?.id, d: st.live.filter(r => r.type === 'trip').at(-1)?.driverId }; }); assert.ok(k.b && k.d, JSON.stringify(k));
  const cash = () => a.page.evaluate(d => HOST.book.state.cash.get(d) || 0, k.d), was = await cash();
  const [{ id }] = await a.run('feedTrip', { batchId: k.b, driverId: k.d, fare: 123000 }); assert.equal(await cash() - was, 123000); await a.page.waitForTimeout(300);
  await a.home(); await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.R('[data-a=tab][data-v=kk]'); await a.R('[data-a=kk][data-v=driver]'); await a.R(`[data-a=st][data-v="${k.d}"]`);
  await a.R('[data-a=sp][data-v=a]'); const m = await a.main(); assert.equal(m.split('نقل مكونات علف').length - 1, 1); assert.match(m, /1,230/);
  const p = await a.paper(); assert.match(p, /نقل مكونات علف/); assert.match(p, /1,230/);
  assert.deepEqual(a.errors, []); await a.c.close();
});
