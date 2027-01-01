// بيانات المبيع والعميل: الكتابة، واختيار الرقم من الهاتف (تطبيق أندرويد وكروم)، وملف Excel. الأسامي والأرقام متخيّلة
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
// kind: apk تطبيق أندرويد · chrome متصفح فيه اختيار جهات الاتصال · '' متصفح من غيره. الاختيار الجاي في window.chosen
const phone = async kind => {
  const c = await b.newContext(PHONE);
  await c.addInitScript(kind => {
    if (window !== top) return;
    window.files = [];
    if (kind === 'apk') {
      const say = (id, v) => setTimeout(() => window.fromApp(id, v), 20);
      window.ShaderNative = { version: () => '0.1.16', share: (id, name, type, d) => { window.files.push([name, type, d]); say(id, 'ok'); }, save: (id, name, type, d) => { window.files.push([name, type, d]); say(id, 'ok'); }, open() {}, quietDone() {}, widgets() {}, newest: id => say(id, ''), take: () => '', contact: id => say(id, window.chosen) };
    }
    if (kind === 'chrome') { window.ContactsManager = class {}; Object.defineProperty(navigator, 'contacts', { value: { select: async () => window.chosen } }); }
  }, kind);
  return c;
};
const names = async (a, k) => { await a.f.evaluate(k => APP.run('list', k), k); };
const fill = async (a, k, v) => { await a.f.locator(`.ed [data-k="${k}"]`).fill(v); };
const ent = (a, name, kind) => a.page.evaluate(([name, kind]) => { const e = [...HOST.book.state.idx.entities.values()].find(e => e.name === name && e.kind === kind); return e && JSON.parse(JSON.stringify({ phone: e.phone, manager: e.manager, name: e.name })); }, [name, kind]);
const farmOf = (a, name) => a.page.evaluate(name => { const E = [...HOST.book.state.idx.entities.values()], c = E.find(e => e.kind === 'client' && e.name === name); return E.filter(e => e.kind === 'farm' && e.clientId === c.entityId).map(e => [e.name, !!e.isDefault]); }, name);
const choose = (a, v) => a.page.evaluate(v => { window.chosen = v; }, v);

test('مبيع وعميل بالكتابة: الاسم والمسئول والرقم والمزرعة، والتعديل والمسح، والرقم الغلط بيتقال', { timeout: 60000 }, async () => {
  const c = await phone(''), a = await app(c, s.url);
  await names(a, 'merch'); await a.act('ed', 'merch|');
  assert.equal(await a.f.locator('[data-a=pk]').count(), 0, 'مافيش اختيار من الهاتف هنا، والكتابة شغّالة');
  await fill(a, 'name', 'مبيع ألف'); await fill(a, 'mg', 'مسئول ألف'); await fill(a, 'ph', 'كلام'); await a.act('eds');
  assert.match(await a.f.locator('.ed .wn').innerText(), /رقم الهاتف/);
  await fill(a, 'ph', '٠١٠ ٠٠٠٠-٠٠٠١'); await a.act('eds');
  assert.deepEqual(await ent(a, 'مبيع ألف', 'merchant'), { name: 'مبيع ألف', manager: 'مسئول ألف', phone: '01000000001' });
  assert.match(await a.f.locator('#lrows').innerText(), /مسئول ألف · 01000000001/);
  await a.tap('#lrows [data-a=ed]'); assert.equal(await a.f.locator('.ed [data-k=mg]').inputValue(), 'مسئول ألف');
  await fill(a, 'mg', ''); await a.act('eds'); assert.deepEqual(await ent(a, 'مبيع ألف', 'merchant'), { name: 'مبيع ألف', phone: '01000000001' });

  await names(a, 'client'); await a.act('ed', 'client|'); await fill(a, 'name', 'عميل ألف'); await fill(a, 'ph', '01000000002'); await a.act('eds');
  assert.equal((await ent(a, 'عميل ألف', 'client')).phone, '01000000002'); assert.deepEqual(await farmOf(a, 'عميل ألف'), [['عميل ألف', true]], 'المزرعة الواحدة باسمه');
  await a.act('ed', 'client|'); await fill(a, 'name', 'عميل باء'); await fill(a, 'F0', 'مزرعة باء'); await a.act('eds');
  assert.deepEqual(await farmOf(a, 'عميل باء'), [['مزرعة باء', true]]); assert.equal((await ent(a, 'عميل باء', 'client')).phone, undefined, 'الرقم اختياري');
  assert.deepEqual(a.errors, []); await c.close();
});

