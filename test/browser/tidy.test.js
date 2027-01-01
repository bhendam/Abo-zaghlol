// ترتيب صفحات التقارير والإعدادات: مجموعات مقفولة لحد الضغط، والمسح لوحده، وصف تقارير بيتحرك بالعرض، والمفضلة على الهاتف
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const ctx = () => b.newContext({ ...PHONE, serviceWorkers: 'block' });
const wait = a => a.page.waitForTimeout(250);

test('إعدادات السمك: مجموعات مقفولة، والمفتوحة تفضل مفتوحة بعد الرجوع، والمسح لوحده في الآخر', async () => {
  const c = await ctx(), a = await app(c, s.url);
  await a.f.locator('nav [data-v=set]').click();
  assert.deepEqual(await a.f.locator('[data-a=sg]').evaluateAll(L => L.map(e => e.dataset.v)), ['co', 'nm', 'ac', 'ls', 'shp', 'lk']);
  assert.equal(await a.f.locator('.drop').count(), 0, 'كلها مقفولة');
  assert.deepEqual(await a.f.locator('.sgh b').allInnerTexts(), ['الشركة', 'الأسماء', 'الحساب', 'القوائم الجاهزة', 'شكل التقارير', 'البرنامج', 'مسح كل البيانات']);
  // المسح آخر حاجة، برا أي مجموعة، وبيطلب التأكيد زي الأول
  assert.equal(await a.f.locator('section.dng [data-a=wipe]').count(), 1);
  assert.equal(await a.f.locator('#setr > section').last().evaluate(e => e.classList.contains('dng')), true);
  await a.f.locator('[data-a=wipe]').click(); assert.ok(await a.page.locator('#dlg').isVisible(), 'التأكيد لسه بيظهر'); await a.page.goBack(); await wait(a);
  assert.equal(await a.page.evaluate(() => HOST.store.ledger.length), 0);
  // العمولة في «الحساب»، وزر + في «القوائم الجاهزة»
  await a.act('sg', 'ac'); assert.match(await a.f.locator('.drop').innerText(), /العمولة[\s\S]*تنبيه المبيع المتأخر[\s\S]*يوم حساب السائقين[\s\S]*يوم حساب الثلج[\s\S]*بكش المخزن افتتاحي/);
  await a.act('sg', 'ls'); assert.equal(await a.f.locator('.drop').count(), 1, 'واحدة بس مفتوحة'); assert.match(await a.f.locator('.drop').innerText(), /عمليات زر \+/);
  // يفتح قايمة ويرجع: المجموعة لسه مفتوحة
  await a.act('sg', 'nm'); await a.f.locator('[data-a=list][data-v=merch]').click(); await wait(a);
  await a.page.goBack(); await wait(a);
  assert.equal(await a.f.locator('[data-a=sg][aria-expanded=true]').getAttribute('data-v'), 'nm');
  // البحث لسه بيلاقي الإعدادات اللي اتنقلت
  await a.f.locator('#sq').fill('العمولة'); await wait(a); assert.match(await a.f.locator('#setr').innerText(), /العمولة/);
  await c.close();
});

