// النسخ على Drive من الشاشة نفسها، على Google وهمي بموقع تاني: ربط، وتلقائي، ونت مقطوع، وإذن اتسحب، وموبايل جديد.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
import { bad, fakeGoogle } from '../drive-fake.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const P = '/Abo-zaghlol/';

// جوجل على بورت تاني، فأذونات المتصفح بين المواقع (CORS) بتشتغل بجد
async function google(o) {
  const g = fakeGoogle(o); g.wait = 0;
  const srv = http.createServer((q, r) => {
    const L = []; q.on('data', x => L.push(x)); q.on('end', async () => {
      const cors = { 'access-control-allow-origin': q.headers.origin || '*', 'access-control-allow-headers': q.headers['access-control-request-headers'] || '', 'access-control-allow-methods': 'GET,POST,PUT,PATCH' };
      if (q.method === 'OPTIONS') { r.writeHead(200, cors); return r.end(); }
      if (g.wait) await new Promise(ok => setTimeout(ok, g.wait));
      const x = g.handle({ url: 'https:/' + q.url, method: q.method, headers: q.headers, body: Buffer.concat(L) });
      if (x === 'net') return q.socket.destroy();
      r.writeHead(x.status, { ...cors, ...x.headers }); r.end(x.body);
    });
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); srv.unref();
  g.url = `http://127.0.0.1:${srv.address().port}`; g.close = () => { srv.closeAllConnections(); srv.close(); };
  return g;
}
async function phone(g) {
  const c = await b.newContext(PHONE);
  await c.addInitScript(to => { const f = window.fetch; window.fetch = (u, o) => f(String(u).replace(/^https:\/(?=\/(oauth2|www)\.googleapis\.com)/, to), o); }, g.url);
  await c.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/html', body: `<a id="yes" href="${g.allow(r.request().url()).replaceAll('&', '&amp;')}">Continue</a><a id="no" href="${new URL(r.request().url()).searchParams.get('redirect_uri')}?error=access_denied&amp;state=${new URL(r.request().url()).searchParams.get('state')}">Cancel</a>` }));
  return c;
}
const client = g => ({ name: 'client_secret_1.json', mimeType: 'application/json', buffer: Buffer.from(g.client(s.url + P)) });
const settings = async a => { await a.f.locator('nav [data-v=set]').click(); if (!await a.f.locator('.bkf').count()) await a.act('sg', 'lk'); };
async function link(a, g, say = '#yes') {
  await settings(a); await a.f.locator('[data-a=bkcon]').click();
  const [ch] = await Promise.all([a.page.waitForEvent('filechooser'), a.page.locator('#dlg [data-v=file]').click()]);
  await ch.setFiles(client(g)); await a.page.locator(say).click(); await a.up();
}
const title = (a, t) => a.page.locator('#dlg h2', { hasText: t }).waitFor({ timeout: 8000 });
const add = (a, n, k = 'م') => a.page.evaluate(async ([n, k]) => { for (let i = 0; i < n; i++) await HOST.book.commit(HOST.book.begin().add([{ op: 'setEntity', input: { entityId: k + i, kind: 'merchant', name: `${k} ${i}` } }])); }, [n, k]);
const since = a => a.page.evaluate(() => HOST.backup().since);
const until = async (f, what) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail(what); };

test('الربط من الإعدادات: «وصلت» بعد ما Drive يأكد، والعنوان نضيف، والسر بره النسخة', { timeout: 60000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 3);
  await settings(a); assert.match(await a.f.locator('#app').innerText(), /بدون ربط لا يوجد نسخ تلقائي/);
  await link(a, g, '#no'); await title(a, 'لم يتم الربط'); await a.dlg('ok'); assert.equal(g.live().length, 0);
  await link(a, g); await title(a, 'وصلت أول نسخة'); assert.match(await a.page.locator('#dlg').innerText(), /tajer@example\.com[\s\S]*3 حركات/); await a.dlg('ok');
  assert.equal(a.page.url(), s.url + P); assert.equal(g.live().length, 1); assert.equal(await since(a), 0);
  const text = gunzipSync(g.live()[0].data).toString(); assert.ok(!text.includes(g.secret) && !text.includes([...g.refresh][0]));
  await a.page.reload(); await a.up(); await settings(a);
  const t = await a.f.locator('#app').innerText(); assert.match(t, /آخر نسخة على Drive: اليوم/); assert.match(t, /والبرنامج مفتوح ومعه إنترنت فقط/);
  await a.f.locator('[data-bk=auto]').fill('5'); await a.f.locator('[data-bk=auto]').press('Tab'); await a.quiet(); assert.equal(await a.f.locator('[data-bk=warn]').inputValue(), '5');
  assert.deepEqual(a.errors, []); await c.close(); g.close();
});

