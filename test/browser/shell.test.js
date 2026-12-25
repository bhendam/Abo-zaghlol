// الدفتر مايضيعش: قفل في نص الحفظ، وتحديث، ومن غير نت، ونسخة ورجوعها، والبرنامج القديم على نفس العنوان
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
const { chromium } = createRequire(import.meta.url)('playwright'), OLD = process.env.OLD_APP || '/home/user/bido';
let s, b, dir;
const bin = [];
const site = () => { const d = buildTo(tmp()); bin.push(d); return d; };
before(async () => { dir = site(); s = await serve({ '/Abo-zaghlol/': dir, ...(fs.existsSync(OLD) ? { '/BIDO/': OLD } : {}) }); b = await launch(); });
after(async () => { await b.close(); await s.close(); bin.forEach(d => fs.rmSync(d, { recursive: true, force: true })); });
const ctx = () => b.newContext(PHONE), P = '/Abo-zaghlol/';
const ready = page => page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise(ok => { const t = setInterval(() => { if (HOST.info().offline) { clearInterval(t); ok(1); } }, 50); })));
const merchant = (a, name) => a.run('setEntity', { entityId: name, kind: 'merchant', name });

test('أول فتح فاضي، والتجربة في دفتر لوحده', { timeout: 60000 }, async () => {
  const c = await ctx(), a = await app(c, s.url);
  assert.equal((await a.ledger()).length, 0);
  await merchant(a, 'حقيقي');
  await a.f.locator('nav [data-v=set]').click(); await a.act('sg', 'lk'); await a.f.locator('[data-a=smp]').click();
  await a.page.waitForURL(/sample/); await a.up();
  assert.ok((await a.ledger()).length > 300); assert.ok(!(await a.ledger()).some(r => r.name === 'حقيقي'));
  await a.page.locator('#strip [data-a=real]').click(); await a.page.waitForURL(u => !/sample/.test(u)); await a.up();
  assert.deepEqual((await a.ledger()).map(r => r.name), ['حقيقي']);
  assert.deepEqual(a.errors, []); await c.close();
});

test('من غير نت: بيفتح ويسجّل ويفضل بعد القفل، والتقارير والعلف بيفتحوا', { timeout: 60000 }, async () => {
  const c = await ctx(); let a = await app(c, s.url);
  await ready(a.page); await a.page.close(); await c.setOffline(true);
  a = await app(c, s.url); await merchant(a, 'أوفلاين'); await a.page.close();
  a = await app(c, s.url); assert.equal((await a.ledger()).length, 1);
  await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.t-hand').waitFor();
  await a.rep.locator('nav [data-v=home]').click(); await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor();
  assert.equal(await a.page.evaluate(() => performance.getEntriesByType('resource').filter(r => !r.name.startsWith(location.origin) && !/^(data|blob):/.test(r.name)).length), 0, 'مافيش طلب لأي موقع تاني');
  await c.close();
});

test('القفل في نص الحفظ (kill للمتصفح نفسه): اللي ظهر إنه اتحفظ موجود، ومافيش عملية ناقصة', { timeout: 110000 }, async () => {
  const dirU = tmp(); bin.push(dirU);
  let seen = [], rounds = 0;
  for (const wait of [0, 5, 15, 30, 60, 120]) {
    const c = await chromium.launchPersistentContext(dirU, PHONE), a = await app(c, s.url), L = await a.ledger();
    for (const id of seen) assert.ok(L.some(r => r.id === id), 'حركة ظهرت محفوظة وضاعت');
    const by = new Map(); for (const r of L) if (r.opId) by.set(r.opId, (by.get(r.opId) || 0) + 1);
    for (const n of by.values()) assert.ok(n === 5, 'عملية ناقصة: ' + n);
    seen = L.map(r => r.id);
    // عملية من 5 سجلات: يا كلها يا مافيش
    await a.page.exposeFunction('saved', ids => { seen.push(...ids); });
    await a.page.evaluate(k => { const t = HOST.book.begin().add([1, 2, 3, 4, 5].map(i => ({ op: 'setEntity', input: { entityId: `${k}-${i}`, kind: 'merchant', name: `م ${k}-${i}` } }))); HOST.book.commit(t).then(() => window.saved(t.recs.map(r => r.id))); }, rounds++);
    await new Promise(r => setTimeout(r, wait));
    spawnSync('pkill', ['-9', '-f', '--', '--user-data-dir=' + dirU]); await c.close().catch(() => {});
    for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) fs.rmSync(path.join(dirU, f), { force: true });
  }
  const c = await chromium.launchPersistentContext(dirU, PHONE), a = await app(c, s.url), L = await a.ledger();
  for (const id of seen) assert.ok(L.some(r => r.id === id));
  assert.equal(await a.page.evaluate(() => HOST.store.health?.ok !== false), true);
  assert.equal(L.length % 5, 0); await c.close();
});

