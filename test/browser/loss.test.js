// ضياع من بره البرنامج: قص من الآخر، وقاعدة اتمسحت، ومشاركة ماوصلتش، وموبايل مليان. كل واحدة لازم تتقال، ومافيش نجاح كداب
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PHONE, app, buildTo, launch, serve, tmp, tools } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const merchant = (a, name) => a.run('setEntity', { entityId: name, kind: 'merchant', name });
const names = async a => (await a.ledger()).map(r => r.name);
// n حركات من الآخر، أو القاعدة كلها، من صفحة مش البرنامج
async function wipe(c, n) {
  const p = await c.newPage(); await p.goto(s.url + '/Abo-zaghlol/manifest.webmanifest').catch(() => {});
  await p.evaluate(n => new Promise((ok, no) => {
    if (n === 'all') { const q = indexedDB.deleteDatabase('daftar2'); q.onsuccess = ok; q.onerror = no; return; }
    const q = indexedDB.open('daftar2'); q.onsuccess = () => { const t = q.result.transaction('ledger', 'readwrite'), o = t.objectStore('ledger'), k = o.getAllKeys(); k.onsuccess = () => k.result.slice(-n).forEach(x => o.delete(x)); t.oncomplete = () => { q.result.close(); ok(); }; };
  }), n);
  await p.close();
}
async function reopen(c) { const page = await c.newPage(), a = tools(page); a.page = page; await page.goto(s.url + '/Abo-zaghlol/'); await page.waitForFunction(() => window.HOST && (!document.getElementById('splash') || !document.getElementById('dlg').hidden)); return a; }
const file = async (a, name) => { const f = path.join(dir, '..', name); fs.writeFileSync(f, await a.page.evaluate(async () => { const { file } = await HOST.store.prepareBackup(); return new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); })); return f; };
const put = async (a, sel, f) => { const [ch] = await Promise.all([a.page.waitForEvent('filechooser'), a.page.locator(sel).click()]); await ch.setFiles(f); };

test('حركات اتقصّت من الآخر: بيقول عند الفتح بالعدد، والنسخة بترجّعها، والمتابعة بدونها بتسيب شريط', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE); let a = await app(c, s.url);
  for (const n of ['أ', 'ب', 'ج']) await merchant(a, n);
  const f = await file(a, 'loss1.json'); await a.page.close();
  a = await reopen(c); assert.equal(await a.page.locator('#dlg button').count(), 0, 'دفتر سليم من غير سؤال'); await a.page.close();
  await wipe(c, 2); a = await reopen(c);
  assert.match(await a.page.locator('#dlg').innerText(), /3 حركات[\s\S]*حركة واحدة/);
  await a.page.locator('#dlg [data-v=go]').click(); await a.up();
  await merchant(a, 'د'); await a.page.close();
  a = await reopen(c); await a.up(); assert.equal(await a.page.locator('#strip [data-a=lost]').count(), 1);
  await a.page.close(); await c.close();
  const c2 = await b.newContext(PHONE); a = await app(c2, s.url); await a.page.evaluate(async t => { await HOST.store.importText(t).catch(() => HOST.store.replaceBook(t, { accept: 0 })); }, fs.readFileSync(f, 'utf8')); await a.page.close();
  await wipe(c2, 1); a = await reopen(c2); await put(a, '#dlg [data-v=file]', f); await a.dlg('y'); await a.dlg('ok'); await a.up();
  assert.deepEqual(await names(a), ['أ', 'ب', 'ج']); assert.equal(await a.page.locator('#strip [data-a=lost]').count(), 0); await c2.close();
});

test('الدفتر كله اتمسح: مايفتحش فاضي من غير سؤال، والرجوع والإلغاء بيسألوا تاني', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE); let a = await app(c, s.url); await merchant(a, 'أ'); await merchant(a, 'ب');
  const f = await file(a, 'loss2.json'); await a.page.close(); await wipe(c, 'all');
  a = await reopen(c); assert.match(await a.page.locator('#dlg').innerText(), /غير موجود على الهاتف[\s\S]*حركتين/);
  await put(a, '#dlg [data-v=file]', f); await a.dlg(null); // لغى الاسترجاع
  assert.match(await a.page.locator('#dlg').innerText(), /غير موجود على الهاتف/);
  await put(a, '#dlg [data-v=file]', f); await a.dlg('y'); await a.dlg('ok'); await a.up();
  assert.deepEqual(await names(a), ['أ', 'ب']); await a.page.close();
  a = await reopen(c); await a.up(); assert.equal(await a.page.locator('#dlg button').count(), 0); await c.close();
});

test('مشاركة النسخة: العدّاد بيتصفّر بعد «نعم» بس', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url); await merchant(a, 'أ');
  await a.page.evaluate(() => { navigator.canShare = () => true; navigator.share = async () => {}; });
  const since = () => a.page.evaluate(() => HOST.backup().since), go = async v => { a.page.evaluate(() => { HOST.backupNow(); }); await a.dlg('share'); await a.page.locator('#dlg h2', { hasText: 'هل وصل' }).waitFor(); await a.dlg(v); await a.page.waitForTimeout(150); };
  const was = await since(); assert.ok(was > 0); await go(null); assert.equal(await since(), was); await go('y'); assert.equal(await since(), 0); await c.close();
});

test('التخزين قفل الاتصال أو رفض: رسالة عربي، ومافيش حركة نصها، والحفظ يرجع من غير فتح جديد', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url); await merchant(a, 'أ');
  const got = await a.page.evaluate(async () => {
    const P = IDBDatabase.prototype, real = P.transaction, out = [], add = async n => { try { await HOST.run([{ op: 'setEntity', input: { entityId: n, kind: 'merchant', name: n } }]); return 'ok'; } catch (e) { return [e.code, e.message]; } };
    P.transaction = function () { this.close(); return real.apply(this, arguments); }; out.push(await add('ب')); // قافل على طول، حتى بعد الفتح من جديد
    P.transaction = real; out.push(await add('ج'));
    P.transaction = function () { P.transaction = real; this.close(); return real.apply(this, arguments); }; out.push(await add('د')); // قفل مرة، والحفظة نفسها بتكمل
    const put = IDBObjectStore.prototype.add; IDBObjectStore.prototype.add = () => { throw new DOMException('full', 'QuotaExceededError'); }; out.push(await add('ه')); IDBObjectStore.prototype.add = put;
    out.push(await add('و')); return out;
  });
  assert.equal(got[0][0], 'WRITE'); assert.match(got[0][1], /مساحة الهاتف/); assert.equal(got[3][0], 'SPACE'); assert.match(got[3][1], /[\u0600-\u06ff]/);
  assert.deepEqual([got[1], got[2], got[4]], ['ok', 'ok', 'ok']); assert.deepEqual(await names(a), ['أ', 'ج', 'د', 'و']);
  await a.page.reload(); await a.up(); assert.deepEqual(await names(a), ['أ', 'ج', 'د', 'و']); assert.equal(await a.page.evaluate(async () => { await HOST.store.checking; return HOST.store.health.ok; }), true); await c.close();
});
