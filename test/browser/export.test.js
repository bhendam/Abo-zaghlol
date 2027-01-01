// ملفات Excel من الإعدادات: الاختيار بيتطبّق على الملف ويفضل محفوظ، والمدة، ومن غير نت، ومن تطبيق أندرويد. البيانات متخيّلة
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const SAMPLE = { path: '/Abo-zaghlol/?sample' };
const ctx = async () => {
  const c = await b.newContext(PHONE);
  await c.addInitScript(() => {
    if (window !== top) return;
    window.files = [];
    const say = (id, v) => setTimeout(() => window.fromApp(id, v), 20), keep = (id, name, type, d) => { window.files.push([name, type, d]); say(id, 'ok'); };
    window.ShaderNative = { version: () => '0.1.16', share: keep, save: keep, open() {}, quietDone() {}, widgets() {}, newest: id => say(id, ''), take: () => '', pin: id => say(id, 'ok') };
  });
  return c;
};
// الملف اللي خرج: اسمه، وأسامي ورقه، وعدد صفوف كل ورقة من غير العنوان
async function out(a, how = 'save') {
  await a.page.evaluate(() => { window.files = []; });
  await a.f.locator('[data-a=xlo]').click(); await a.page.waitForSelector(`#dlg [data-v=${how}]`); await a.dlg(how); await a.page.waitForFunction(() => window.files.length);
  const [name, , data] = (await a.page.evaluate(() => window.files))[0], f = dir + '/x.xlsx'; fs.writeFileSync(f, Buffer.from(data, 'base64')); execFileSync('unzip', ['-tq', f]);
  const names = [...execFileSync('unzip', ['-p', f, 'xl/workbook.xml']).toString().matchAll(/<sheet name="([^"]+)"/g)].map(m => m[1]);
  return { name, rows: Object.fromEntries(names.map((n, i) => [n, (execFileSync('unzip', ['-p', f, `xl/worksheets/sheet${i + 1}.xml`], { maxBuffer: 1e8 }).toString().match(/<row /g) || []).length - 1])) };
}
const box = (a, k) => a.f.locator(`[data-a=xlt][data-v=${k}]`);
const shown = a => a.f.locator('.xlr[aria-checked=true] b').allInnerTexts();

test('من الإعدادات: الورق المختار بس هو اللي في الملف، والاختيار بيفضل بعد القفل، والدفتر مابيتغيّرش', { timeout: 90000 }, async () => {
  const c = await ctx(), a = await app(c, s.url, SAMPLE), n = (await a.ledger()).length;
  await a.act('tab', 'set'); await a.act('sg', 'lk'); await a.act('xlx'); await a.act('xlp', 'all'); await c.setOffline(true);
  const all = await out(a); assert.deepEqual(Object.keys(all.rows).sort(), (await shown(a)).sort()); assert.match(all.name, /^تجربة-السمك-حتى-\d{4}-\d\d-\d\d\.xlsx$/);
  assert.equal(all.rows['فواتير البيع'], (await a.ledger()).filter(r => r.type === 'sale').length, 'دفتر التجربة مافيهوش فاتورة ملغية');
  assert.ok(await box(a, 'company').isDisabled(), 'الفاضية مقفولة');
  await a.act('xla'); assert.ok(await a.f.locator('[data-a=xlo]').isDisabled(), 'من غير اختيار مافيش ملف');
  await box(a, 'sales').click(); await box(a, 'ice').click(); assert.deepEqual(Object.keys((await out(a, 'share')).rows), ['فواتير البيع', 'الثلج']);
  await a.act('xlb', 'feed'); assert.ok((await shown(a)).length > 5, 'اختيار العلف لوحده'); await box(a, 'trips').click();
  const feed = await out(a); assert.match(feed.name, /العلف/); assert.ok(feed.rows['توزيع العلف'] && !('رحلات العلف' in feed.rows));
  await c.setOffline(false); await a.page.reload(); await a.up(); await a.act('tab', 'set'); await a.act('sg', 'lk'); await a.act('xlx');
  assert.ok(!(await shown(a)).includes('رحلات العلف'), 'آخر دفتر وآخر اختيار'); await a.act('xlb', 'fish'); assert.deepEqual(await shown(a), ['فواتير البيع', 'الثلج']);
  await a.act('back'); assert.equal(await a.f.locator('[data-a=sg]').count() > 0, true, 'الرجوع للإعدادات');
  assert.equal((await a.ledger()).length, n); assert.deepEqual(a.errors, []); await c.close();
});

test('المدة: من تاريخ لتاريخ بتصفّي الملف، والمعكوس بيتقري مظبوط، ودفتر فاضي مابيقعش', { timeout: 90000 }, async () => {
  const c = await ctx(), a = await app(c, s.url, SAMPLE), days = (await a.ledger()).filter(r => r.type === 'sale').map(r => r.date).sort(), d = days[0];
  await a.f.evaluate(() => APP.run('xlx', '')); await a.act('xlp', 'cus');
  const set = async (k, v) => { await a.f.locator(`[data-x=${k}]`).fill(v); await a.quiet(); };
  await set('to', d); await set('from', d); const one = await out(a); assert.equal(one.rows['فواتير البيع'], days.filter(x => x === d).length); assert.ok(one.name.includes(`من-${d}-حتى-${d}`));
  await set('from', days.at(-1)); const back = await out(a); assert.equal(back.rows['فواتير البيع'], days.length, 'المعكوس بيتقري مظبوط'); assert.ok(back.name.includes(`من-${d}-حتى-${days.at(-1)}`));
  for (const p of ['month', 'last', 'year']) { await a.act('xlp', p); assert.match(await a.f.locator('.fpc + .xlw').innerText(), /من .* إلى /); }
  const e = await app(c, s.url); await e.f.evaluate(() => APP.run('xlx', '')); assert.ok(await e.f.locator('.xlr:disabled').count() > 8);
  assert.deepEqual([...a.errors, ...e.errors], []); await c.close();
});

test('من إعدادات العلف: الصفحة بتفتح على العلف، والرجوع بيرجّع للعلف، ومن السمك بيرجّع للسمك', { timeout: 90000 }, async () => {
  const c = await ctx(), a = await app(c, s.url, SAMPLE), on = () => a.page.evaluate(() => document.querySelector('iframe.on').name || document.querySelector('iframe.on').id || document.querySelector('iframe.on').src);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); const feed = await on();
  await a.page.evaluate(() => HOST.show('screens', x => x.open('xlx', 'feed', 'feed'))); // نفس سطر toExcel في app/frames/feed.js، لحد ما السطر ينزل في إعدادات العلف
  await box(a, 'supply').waitFor(); assert.notEqual(await on(), feed);
  assert.match((await out(a)).name, /العلف/); await a.act('back'); await a.page.waitForTimeout(300); assert.equal(await on(), feed, 'رجع للعلف');
  await a.page.evaluate(() => HOST.show('screens')); await a.act('tab', 'set'); await a.f.evaluate(() => APP.run('xlx', '')); await a.act('back'); await a.page.waitForTimeout(300); assert.notEqual(await on(), feed, 'من السمك يفضل في السمك');
  assert.deepEqual(a.errors, []); await c.close();
});