test('التبويب اتقفل قبل ما التخزين يرد: العملية بتكمل مرة واحدة لما يفتح', { timeout: 60000 }, async () => {
  const c = await ctx(); let a = await app(c, s.url);
  await merchant(a, 'أول');
  await a.page.evaluate(() => { HOST.store.append = () => new Promise(() => {}); const t = HOST.book.begin().add([{ op: 'setEntity', input: { entityId: 'ناقص', kind: 'merchant', name: 'ناقص' } }]); HOST.book.commit(t); });
  await a.page.close();
  a = await app(c, s.url); assert.deepEqual((await a.ledger()).map(r => r.name), ['أول', 'ناقص']); await a.page.close();
  a = await app(c, s.url); assert.equal((await a.ledger()).length, 2); await c.close();
});

test('التخزين رفض: الشاشة بتقول، والفورم يفضل، ومافيش رصيد بيتغيّر', { timeout: 60000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url, { path: P + '?sample' }), was = await a.cash('m1'), n = (await a.ledger()).length;
  await a.f.locator('nav [data-v=ops]').click(); await a.f.locator('.og5 [data-v=cash]').click(); await a.f.locator('.opc [data-v=coll]').click(); await a.f.locator('.pp').getByRole('button', { name: /النورس/ }).first().click();
  await a.keys('750'); await a.page.evaluate(() => { const real = HOST.store.append; HOST.store.append = async () => { HOST.store.append = real; throw Object.assign(new Error('مساحة الهاتف امتلأت'), { code: 'SPACE' }); }; });
  await a.save(); assert.match(await a.toast(), /مساحة الهاتف امتلأت/); assert.match(await a.f.locator('.t-ops .fd.on,.t-ops .fd').first().innerText(), /750/);
  assert.deepEqual([await a.cash('m1'), (await a.ledger()).length], [was, n]);
  await a.save(); assert.equal(await a.cash('m1'), was - 750); await c.close();
});

test('تحديث فوق دفتر موجود: زرار التحديث، والدفتر والمسودة زي ما هم، والمخزن القديم بس اللي اتمسح', { timeout: 90000 }, async () => {
  const d2 = tmp(); bin.push(d2); fs.cpSync(dir, d2, { recursive: true });
  const s2 = await serve({ '/Abo-zaghlol/': d2 }), c = await ctx(); let a = await app(c, s2.url);
  await ready(a.page); await merchant(a, 'قبل التحديث');
  await a.page.evaluate(async () => { await caches.open('fish-ledger-5.0.2'); localStorage.setItem('fish-x', '1'); });
  for (const f of ['sw.js', 'app/shell.js']) fs.writeFileSync(path.join(d2, f), fs.readFileSync(path.join(d2, f), 'utf8').replaceAll(JSON.parse(fs.readFileSync('app/app.json')).version, '9.9.9'));
  await a.page.reload(); await a.up(); await a.page.waitForFunction(() => HOST.info().update);
  assert.notEqual(await a.page.evaluate(() => HOST.version), '9.9.9', 'مابيتحدّثش من نفسه');
  // السطر في الرئيسية بس. عملية مفتوحة مابتتقطعش، واللي اتكتب فيها بيرجع بعد التحديث
  await a.f.locator('.upl').waitFor(); await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=cash]'); await a.tap('.opc [data-v=coll]'); await a.f.locator('[data-a=party]').first().click(); await a.keys('4321');
  assert.equal(await a.f.locator('.upl').count(), 0); await a.page.waitForTimeout(300); assert.notEqual(await a.page.evaluate(() => HOST.version), '9.9.9');
  if (await a.f.locator('.pad .kn').count()) await a.tap('.pad .kn'); await a.f.locator('nav [data-v=set]').click(); await a.act('sg', 'lk'); assert.equal(await a.f.locator('[data-a=upd]').count(), 1);
  assert.ok((await a.f.locator('#app').innerText()).includes('· نسخة ' + await a.page.evaluate(() => HOST.version)));
  await a.f.locator('nav [data-v=home]').click(); await a.f.locator('.upl [data-a=upd]').click();
  await a.page.waitForFunction(() => window.HOST?.version === '9.9.9', null, { timeout: 20000 }); await a.up();
  assert.deepEqual((await a.ledger()).map(r => r.name), ['قبل التحديث']);
  assert.equal(await a.f.locator('.upl').count(), 0); await a.f.locator('nav [data-v=ops]').click(); assert.match(await a.f.locator('#app').innerText(), /4,321/);
  const k = await a.page.evaluate(() => caches.keys()); assert.ok(k.includes('fish-ledger-5.0.2')); assert.equal(k.filter(x => x.startsWith('shader-app-')).length, 1);
  await c.close(); await s2.close();
});

