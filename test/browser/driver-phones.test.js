// أرقام السواق من الشاشة: إضافة، وتعديل سواق قديم، ورقم آخر، وجهات الاتصال، وإضافة عدة أسماء. الأسامي والأرقام متخيّلة
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const N = n => '0100000000' + n;
const phone = async contacts => {
  const c = await b.newContext(PHONE);
  if (contacts) await c.addInitScript(() => { if (window !== top) return; window.ContactsManager = class {}; Object.defineProperty(navigator, 'contacts', { value: { select: async () => window.chosen } }); });
  return c;
};
const list = a => a.f.evaluate(() => APP.run('list', 'driver')), fill = (a, k, v) => a.f.locator(`.ed [data-k="${k}"]`).fill(v), val = (a, k) => a.f.locator(`.ed [data-k="${k}"]`).inputValue();
const ent = (a, name) => a.page.evaluate(name => { const e = [...HOST.book.state.idx.entities.values()].find(e => e.name === name && e.kind === 'driver'); return e && [e.phone ?? null, e.phones ?? null]; }, name);
const choose = (a, name, tel) => a.page.evaluate(v => { window.chosen = v; }, [{ name: [name], tel: [tel] }]);

test('سواق قديم من غير رقم: نفتحه ونضيف رقم واتنين، ونشيل، والاسم والرصيد زي ما هم', { timeout: 60000 }, async () => {
  const c = await phone(), a = await app(c, s.url);
  await a.run('setEntity', { entityId: 'd1', kind: 'driver', name: 'سواق قديم', openingCash: 50000 });
  await list(a); await a.tap('#lrows [data-a=ed]'); assert.equal(await a.f.locator('.ed [data-k^=P]').count(), 0, 'خانة واحدة في الأول');
  await fill(a, 'ph', N(1)); await a.act('pad'); await fill(a, 'P0', 'كلام'); await a.act('eds'); assert.match(await a.f.locator('.ed .wn').innerText(), /رقم الهاتف/);
  await fill(a, 'P0', '٠١٠ ٠٠٠٠ ٠٠٠٢'); await a.act('pad'); await fill(a, 'P1', N(3)); await a.act('pad'); await a.act('eds');
  assert.deepEqual(await ent(a, 'سواق قديم'), [N(1), [N(2), N(3)]], 'والخانة الفاضية مابتتسجّلش');
  assert.equal(await a.page.evaluate(() => HOST.book.state.cash.get('d1')), 50000);
  for (const n of [1, 2, 3]) assert.ok((await a.f.locator('#lrows').innerText()).includes(N(n)));
  await a.tap('#lrows [data-a=ed]'); assert.deepEqual([await val(a, 'ph'), await val(a, 'P0'), await val(a, 'P1')], [N(1), N(2), N(3)]);
  await a.act('prm', '0'); await a.act('eds'); assert.deepEqual(await ent(a, 'سواق قديم'), [N(1), [N(3)]]);
  await a.tap('#lrows [data-a=ed]'); await fill(a, 'ph', ''); await a.act('eds'); assert.deepEqual(await ent(a, 'سواق قديم'), [N(3), null], 'لو الأول اتمسح، التاني مكانه');
  await a.tap('#lrows [data-a=ed]'); await a.act('pad'); await fill(a, 'P0', N(3)); await a.act('eds'); assert.deepEqual(await ent(a, 'سواق قديم'), [N(3), null], 'المكرر مرة واحدة');
  assert.deepEqual(a.errors, []); await c.close();
});
test('سواق جديد بالاسم بس، ومن جوه عملية، ومن «إضافة عدة أسماء» من غير ما الأرقام الزيادة تضيع', { timeout: 60000 }, async () => {
  const c = await phone(), a = await app(c, s.url), put = (i, f, v) => a.f.locator(`[data-b="${i}|${f}"]`).fill(v);
  await list(a); await a.act('ed', 'driver|'); await fill(a, 'name', 'سواق باسم'); await a.act('eds'); assert.deepEqual(await ent(a, 'سواق باسم'), [null, null]);
  await a.f.evaluate(() => { APP.run('go', 'sale'); }); await a.f.evaluate(() => APP.run('add', 'driver|drv')); await fill(a, 'name', 'سواق سريع'); await fill(a, 'ph', N(4)); await a.act('eds'); assert.deepEqual(await ent(a, 'سواق سريع'), [N(4), null]); await a.f.evaluate(() => APP.run('close')); await a.quiet();
  await a.run('setEntity', { entityId: 'd9', kind: 'driver', name: 'سواق برقمين', phone: N(5), phones: [N(6)] });
  await a.f.evaluate(() => APP.run('blk', 'driver')); const i = await a.f.evaluate(() => [...document.querySelectorAll('[data-b$="|name"]')].findIndex(x => x.value === 'سواق برقمين'));
  assert.equal(await a.f.locator(`[data-b="${i}|ph"]`).inputValue(), N(5)); await put(i, 'ph', N(7)); await put(3, 'name', 'سواق سطر'); await put(3, 'ph', N(8)); await put(4, 'name', ''); await a.quiet(); await a.page.waitForTimeout(100);
  assert.deepEqual(await ent(a, 'سواق برقمين'), [N(7), [N(6)]]); assert.deepEqual(await ent(a, 'سواق سطر'), [N(8), null]);
  assert.deepEqual(a.errors, []); await c.close();
});
test('من جهات الاتصال: الرقم الأول يملا الاسم الفاضي، والرقم التاني يروح في خانته', { timeout: 60000 }, async () => {
  const c = await phone(1), a = await app(c, s.url), wait = (k, v) => a.f.waitForFunction(([k, v]) => document.querySelector(`.ed [data-k=${k}]`)?.value === v, [k, v], { timeout: 4000 });
  await list(a); await a.act('ed', 'driver|'); await choose(a, 'سواق الهاتف', '+20 100 000 0001'); await a.act('pk'); await wait('ph', N(1)); assert.equal(await val(a, 'name'), 'سواق الهاتف');
  await a.act('pad'); await choose(a, 'حد تاني', N(2)); await a.act('pk', 'P0'); await wait('P0', N(2)); assert.deepEqual([await val(a, 'ph'), await val(a, 'name')], [N(1), 'سواق الهاتف']);
  await a.act('eds'); assert.deepEqual(await ent(a, 'سواق الهاتف'), [N(1), [N(2)]]); assert.deepEqual(a.errors, []); await c.close();
});