test('تقارير السمك: الصفحة بتفتح على التسليم، وصف واحد بيتحرك بالعرض، والمفضلة الأول وبتفضل بعد الفتح تاني', async () => {
  const c = await ctx(); let a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  const open = async () => { await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.t-hand').waitFor(); };
  await open(); assert.ok(await a.rep.locator('.t-hand').isVisible(), 'التسليم أول ما الصفحة تفتح');
  await a.rep.getByRole('button', { name: 'التقارير', exact: true }).first().click(); await wait(a);
  const row = () => a.rep.locator('.rpg [data-a=rk]').evaluateAll(L => L.map(e => e.dataset.v));
  assert.deepEqual(await row(), ['late', 'bal', 'bx', 'comm', 'exp', 'vol', 'drv', 'ice']);
  const box = await a.rep.locator('.rpg').boundingBox(), tops = await a.rep.locator('.rpg [data-a=rk]').evaluateAll(L => [...new Set(L.map(e => e.offsetTop))]);
  assert.equal(tops.length, 1, 'سطر واحد'); assert.ok(await a.rep.locator('.rpg').evaluate(e => e.scrollWidth > e.clientWidth), 'بيتحرك بالعرض'); assert.ok(box.height < 70);
  // آخر تقرير في الصف بيتجاب قدام العين لما يتختار
  await a.rep.locator('.rpg').evaluate(e => { e.scrollLeft = 0; }); await a.rep.locator('[data-a=rk][data-v=ice]').click(); await wait(a);
  const inView = await a.rep.locator('.rpg .on').evaluate(o => { const r = o.getBoundingClientRect(), p = o.parentElement.getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1; });
  assert.ok(inView, 'المختار باين');
  await a.rep.locator('[data-a=rfv]').click(); await wait(a);
  assert.deepEqual((await row()).slice(0, 2), ['ice', 'late']); assert.match(await a.rep.locator('.rpg [data-v=ice]').innerText(), /★/);
  assert.equal(await a.rep.locator('[data-a=rfv]').getAttribute('aria-pressed'), 'true');
  // بعد فتح البرنامج تاني: المفضلة زي ما هي، والصفحة لسه بتفتح على التسليم
  await a.page.reload(); await a.up(); await open(); assert.ok(await a.rep.locator('.t-hand').isVisible());
  await a.rep.getByRole('button', { name: 'التقارير', exact: true }).first().click(); await wait(a);
  assert.equal((await row())[0], 'ice');
  // المفضلة مش في الدفتر
  assert.equal(await a.page.evaluate(() => HOST.store.ledger.some(r => JSON.stringify(r).includes('rfav'))), false);
  await a.rep.locator('[data-a=rk][data-v=ice]').click(); await a.rep.locator('[data-a=rfv]').click(); await wait(a);
  assert.equal((await row())[0], 'late', 'إزالة النجمة بترجّعه مكانه');
  await c.close();
});

test('تقارير العلف بشكل السمك: الصف بيفتح التقرير على طول، و«التقارير» بترجع لآخر تقرير، والمفضلة', async () => {
  const c = await ctx(), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  await a.page.evaluate(() => HOST.show('feed')); await a.feed.locator('nav').waitFor();
  const F = a.feed, W = async (w, v) => { await F.locator(`[data-w="${w}"][data-v="${v}"]:visible`).first().click(); await wait(a); };
  await W('tab', 'acc'); assert.equal(await F.locator('.rsg .on').innerText(), 'الحسابات');
  await W('ks', 'reps'); assert.equal(await F.locator('main h1').innerText(), 'دفتر العلف', 'أول مرة: أول تقرير في الصف');
  assert.equal(await F.locator('[data-w=back]').count(), 0, 'مافيش رجوع: هو في صفحة التقارير نفسها');
  await W('rch', 'spb'); assert.equal(await F.locator('main h1').innerText(), 'أرصدة الموردين');
  assert.ok(await F.locator('nav [data-v=acc]').evaluate(e => e.classList.contains('on')));
  await W('rfv', 'spb'); assert.match(await F.locator('.rsc button').first().innerText(), /★\s*أرصدة الموردين/);
  await W('tab', 'home'); await W('tab', 'acc'); assert.equal(await F.locator('main h1').innerText(), 'أرصدة الموردين', 'آخر تقرير اتفتح');
  await W('ks', 'acc'); assert.ok(await F.locator('[data-w=kk][data-v=cl]').isVisible());
  await W('ks', 'reps'); assert.equal(await F.locator('main h1').innerText(), 'أرصدة الموردين');
  // من الرئيسية الدفتر بيفتح برجوع، من غير صف التقارير
  await W('tab', 'home'); await W('book', ''); assert.equal(await F.locator('.rsc').count(), 0); assert.equal(await F.locator('[data-w=back]').count(), 1);
  await c.close();
});

test('إعدادات العلف: نفس المجموعات المقفولة، والعملاء والسائقون بيفتحوا أسماء السمك', async () => {
  const c = await ctx(), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  await a.page.evaluate(() => HOST.show('feed')); await a.feed.locator('nav').waitFor();
  const F = a.feed, W = async (w, v) => { await F.locator(`[data-w="${w}"][data-v="${v}"]:visible`).first().click(); await wait(a); };
  await W('tab', 'set');
  assert.deepEqual(await F.locator('.fsh b').allInnerTexts(), ['الأسماء', 'القوائم', 'التنبيهات', 'المخزن', 'البرنامج']);
  assert.equal(await F.locator('.fdr').count(), 0);
  await W('fsg', 'ls'); await W('set', 'item'); await W('back', '');
  assert.equal(await F.locator('[data-w=fsg][aria-expanded=true]').getAttribute('data-v'), 'ls');
  await W('fsg', 'al'); const was = await F.locator('.stp b').innerText(); await W('ov1', '1'); assert.notEqual(await F.locator('.stp b').innerText(), was);
  await W('fsg', 'nm'); await W('fnm', '');
  assert.ok(await a.page.evaluate(() => document.querySelector('iframe.on').src.includes('screens')));
  assert.equal(await a.f.locator('[data-a=sg][aria-expanded=true]').getAttribute('data-v'), 'nm');
  await c.close();
});