test('عميل جديد من جوه الفاتورة: الرقم والمزرعة ظاهرين، والحفظ بالاسم لوحده بيكمّل', { timeout: 60000 }, async () => {
  const c = await phone(''), a = await app(c, s.url);
  await a.f.evaluate(() => { APP.run('go', 'sale'); }); await a.f.evaluate(() => APP.run('add', 'client|a'));
  for (const k of ['ph', 'F0']) assert.equal(await a.f.locator(`.ed [data-k=${k}]`).count(), 1, k);
  await fill(a, 'name', 'عميل سريع'); await a.act('eds');
  assert.deepEqual(await farmOf(a, 'عميل سريع'), [['عميل سريع', true]]); assert.deepEqual(a.errors, []); await c.close();
});

test('إضافة عدة أسماء: الرقم والمسئول، ورقم على عميل قديم مابيغيّرش اسم مزرعته', { timeout: 60000 }, async () => {
  const c = await phone(''), a = await app(c, s.url), put = (i, f, v) => a.f.locator(`[data-b="${i}|${f}"]`).fill(v);
  await a.run('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل قديم', farmId: 'f1', farmName: 'مزرعة قديمة' });
  await a.f.evaluate(() => APP.run('blk', 'client'));
  assert.equal(await a.f.locator('[data-b="0|fn"]').inputValue(), 'مزرعة قديمة');
  await put(0, 'ph', '01000000003'); await put(1, 'name', 'عميل جديد'); await a.quiet();
  assert.equal(await a.f.locator('[data-b="0|ph"]').inputValue(), '01000000003', 'الرقم من غير فواصل آلاف');
  await put(1, 'fn', 'مزرعة جديدة'); await put(1, 'ph', '01000000004'); await put(2, 'name', ''); await a.quiet(); await a.page.waitForTimeout(100);
  assert.equal((await ent(a, 'عميل قديم', 'client')).phone, '01000000003'); assert.deepEqual(await farmOf(a, 'عميل قديم'), [['مزرعة قديمة', true]]);
  assert.equal((await ent(a, 'عميل جديد', 'client')).phone, '01000000004'); assert.deepEqual(await farmOf(a, 'عميل جديد'), [['مزرعة جديدة', true]]);
  await a.f.evaluate(() => APP.run('blk', 'merch')); await put(0, 'name', 'مبيع سطر'); await put(0, 'mg', 'مسئول سطر'); await put(0, 'ph', '01000000005'); await put(1, 'name', ''); await a.quiet(); await a.page.waitForTimeout(100);
  assert.deepEqual(await ent(a, 'مبيع سطر', 'merchant'), { name: 'مبيع سطر', manager: 'مسئول سطر', phone: '01000000005' });
  assert.deepEqual(a.errors, []); await c.close();
});