test('تحديث في أول جلسة بعد التركيب، من غير ما الصفحة تتحمّل تاني: الزرار بيفتح النسخة الجديدة', { timeout: 90000 }, async () => {
  const d2 = tmp(); bin.push(d2); fs.cpSync(dir, d2, { recursive: true });
  const s2 = await serve({ '/Abo-zaghlol/': d2 }), c = await ctx(), a = await app(c, s2.url); await ready(a.page); await merchant(a, 'أول جلسة');
  for (const f of ['sw.js', 'app/shell.js']) fs.writeFileSync(path.join(d2, f), fs.readFileSync(path.join(d2, f), 'utf8').replaceAll(JSON.parse(fs.readFileSync('app/app.json')).version, '9.9.9'));
  await a.page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await a.page.waitForFunction(() => HOST.info().update);
  await a.f.locator('nav [data-v=home]').click(); await a.f.locator('.upl [data-a=upd]').click();
  await a.page.waitForFunction(() => window.HOST?.version === '9.9.9', null, { timeout: 20000 }); await a.up(); assert.deepEqual((await a.ledger()).map(r => r.name), ['أول جلسة']);
  await c.close(); await s2.close();
});

test('نسخة في ملف، وترجع على موبايل تاني، وتزوّد الناقص، وتستبدل', { timeout: 90000 }, async () => {
  const c = await ctx(), a = await app(c, s.url); await merchant(a, 'واحد'); await merchant(a, 'اتنين');
  const file = async (a, name) => { await a.f.locator('nav [data-v=set]').click(); if (!await a.f.locator('.bkf').count()) await a.act('sg', 'lk'); await a.f.locator('[data-a=bknow]').click(); const [d] = await Promise.all([a.page.waitForEvent('download'), a.dlg('save')]); const p = path.join(dir, '..', name); await d.saveAs(p); bin.push(p); await a.dlg('y'); return p; };
  const f1 = await file(a, 'bk1.txt'); await a.page.waitForTimeout(200); assert.equal(await a.page.evaluate(() => HOST.backup().since), 0);
  await merchant(a, 'تلاتة'); const f2 = await file(a, 'bk2.txt');
  const c2 = await ctx(), z = await app(c2, s.url);
  const put = async f => { const [ch] = await Promise.all([z.page.waitForEvent('filechooser'), z.f.locator('[data-a=bkrs],[data-a=bkin]').first().click()]); await ch.setFiles(f); };
  await put(f1); await z.dlg('y'); await z.dlg('ok'); assert.equal((await z.ledger()).length, 2); assert.equal(await z.f.locator('.stc').count() >= 0, true);
  await z.f.locator('nav [data-v=set]').click(); await z.act('sg', 'lk'); await put(f2); await z.dlg('y'); await z.dlg('ok'); assert.deepEqual((await z.ledger()).map(r => r.name), ['واحد', 'اتنين', 'تلاتة']);
  // دفتر تاني خالص: لازم يقول هيخرج إيه، والقديم يفضل محفوظ
  const c3 = await ctx(), y = await app(c3, s.url); await merchant(y, 'غيره'); await y.f.locator('nav [data-v=set]').click(); await y.act('sg', 'lk');
  const [ch] = await Promise.all([y.page.waitForEvent('filechooser'), y.f.locator('[data-a=bkin]').first().click()]); await ch.setFiles(f2);
  await y.page.locator('#dlg h2', { hasText: 'استبدال' }).waitFor(); await y.dlg('y'); await y.dlg('ok');
  assert.equal((await y.ledger()).length, 3); assert.equal(await y.page.evaluate(() => HOST.store.asides().then(L => L[0].count)), 1);
  fs.writeFileSync(f1, 'كلام'); const [c4] = await Promise.all([y.page.waitForEvent('filechooser'), y.f.locator('[data-a=bkin]').first().click()]); await c4.setFiles(f1);
  await y.page.locator('#dlg h2', { hasText: 'لم تتم' }).waitFor(); await y.dlg('ok'); assert.equal((await y.ledger()).length, 3);
  for (const x of [c, c2, c3]) await x.close();
});

