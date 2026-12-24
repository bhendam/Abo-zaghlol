// العلف جوه البرنامج: يتسجّل على نفس الدفتر، ويبان في السمك مكان ما المفروض بس
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true }); });
const open = async p => { const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); const a = await app(c, s.url, { path: p }); a.c = c; a.F = (sel, n = 0) => a.feed.locator(sel).nth(n).click({ timeout: 5000 }); a.T = (t, n = 0) => a.feed.locator('[data-w]:visible', { hasText: t }).nth(n).click({ timeout: 5000 }); a.type = async v => { for (const k of String(v)) await a.F(`[data-w=key][data-v="${k}"]`); }; return a; };

test('دفعة لمورد من شاشة العلف: تتسجّل وتتلغي بالتراجع، والرجوع للسمك', async () => {
  const a = await open('/Abo-zaghlol/?sample');
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor();
  const n = (await a.ledger()).length, left = await a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds2').closing);
  assert.ok(left > 0);
  const bal = () => a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds2').closing);
  await a.F('nav button', 1); await a.T('الحسابات'); await a.T(/دفع لمورد|دفعة لمورد|دفع مورد/); await a.T(/السنبلة/); await a.type('100'); await a.F('[data-w=save]'); await a.quiet();
  assert.equal(await bal(), left - 10000); assert.equal((await a.ledger()).length, n + 1);
  await a.T('تراجع'); await a.quiet(); assert.equal(await bal(), left);
  await a.F('nav button', 1); assert.equal(await a.feed.evaluate(() => document.querySelector('nav .on')?.innerText), 'العمليات');
  await a.page.goBack(); await a.page.waitForTimeout(200); await a.page.goBack(); await a.page.waitForTimeout(200);
  assert.ok(await a.page.evaluate(() => document.querySelector('iframe.on').src.includes('screens')), 'الرجوع من رئيسية العلف للسمك');
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('خصم علف في تصفية السمك من الشاشة، وتعديل خصمه', async () => {
  const a = await open('/Abo-zaghlol/?sample'), f = () => a.page.evaluate(() => { const s = HOST.book.state.live.findLast(r => r.type === 'feed_deduct'); return s?.amount || 0; });
  await a.f.locator('nav button', { hasText: 'العمليات' }).click(); await a.tap('.opc [data-v=settle]');
  await a.f.locator('#ppl').getByRole('button', { name: /زهران/ }).click();
  assert.equal(await a.f.locator('.stt tr', { hasText: /^علف (من السابق|جديد)\s*0$/ }).count(), 0, 'سطر علف بصفر');
  await a.tap('.fd[data-v=fe]'); await a.keys('5'); await a.tap('.pad [data-v="000"]'); await a.save();
  assert.equal(await f(), 500000);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('الألوان المختارة بتوصل للسمك والتقارير والعلف، ومن زرار التقارير كمان', async () => {
  const a = await open('/Abo-zaghlol/?sample');
  await a.page.waitForFunction(() => HOST.api('feed') && HOST.api('reports'));
  const bg = f => f.evaluate(() => getComputedStyle(document.querySelector('.feed,#app')).backgroundColor), light = await bg(a.feed);
  const lum = c => c.match(/\d+/g).slice(0, 3).reduce((t, x) => t + +x, 0);
  const all = async (want, label) => {
    for (const f of [a.f, a.rep, a.feed]) assert.equal(lum(await bg(f)) < 380, want === 'dark', f.url() + ' ' + want);
    for (const f of [a.f, a.rep]) assert.match(await f.locator('.mdb').first().getAttribute('aria-label'), label);
  };
  await all('light', /تلقائي|حسب الهاتف|زي الموبايل/);
  await a.act('mode'); await a.act('mode'); await all('dark', /غامق/);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await all('dark', /غامق/);
  await a.page.reload(); await a.up(); await a.page.waitForFunction(() => HOST.api('feed') && HOST.api('reports')); await all('dark', /غامق/);
  await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.mdb').click(); await a.quiet(); await all('light', /تلقائي|حسب الهاتف|زي الموبايل/);
  assert.equal(await bg(a.feed), light);
  // الموبايل غامق والاختيار فاتح
  await a.page.emulateMedia({ colorScheme: 'dark' }); await all('dark', /تلقائي|حسب الهاتف|زي الموبايل/);
  await a.rep.locator('.mdb').click(); await a.quiet(); await all('light', /فاتح/);
  assert.deepEqual(a.errors, []); await a.c.close();
});