for (const kind of ['apk', 'chrome']) test('اختيار الرقم من الهاتف: ' + kind, { timeout: 60000 }, async () => {
  const one = (name, phone) => kind === 'apk' ? JSON.stringify({ name, phone }) : [{ name: [name], tel: [phone] }], none = kind === 'apk' ? '' : [];
  const c = await phone(kind), a = await app(c, s.url), val = k => a.f.locator(`.ed [data-k=${k}]`).inputValue(), wait = (k, v) => a.f.waitForFunction(([k, v]) => document.querySelector(`.ed [data-k=${k}]`)?.value === v, [k, v], { timeout: 4000 });
  await names(a, 'merch'); await a.act('ed', 'merch|'); await fill(a, 'name', 'مبيع هاء');
  await choose(a, one('مسئول من الهاتف', '+20 100 000 0006')); await a.act('pk'); await wait('ph', '01000000006');
  assert.deepEqual([await val('name'), await val('mg')], ['مبيع هاء', 'مسئول من الهاتف']);
  await fill(a, 'mg', 'اسم كتبته'); await choose(a, one('حد تاني', '01000000007')); await a.act('pk'); await wait('ph', '01000000007'); assert.equal(await val('mg'), 'اسم كتبته', 'المكتوب مابيتغيّرش');
  await choose(a, none); await a.act('pk'); await a.page.waitForTimeout(150); assert.equal(await val('ph'), '01000000007', 'إلغاء الاختيار مابيمسحش');
  await a.act('eds'); assert.deepEqual(await ent(a, 'مبيع هاء', 'merchant'), { name: 'مبيع هاء', manager: 'اسم كتبته', phone: '01000000007' });
  await names(a, 'client'); await a.act('ed', 'client|'); await choose(a, one('عميل من الهاتف', '01000000008')); await a.act('pk'); await wait('name', 'عميل من الهاتف'); await a.act('eds');
  assert.equal((await ent(a, 'عميل من الهاتف', 'client')).phone, '01000000008');
  await a.f.evaluate(() => APP.run('blk', 'merch')); await choose(a, one('مسئول واو', '01000000009')); await a.f.locator('[data-b="1|name"]').fill('مبيع واو'); await a.act('pk', '1'); await a.f.waitForFunction(() => document.querySelector('[data-b="1|ph"]').value === '01000000009', null, { timeout: 4000 }); await a.quiet();
  assert.deepEqual(await ent(a, 'مبيع واو', 'merchant'), { name: 'مبيع واو', manager: 'مسئول واو', phone: '01000000009' });
  assert.deepEqual(a.errors, []); await c.close();
});
test('كروم: جهة اتصال بأكتر من رقم بتسأل أنهي واحد', { timeout: 60000 }, async () => {
  const c = await phone('chrome'), a = await app(c, s.url);
  await names(a, 'merch'); await a.act('ed', 'merch|'); await choose(a, [{ name: ['مسئول'], tel: ['01000000001', '01000000002'] }]); await a.f.locator('[data-a=pk]').click(); await a.dlg('1');
  await a.f.waitForFunction(() => document.querySelector('.ed [data-k=ph]')?.value === '01000000002', null, { timeout: 4000 }); await c.close();
});

test('ملف Excel بالعملاء: من غير نت، بالصفر اللي في الأول، ومن تطبيق أندرويد', { timeout: 60000 }, async () => {
  const c = await phone('apk'), a = await app(c, s.url);
  await a.run('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل ألف', phone: '01000000001' }); await a.run('setEntity', { entityId: 'c2', kind: 'client', name: 'عميل باء', farmName: 'مزرعة باء' });
  await c.setOffline(true); await names(a, 'client'); await a.f.locator('[data-a=xl]').click(); await a.dlg('save'); await a.page.waitForFunction(() => window.files.length);
  const [name, type, data] = (await a.page.evaluate(() => window.files))[0]; assert.match(name, /^عملاء-\d{4}-\d\d-\d\d\.xlsx$/); assert.equal(type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const f = dir + '/x.xlsx'; fs.writeFileSync(f, Buffer.from(data, 'base64')); const x = execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString();
  assert.deepEqual([...x.matchAll(/<t[^>]*>([^<]*)</g)].map(m => m[1]), ['اسم العميل', 'رقم الهاتف', 'المزرعة الرئيسية', 'عميل ألف', '01000000001', 'عميل ألف', 'عميل باء', 'مزرعة باء']);
  assert.deepEqual(a.errors, []); await c.close();
});