test('تلقائي بعد 20 عملية من غير ضغطة، والكتابة ماتتقطعش، ومن غير نت بيستنى', { timeout: 90000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 1); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok');
  await add(a, 19, 'أ'); await a.page.waitForTimeout(2200); assert.equal(g.live().length, 1); assert.equal(await since(a), 19);
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=cash]'); await a.tap('.opc [data-v=coll]'); await a.f.locator('[data-a=party]').first().click();
  g.wait = 300; await add(a, 1, 'ب'); await a.put('n', 43); await a.f.locator('[data-n=n]').first().evaluate(e => { window.kept = e; });
  await until(async () => g.live().length === 2 && await since(a) === 0, 'النسخة التلقائية ماوصلتش'); await a.page.waitForTimeout(200);
  assert.equal(await a.f.evaluate(() => document.activeElement === window.kept && window.kept.isConnected), true, 'الخانة اتقفلت وسط الكتابة'); await a.page.keyboard.type('21'); assert.equal(await a.val('n'), '4321'); g.wait = 0;
  await c.setOffline(true); await add(a, 25, 'ج'); await a.page.waitForTimeout(2000); assert.equal(await since(a), 25); assert.equal(g.live().length, 2);
  await c.setOffline(false); await until(async () => await since(a) === 0, 'رجع النت وماترفعش'); assert.equal(g.live().length, 3);
  await c.close(); g.close();
});

test('الإذن اتسحب أو المساحة خلصت: بيتقال فوق الشاشة، والعدّ مابيتصفّرش، والإصلاح من نفس المكان', { timeout: 90000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 1); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok');
  g.fail = ({ u }) => u.pathname.startsWith('/upload') ? bad(403, 'storageQuotaExceeded') : undefined;
  await add(a, 2, 'أ'); await settings(a); await a.f.locator('[data-a=bknow]').click(); await title(a, 'توقف'); assert.match(await a.page.locator('#dlg').innerText(), /مساحة Drive ممتلئة/); await a.dlg(null);
  assert.equal(await since(a), 2); assert.match(await a.page.locator('#strip .bad').innerText(), /ممتلئة/);
  g.fail = null; g.refresh.clear(); g.tokens.clear();
  await a.page.locator('#strip [data-a=drive]').click(); await a.dlg('now'); await title(a, 'توقف'); assert.match(await a.page.locator('#dlg').innerText(), /أعد الربط/);
  await a.dlg(null); await a.page.reload(); await a.up(); assert.match(await a.page.locator('#strip .bad').innerText(), /أعد الربط/, 'التنبيه بيفضل بعد القفل'); assert.equal(await since(a), 2);
  await a.page.locator('#strip [data-a=drive]').click(); await a.page.locator('#dlg [data-v=link]').click(); await a.page.locator('#dlg [data-v=again]').click(); await a.page.locator('#yes').click(); await a.up();
  await title(a, 'وصلت'); await a.dlg('ok'); assert.equal(await since(a), 0); assert.equal(await a.page.locator('#strip .bad').count(), 0);
  await c.close(); g.close();
});

test('موبايل جديد فاضي: الربط بيعرض النسخ، والدفتر بيرجع كامل، ومابيترفعش تاني', { timeout: 90000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 4); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok');
  await add(a, 1, 'أ'); await settings(a); await a.f.locator('[data-a=bknow]').click(); await title(a, 'وصلت'); await a.dlg('ok'); const L = await a.ledger(); await c.close();
  const c2 = await phone(g), z = await app(c2, s.url); await link(z, g); await title(z, 'اختيار نسخة'); assert.equal(await z.page.locator('#dlg .rw').count(), 2);
  await z.dlg('0'); await title(z, 'استرجاع'); await z.dlg('y'); await title(z, 'تم'); await z.dlg('ok');
  assert.deepEqual((await z.ledger()).map(r => r.id), L.map(r => r.id)); await z.page.evaluate(() => dispatchEvent(new Event('online')));
  await until(async () => await since(z) === 0, 'النسخة الموجودة مااتأكدتش'); assert.equal(g.live().length, 2);
  // الاسترجاع بعد كده: يسأل من Drive ولا من ملف
  await settings(z); await z.f.locator('[data-a=bkin]').click(); await z.dlg('drive'); await title(z, 'اختيار'); await z.dlg('0'); await title(z, 'لا جديد'); await z.dlg('ok');
  await c2.close(); g.close();
});

