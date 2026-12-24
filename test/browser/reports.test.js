// التقارير جوه البرنامج: الأرقام من الدفتر، والرجوع لمكانه، والتسليم والملف
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true }); });
const open = async () => { const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); const a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' }); await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.t-hand').waitFor(); a.R = (sel, n = 0) => a.rep.locator(sel).nth(n).click({ timeout: 5000 }); a.on = () => a.page.evaluate(() => document.querySelector('iframe.on').src.match(/(\w+)\.html/)[1]); a.c = c; return a; };
const clean = a => assert.deepEqual(a.errors, []);

test('الكشف بنفس رصيد الدفتر، وتعديل حركة منه بيرجع له، والتراجع شغّال', async () => {
  const a = await open();
  await a.R('[data-a=tab][data-v=kk]');
  const row = a.rep.locator('#krows [data-a=st]').first(), id = await row.getAttribute('data-v'), shown = (await row.locator(':scope > .n').innerText()).replace(/\D/g, '');
  assert.equal(+shown, await a.cash(id));
  await row.click(); await a.R('[data-a=go][data-v^="coll"]');
  await a.f.locator('.fl').waitFor(); assert.equal(await a.on(), 'screens');
  await a.keys('500'); await a.save();
  await a.rep.locator('.t-st').waitFor(); assert.equal(await a.on(), 'reports');
  assert.equal(await a.cash(id), +shown - 500);
  await a.R('[data-a=undoS]'); await a.quiet(); await a.page.waitForTimeout(300);
  assert.equal(await a.cash(id), +shown);
  await a.page.goBack(); await a.rep.locator('.t-kk').waitFor();
  clean(a); await a.c.close();
});

test('التسليم بيتسجّل، والتعديل بعده بيظهر، والملف بينزل', async () => {
  const a = await open();
  await a.R('[data-a=hdl]'); await a.quiet();
  assert.equal((await a.ledger()).at(-1).type, 'day_delivery');
  await a.run('collect', { merchantId: 'm1', amount: 12300 });
  await a.rep.getByText('اتغيّر').first().waitFor({ timeout: 5000 });
  await a.R('[data-a=hpdf]');
  const [d] = await Promise.all([a.page.waitForEvent('download'), (async () => { await a.rep.locator('.pv canvas,#pvs canvas').first().waitFor(); await a.R('[data-a=psv]'); })()]);
  const f = fs.readFileSync(await d.path()); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok(f.length > 5000);
  await a.page.goBack(); assert.equal(await a.rep.locator('.pv').count(), 0);
  clean(a); await a.c.close();
});

test('واتساب بياخد ملف PDF من قايمة المشاركة', async () => {
  const a = await open();
  await a.page.evaluate(() => { navigator.canShare = d => !!d.files?.length; navigator.share = async d => { window.sent = [d.files[0].name, d.files[0].type, d.files[0].size]; }; });
  await a.R('[data-a=wa]'); await a.page.waitForFunction(() => window.sent);
  const [n, t, z] = await a.page.evaluate(() => sent); assert.match(n, /\.pdf$/); assert.equal(t, 'application/pdf'); assert.ok(z > 5000);
  clean(a); await a.c.close();
});

test('شكل الورقة من الإعدادات بيتحفظ في الدفتر ويرجع للإعدادات', async () => {
  const a = await open();
  await a.R('nav [data-v=set]'); await a.f.locator('[data-a=sg][data-v=shp]').click(); await a.f.locator('[data-a=shp][data-v="s.merch"]').click();
  await a.rep.locator('.ov').waitFor(); await a.R('[data-a=shm]'); await a.rep.getByRole('button', { name: /حفظ|احفظ/ }).first().click(); await a.quiet();
  assert.equal((await a.ledger()).at(-1).type, 'report_shape');
  await a.page.waitForTimeout(200); assert.equal(await a.on(), 'screens');
  clean(a); await a.c.close();
});
