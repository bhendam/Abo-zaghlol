// مسح كل البيانات من الإعدادات: دفتر فاضي زي أول تثبيت، والقديم على جنب، والبرنامج القديم على نفس العنوان مايتلمسش
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
import { fakeGoogle } from '../drive-fake.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const settings = async a => { await a.f.locator('nav [data-v=set]').click(); if (!await a.f.locator('.bkf').count()) await a.act('sg', 'lk'); };
const fill = a => a.page.evaluate(async () => {
  const go = (op, input) => HOST.book.commit(HOST.book.begin().add([{ op, input }]));
  await go('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع ألف', openingCash: 500000 });
  await go('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل ألف', farmId: 'f1' });
  await go('setEntity', { entityId: 's1', kind: 'feed_supplier', name: 'مورد ألف' });
  await go('feedLine', { supplierId: 's1', name: 'ذرة', kg: 4000, price: 1200000 });
});
const wipe = async (a, two) => {
  await settings(a); await a.f.locator('[data-a=wipe]').click(); await a.page.locator('#dlg [data-v=y]').click();
  const box = a.page.locator('#dlg .nd input'), go = a.page.locator('#dlg [data-v=y]');
  assert.ok(await go.isDisabled(), 'من غير الكلمة الزرار مقفول'); await box.fill('مس'); assert.ok(await go.isDisabled()); await box.fill('مسح');
  await Promise.all([a.page.waitForEvent('load'), go.click()]); await a.up();
  if (!two) await a.page.locator('#dlg h2', { hasText: 'تم المسح' }).waitFor({ timeout: 8000 });
};
const store = a => a.page.evaluate(async () => ({ n: HOST.store.ledger.length, ent: HOST.store.state.idx.entities.size, cash: HOST.store.state.cash.get('m1') || 0, lines: HOST.store.state.feed.lines.size, aside: (await HOST.store.asides()).map(x => x.count), cleaning: HOST.store.cleaning, keys: Object.keys(localStorage).sort() }));