test('النسخة اتمسحت من Drive بعد التأكيد: بيعرف ويرفع غيرها. ونص رفعة قبل القفل بيتأكد من غير تكرار', { timeout: 90000 }, async () => {
  const g = await google(), c = await phone(g); let a = await app(c, s.url); await add(a, 2); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok');
  g.files.clear(); await a.page.evaluate(() => { const k = JSON.parse(localStorage['shader-drive']); k.seen = 0; localStorage['shader-drive'] = JSON.stringify(k); });
  await a.page.reload(); await a.up(); await until(() => g.live().length === 1, 'مارفعش غيرها'); await until(async () => await since(a) === 0, 'مااتأكدتش');
  await add(a, 20, 'أ'); g.wait = 600; await until(() => g.live().length === 2, 'مااترفعتش'); await a.page.close(); g.wait = 0;
  a = await app(c, s.url); await until(async () => await since(a) === 0, 'مااتأكدتش بعد الفتح'); assert.equal(g.live().length, 2);
  await c.close(); g.close();
});

test('الموبايل ضاع بعد تلف: الدفتر بيرجع من التالفة والسليمة مع بعض', { timeout: 90000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 3); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok'); await add(a, 3, 'أ');
  await a.page.evaluate(async () => { const d = await new Promise(ok => { const q = indexedDB.open('daftar2'); q.onsuccess = () => ok(q.result); }), t = d.transaction('ledger', 'readwrite'), o = t.objectStore('ledger'); const r = await new Promise(ok => { const q = o.get(5); q.onsuccess = () => ok(q.result); }); r.name = 'متغيّر'; o.put(r); await new Promise(ok => { t.oncomplete = ok; }); d.close(); });
  await a.page.reload(); await a.up(); await until(() => g.live().length === 2, 'التالفة مااترفعتش'); assert.ok(g.live().some(f => f.appProperties.damaged === '1')); await c.close();
  const c2 = await phone(g), z = await app(c2, s.url); await link(z, g); await title(z, 'اختيار'); assert.match(await z.page.locator('#dlg .rw').first().innerText(), /تالفة/);
  await z.dlg('0'); await title(z, 'إصلاح'); await z.dlg('y'); await title(z, 'تم'); await z.dlg('ok');
  assert.deepEqual((await z.ledger()).map(r => r.name), ['م 0', 'م 1', 'م 2', 'أ 0', 'أ 2']); await c2.close(); g.close();
});

test('وضع Testing بيتقال بتاريخه، ودفتر التجربة عمره ما بيترفع', { timeout: 60000 }, async () => {
  const g = await google({ testing: true }), c = await phone(g), a = await app(c, s.url); await add(a, 1); await link(a, g); await title(a, 'وصلت'); assert.match(await a.page.locator('#dlg').innerText(), /Testing[\s\S]*Personal/); await a.dlg('ok');
  const n = g.log.length; await a.page.goto(s.url + P + '?sample'); await a.up(); await a.page.waitForTimeout(2000); await settings(a);
  assert.equal(await a.f.locator('[data-a=bkcon]').count(), 0); assert.equal(g.log.length, n); await c.close(); g.close();
});

test('النسخة اتمسحت والرفع فشل واتفك الربط: مايرجعش يقول «آخر نسخة: اليوم»', { timeout: 60000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 3); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok');
  g.files.clear(); g.fail = ({ u }) => u.pathname.startsWith('/upload') ? bad(503, 'backendError') : undefined;
  await a.page.evaluate(() => { const k = JSON.parse(localStorage['shader-drive']); k.seen = 0; localStorage['shader-drive'] = JSON.stringify(k); });
  await a.page.reload(); await a.up(); await until(async () => await since(a) === 3, 'ماعرفش إنها اتمسحت');
  await settings(a); await a.f.locator('[data-a=bkoff]').click(); await a.dlg('y'); await a.f.locator('[data-a=bkcon]').waitFor();
  const none = async () => { assert.equal(await since(a), 3); assert.match(await a.f.locator('#app').innerText(), /آخر نسخة: لا توجد/); };
  await none(); await a.page.reload(); await a.up(); await settings(a); await none();
  g.fail = null; await link(a, g); await title(a, 'وصلت'); await a.dlg('ok'); assert.equal(await since(a), 0); await c.close(); g.close();
});

test('مشروع جوجل جديد مابيشوفش النسخ القديمة: بيقول الطريق، والملف المتنزّل بيرجع كامل', { timeout: 60000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 4); await link(a, g); await title(a, 'وصلت'); const data = g.live()[0].data; await c.close();
  const g2 = await google({ id: 'app-2', secret: 'sir-2' }), c2 = await phone(g2), z = await app(c2, s.url); await link(z, g2); await title(z, 'تم الربط');
  assert.match(await z.page.locator('#dlg').innerText(), /لم تظهر نسخ[\s\S]*نزّل أحدث ملف/); await z.dlg('ok');
  await settings(z); await z.f.locator('[data-a=bkin]').click(); await z.dlg('drive'); await title(z, 'لم تظهر'); await z.dlg('ok');
  await z.f.locator('[data-a=bkin]').click(); const [ch] = await Promise.all([z.page.waitForEvent('filechooser'), z.dlg('file')]);
  await ch.setFiles({ name: 'shader.json (1)', mimeType: 'application/gzip', buffer: data }); await z.dlg('y'); await title(z, 'تم'); assert.equal((await z.ledger()).length, 4); await c2.close(); g.close(); g2.close();
});