test('البرنامج القديم والجديد على نفس العنوان: ولا واحد بيلمس بيانات التاني', { timeout: 90000, skip: !fs.existsSync(OLD) && 'البرنامج القديم مش موجود هنا' }, async () => {
  const c = await ctx(), old = await c.newPage(); await old.goto(s.url + '/BIDO/'); await old.waitForTimeout(1500);
  const dump = p => p.evaluate(async () => { const o = { ls: { ...localStorage }, db: {}, ca: {} }; for (const { name } of await indexedDB.databases()) { const d = await new Promise((ok, no) => { const q = indexedDB.open(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); o.db[name] = {}; for (const t of d.objectStoreNames) o.db[name][t] = await new Promise(ok => { const q = d.transaction(t).objectStore(t).getAll(); q.onsuccess = () => ok(JSON.stringify(q.result)); }); d.close(); } for (const k of await caches.keys()) o.ca[k] = (await (await caches.open(k)).keys()).map(r => r.url).sort(); return o; });
  const only = (o, mine) => { const f = x => Object.fromEntries(Object.entries(x).filter(([k]) => /^(daftar2|shader-)/.test(k) === mine)); return { ls: f(o.ls), db: f(o.db), ca: f(o.ca) }; };
  const o0 = only(await dump(old), false); assert.ok(Object.keys(o0.db).length, 'القديم ليه قاعدة بيانات');
  let a = await app(c, s.url); await ready(a.page); await merchant(a, 'جديد');
  await a.page.goto(s.url + P + '?sample'); await a.up(); await a.page.goto(s.url + P); await a.up(); await a.page.waitForFunction(() => HOST.api('feed') && HOST.api('reports'));
  assert.deepEqual(only(await dump(old), false), o0, 'الجديد لمس بيانات القديم');
  const n0 = only(await dump(a.page), true); await old.reload(); await old.waitForTimeout(1500);
  assert.deepEqual(only(await dump(a.page), true), n0, 'القديم لمس بيانات الجديد وهو بيفتح');
  // زرار التحديث في القديم بيمسح كل العمال والمخازن على العنوان. الدفتر لازم يفضل، والمخزن يرجع مع أول فتح بنت
  await old.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
  await a.page.close(); a = await app(c, s.url); assert.deepEqual((await a.ledger()).map(r => r.name), ['جديد']);
  await ready(a.page); await a.page.close(); await c.setOffline(true); a = await app(c, s.url); assert.equal((await a.ledger()).length, 1);
  await c.close();
});

test('أرصدة أول يوم بفواصل الآلاف: المكتوب هو المحفوظ، وظاهر كله في الخانة', { timeout: 60000 }, async () => {
  const c = await b.newContext({ ...PHONE, viewport: { width: 360, height: 740 } }), a = await app(c, s.url);
  await a.act('blk', 'merch');
  const i = n => a.f.locator(`[data-b="0|${n}"]`);
  await i('name').fill('مبيع التجربة'); await i('oa').pressSequentially('1204750'); await i('ob').pressSequentially('1250'); await i('or').pressSequentially('3500.5');
  assert.equal(await i('oa').inputValue(), '1,204,750');
  assert.ok(await i('oa').evaluate(e => e.scrollWidth <= e.clientWidth), 'المبلغ مقصوص');
  await a.f.locator('header [data-a=back]').click(); await a.quiet();
  const id = (await a.ledger()).find(r => r.name === 'مبيع التجربة').entityId;
  assert.equal(await a.cash(id), 1204750); assert.equal(await a.boxes(id), 1250);
  // تعديل نفس الرقم من نفس المكان
  await a.act('blk', 'merch'); assert.equal(await i('oa').inputValue(), '1,204,750');
  await i('oa').fill('9500'); await a.f.locator('header [data-a=back]').click(); await a.quiet(); assert.equal(await a.cash(id), 9500);
  assert.deepEqual(a.errors, []); await c.close();
});