test('مسح كل البيانات: إلغاء مايغيّرش حاجة، والتأكيد يفضّي السمك والعلف والمسودات والعلامات، ومن غير إنذار ضياع', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url); await fill(a);
  await a.page.evaluate(async () => {
    localStorage.setItem('old-app', 'x'); localStorage.setItem('shader-sample-form', 'x'); localStorage.setItem('shaderX', 'x');
    for (const k of ['samak2-ig', 'samak2-odd', 'shader-feed-form', 'shader-feed-far-ok', 'shader-feed-book', 'shader-reports']) localStorage.setItem(k, '{}');
    localStorage.setItem('shader-ui', JSON.stringify({ mode: 'dark', nwx: 1 }));
    await HOST.store.saveForm({ op: 'sale', input: {} });
    await new Promise((ok, no) => { const r = indexedDB.open('old-db', 1); r.onupgradeneeded = () => r.result.createObjectStore('x').put('محفوظ', 'k'); r.onsuccess = () => { r.result.close(); ok(); }; r.onerror = no; });
  });
  await a.page.reload(); await a.up();
  // مسودة فاتورة مكتوبة في السمك قبل المسح
  await a.f.locator('nav button', { hasText: 'العمليات' }).click(); await a.tap('.opc [data-v=sale]'); await a.f.locator('nav [data-v=home]').click();
  const was = await store(a); assert.ok(was.n > 5 && was.lines === 1);
  await settings(a); await a.f.locator('[data-a=wipe]').click(); assert.match(await a.page.locator('#dlg').innerText(), new RegExp(`${was.n} (حركات|حركة)`)); await a.dlg(null);
  await a.f.locator('[data-a=wipe]').click(); await a.dlg('y'); await a.dlg(null); assert.equal((await store(a)).n, was.n);
  await a.f.locator('[data-a=wipe]').click(); await a.dlg('y'); await a.page.goBack(); assert.equal((await store(a)).n, was.n, 'زرار الرجوع = إلغاء');
  await wipe(a); await a.dlg('ok');
  const now = await store(a);
  assert.deepEqual([now.n, now.ent, now.cash, now.lines, now.aside, now.cleaning], [0, 0, 0, 0, [was.n], false]);
  assert.deepEqual(now.keys.filter(k => !['shader-last', 'shader-ui', 'shader-form', 'shader-reports', 'shader-feed-form'].includes(k)), ['old-app', 'shader-sample-form', 'shaderX']);
  assert.deepEqual(await a.page.evaluate(() => [JSON.parse(localStorage['shader-ui']).mode, !!JSON.parse(localStorage['shader-ui']).nwx, HOST.store.forms.length]), ['dark', false, 0]);
  assert.equal(await a.page.evaluate(() => new Promise(ok => { const r = indexedDB.open('old-db'); r.onsuccess = () => { const g = r.result.transaction('x').objectStore('x').get('k'); g.onsuccess = () => ok(g.result); }; })), 'محفوظ');
  // البداية الحقيقية: كارت أول يوم، ورصيد افتتاحي، ومن غير إنذار بعد إعادة الفتح
  assert.ok(await a.f.locator('.stc').count(), 'كارت بدء الدفتر');
  await a.act('blk', 'merch'); await a.f.locator('[data-b="0|name"]').fill('تاجر جديد'); await a.f.locator('[data-b="0|oa"]').fill('1500'); await a.f.locator('nav [data-v=home]').click(); await a.quiet();
  assert.deepEqual(await a.page.evaluate(() => [...HOST.store.state.cash.values()].filter(Boolean)), [150000]);
  await a.page.reload(); await a.up(); assert.ok(await a.page.locator('#dlg').isHidden()); assert.equal(await a.page.locator('#strip .bad').count(), 0);
  // ملف الدفتر الممسوح مايرجعش من غير سؤال
  const text = await a.page.evaluate(async () => (await HOST.store.asides())[0].text), n = (await store(a)).n; await settings(a);
  const [ch] = await Promise.all([a.page.waitForEvent('filechooser'), a.f.locator('[data-a=bkin]').click()]); await ch.setFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await a.page.locator('#dlg h2', { hasText: 'هذا دفتر ممسوح' }).waitFor(); await a.dlg(null); assert.equal((await store(a)).n, n);
  assert.deepEqual(a.errors, []); await c.close();
});

test('البرنامج اتقفل بعد المسح على طول: الفتح يكمّل التنضيف ومايقولش الدفتر ضاع، والتبويب التاني بيفضى', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url); await fill(a);
  const z = await app(c, s.url); assert.ok(!await z.page.evaluate(() => HOST.store.canWrite));
  await wipe(a, true); await z.up(); await z.page.waitForFunction(() => window.HOST?.store?.ledger.length === 0); await z.page.close();
  await a.page.waitForFunction(() => HOST.store.canWrite && !HOST.store.cleaning && !HOST.store.ledger.length);
  if (await a.page.locator('#dlg').isVisible()) { assert.match(await a.page.locator('#dlg h2').innerText(), /تم المسح/); await a.dlg('ok'); } await fill(a);
  await a.page.evaluate(() => new Promise((ok, no) => {
    localStorage.setItem('shader-feed-form', 'قديم');
    const r = indexedDB.open('daftar2'); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction(['ledger', 'meta'], 'readwrite'); t.objectStore('ledger').clear(); t.objectStore('meta').put(true, 'cleaning'); t.oncomplete = () => { r.result.close(); ok(); }; };
  }));
  await a.page.reload(); await a.up(); await a.page.locator('#dlg h2', { hasText: 'تم المسح' }).waitFor(); await a.dlg('ok');
  assert.ok(await a.page.locator('#dlg').isHidden()); assert.equal((await store(a)).cleaning, false); assert.notEqual(await a.page.evaluate(() => localStorage.getItem('shader-feed-form')), 'قديم');
  assert.deepEqual(a.errors, []); await c.close();
});