test('عطل اتصلّح من بره: الشريط الأحمر بيروح لوحده', { timeout: 60000 }, async () => {
  const g = await google(), c = await phone(g), a = await app(c, s.url); await add(a, 1); await link(a, g); await title(a, 'وصلت'); await a.dlg('ok'); await add(a, 1, 'أ');
  g.fail = ({ u }) => u.host === 'www.googleapis.com' ? bad(403, 'accessNotConfigured') : undefined;
  await settings(a); await a.f.locator('[data-a=bknow]').click(); await title(a, 'توقف'); await a.dlg(null); assert.match(await a.page.locator('#strip .bad').innerText(), /غير مفعّلة/);
  await a.page.reload(); await a.up(); await a.page.waitForTimeout(500); assert.equal(await a.page.locator('#strip .bad').count(), 1, 'لسه عطلان');
  g.fail = null; await a.page.reload(); await a.up(); await a.page.locator('#strip .bad').waitFor({ state: 'detached', timeout: 5000 }); assert.equal(await since(a), 1); await c.close(); g.close();
});

test('الربط من تطبيق أندرويد: صفحة الموقع بتسلّم رد جوجل للتطبيق من غير ما تفتح الدفتر', { timeout: 30000 }, async () => {
  const c = await b.newContext(PHONE), p = await c.newPage();
  await p.goto(s.url + P + '?state=apk.x_1&code=4%2Fab-c&scope=x');
  const to = await p.locator('#splash a').getAttribute('href');
  assert.match(to, /^intent:\/\/oauth\?state=apk\.x_1&code=4%2Fab-c&scope=x#Intent;scheme=shader;package=io\.github\.bhendam\.shader;end$/);
  assert.equal(p.url(), s.url + P); assert.equal(await p.evaluate(() => !!window.HOST?.store), false);
  // رفض من جوجل بيتسلّم برضه، والرجوع العادي بيفتح البرنامج
  await p.goto(s.url + P + '?state=apk.x_1&error=access_denied'); assert.match(await p.locator('#splash a').getAttribute('href'), /error=access_denied/);
  await p.goto(s.url + P); await p.waitForFunction(() => window.HOST && !document.getElementById('splash'));
  await c.close();
});

test('تطبيق أندرويد: الربط بيرجع من كروم، والنسخ بيتم والتطبيق مقفول من غير شاشات', { timeout: 60000 }, async () => {
  const g = await google(), c = await phone(g);
  await c.addInitScript(() => { window.ShaderNative = { version: () => '9.0.0', newest: id => setTimeout(() => window.fromApp(id, '')), widgets() {}, take: () => '', quietDone() { window.quiet = 1; } }; });
  const a = await app(c, s.url); await add(a, 2);
  await settings(a); await a.f.locator('[data-a=bkcon]').click();
  const [ch] = await Promise.all([a.page.waitForEvent('filechooser'), a.page.locator('#dlg [data-v=file]').click()]);
  await ch.setFiles(client(g)); const to = await a.page.locator('#yes').getAttribute('href'); assert.match(to, /state=apk\./);
  await a.page.goto(to); await title(a, 'وصلت أول نسخة'); await a.dlg('ok'); assert.equal(g.live().length, 1);
  await add(a, 1, 'أ'); assert.equal(await since(a), 1); await a.page.close();
  const q = await c.newPage(), quiet = async () => { await q.goto(s.url + P + '?quiet'); await q.waitForFunction(() => window.quiet); };
  await quiet(); assert.equal(g.live().length, 2); assert.equal(await q.locator('iframe').count(), 0);
  await quiet(); assert.equal(g.live().length, 2); // مافيش جديد
  // والتطبيق مفتوح في مكان تاني: مابيكتبش ومابيقفش
  const d = await app(c, s.url); assert.equal(await since(d), 0); assert.equal(g.live().length, 2);
  // دفتر ناقص عن آخر حفظة: مابيترفعش فوق الكامل
  await d.page.evaluate(() => { const t = JSON.parse(localStorage.getItem('shader-tip')); localStorage.setItem('shader-tip', JSON.stringify({ ...t, hash: 'x' })); }); await d.page.close(); const n = g.live().length; await quiet(); assert.equal(g.live().length, n);
  await c.close(); g.close();
});