test('مع Drive: الربط يفضل، والدفتر الجديد نسخة جديدة، ونسخ الممسوح متعلّمة ومابتتمسحش', { timeout: 60000 }, async () => {
  const g = fakeGoogle(), srv = http.createServer((q, r) => { const L = []; q.on('data', x => L.push(x)); q.on('end', () => {
    const cors = { 'access-control-allow-origin': q.headers.origin || '*', 'access-control-allow-headers': q.headers['access-control-request-headers'] || '', 'access-control-allow-methods': 'GET,POST,PUT,PATCH' };
    if (q.method === 'OPTIONS') { r.writeHead(200, cors); return r.end(); }
    const x = g.handle({ url: 'https:/' + q.url, method: q.method, headers: q.headers, body: Buffer.concat(L) }); r.writeHead(x.status, { ...cors, ...x.headers }); r.end(x.body);
  }); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const c = await b.newContext(PHONE), P = s.url + '/Abo-zaghlol/';
  await c.addInitScript(to => { const f = window.fetch; window.fetch = (u, o) => f(String(u).replace(/^https:\/(?=\/(oauth2|www)\.googleapis\.com)/, to), o); }, `http://127.0.0.1:${srv.address().port}`);
  await c.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/html', body: `<a id="yes" href="${g.allow(r.request().url()).replaceAll('&', '&amp;')}">Continue</a>` }));
  const a = await app(c, s.url); await fill(a); await settings(a); await a.f.locator('[data-a=bkcon]').click();
  const [ch] = await Promise.all([a.page.waitForEvent('filechooser'), a.page.locator('#dlg [data-v=file]').click()]);
  await ch.setFiles({ name: 'client_secret_1.json', mimeType: 'application/json', buffer: Buffer.from(g.client(P)) }); await a.page.locator('#yes').click(); await a.up(); await a.page.locator('#dlg h2', { hasText: 'وصلت أول نسخة' }).waitFor(); await a.dlg('ok');
  const old = g.live().map(f => [f.id, f.appProperties.book]); assert.equal(old.length, 1);
  // الربط من يومين: الدفتر الجديد مايبدأش بإنذار تأخير
  await a.page.evaluate(() => { const k = JSON.parse(localStorage['shader-drive']); localStorage['shader-drive'] = JSON.stringify({ ...k, linkedAt: k.linkedAt - 3 * 864e5 }); });
  await wipe(a); await a.dlg('ok'); assert.ok(await a.page.evaluate(() => HOST.cloud.info().linked)); assert.equal(g.live().length, 1);
  await c.setOffline(true); await a.run('setEntity', { entityId: 'm9', kind: 'merchant', name: 'تاجر حقيقي' }); await a.page.waitForTimeout(1800); assert.equal(await a.page.locator('#strip div').count(), 0); await c.setOffline(false);
  for (let i = 0; i < 100 && g.live().length < 2; i++) await a.page.waitForTimeout(100);
  const L = g.live(); assert.equal(L.length, 2); assert.ok(L.some(f => f.id === old[0][0]), 'نسخة الممسوح مكانها'); assert.equal(new Set(L.map(f => f.appProperties.book)).size, 2);
  await a.page.waitForFunction(() => HOST.backup().since === 0);
  await settings(a); await a.f.locator('[data-a=bkin]').click(); await a.dlg('drive'); await a.page.locator('#dlg .rw').first().waitFor();
  const rows = await a.page.locator('#dlg .rw').allInnerTexts(); assert.ok(!/ممسوح|آخر/.test(rows[0]), rows[0]); assert.match(rows[1], /دفتر ممسوح/);
  await a.page.locator('#dlg [data-v="1"]').click(); await a.page.locator('#dlg h2', { hasText: 'هذا دفتر ممسوح' }).waitFor(); await a.dlg(null); assert.equal((await store(a)).n, 1);
  assert.deepEqual(a.errors.filter(e => !/ERR_INTERNET/.test(e)), []); await c.close(); srv.closeAllConnections(); srv.close();
});
