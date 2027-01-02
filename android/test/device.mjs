// تجربة التطبيق على أندرويد (وهمي أو موبايل متوصّل): node device.mjs <debug.apk> <مجلد الصور> [release.apk] [debug النسخ اللي ممكن تكون مع صاحب الشغل]
// البرنامج نفسه متجرّب في test/browser. هنا اللي أندرويد بيعمله: الفتح، والرجوع، والملفات، والمشاركة، والودجت، والنسخ وهو مقفول.
import { _android } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const [apk, shots, release, ...owned] = process.argv.slice(2), PKG = 'io.github.bhendam.shader', HOME = 'https://bhendam.github.io/Abo-zaghlol/';
fs.mkdirSync(shots, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28, timeout: 90000 }), sh = (...a) => adb('shell', ...a).toString().trim();
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const until = async (f, what, n = 40) => { for (let i = 0; i < n; i++) { const v = await f(); if (v) return v; await sleep(500); } throw new Error('مااتحققش: ' + what); };
let k = 0; const shot = n => fs.writeFileSync(path.join(shots, `${String(++k).padStart(2, '0')}-${n}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
const front = () => sh('dumpsys', 'activity', 'activities').match(/(?:topResumedActivity|ResumedActivity)[=:].*?\s(\S+\/\S+)/)?.[1] || '';
// شاشة أندرويد نفسها: كل عنصر بكلامه ومكانه
const screen = () => { let xml; try { sh('rm', '-f', '/sdcard/w.xml'); sh('timeout', '20', 'uiautomator', 'dump', '/sdcard/w.xml'); xml = sh('cat', '/sdcard/w.xml'); } catch { return []; } return [...xml.matchAll(/<node [^>]*>/g)].map(([t]) => { const g = n => (t.match(new RegExp(`${n}="([^"]*)"`)) || [])[1] || '', b = g('bounds').match(/\d+/g)?.map(Number) || [0, 0, 0, 0]; return { text: g('text'), desc: g('content-desc'), id: g('resource-id'), pkg: g('package'), x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1, b }; }); };
const see = (re, what) => until(() => screen().find(n => re.test(n.text) || re.test(n.desc)), what || String(re), 20);
const tap = n => sh('input', 'tap', n.x, n.y);
// صفحات الشاشة الرئيسية: يدوّر فيها على كلمة
const page_ = async re => { for (const dir of [0, 1, 1, 1, -1, -1, -1, -1]) { if (dir) { sh('input', 'swipe', dir > 0 ? 950 : 130, 1500, dir > 0 ? 130 : 950, 1500, 150); await sleep(1500); } const n = screen().find(n => re.test(n.text)); if (n) return n; } return null; };
const key = c => sh('input', 'keyevent', c);

let dev, page;
async function attach() {
  assert.ok(await until(() => sh('pidof', PKG, '||', 'true'), 'التطبيق شغّال')); await dev?.close().catch(() => {});
  [dev] = await _android.devices(); dev.setDefaultTimeout(30000);
  // أول محاولة ممكن تمسك صفحة العملية اللي اتقفلت
  const get = () => dev.webView({ pkg: PKG }, { timeout: 15000 }); page = await (await get().catch(async () => { await dev.close(); [dev] = await _android.devices(); return get(); })).page();
  await page.waitForFunction(() => window.HOST && !document.getElementById('splash') && document.querySelector('iframe.on'), null, { timeout: 60000 });
  return page;
}
// أندرويد قفل التطبيق عشان الذاكرة: غير «فرض الإيقاف»، اللي بيوقف الودجت والنسخ لحد ما يتفتح
const die = async () => { const p = sh('pidof', PKG, '||', 'true'); if (p) sh('su', '0', 'kill', '-9', p); await sleep(1500); };
const start = async () => { sh('am', 'start', '-W', '-n', PKG + '/.MainActivity'); return attach(); };
const run = (op, input) => page.evaluate(async ([op, input]) => { const t = HOST.book.begin().add([{ op, input }]); await HOST.book.commit(t, { from: 'test' }); }, [op, input]);
// كلام الورقة المفتوحة، ومعاه المكتوب في الخانات: اسم الجهة جوه خانة البحث
const said = f => f.locator('.ov').evaluate(o => o.innerText + '\n' + [...o.querySelectorAll('input')].map(i => i.value).join('\n'));
const count = () => page.evaluate(() => HOST.store.ledger.length);

// الجهاز الوهمي البطيء بيطلّع «Pixel Launcher isn't responding» فوق كل حاجة وتاخد الضغطات. بنقفل بتاعة أندرويد بس، ولو على الشادر نفسه تبقى غلطة
const calm = async () => { for (let i = 0; i < 6; i++) { const s = screen(), m = s.find(n => /isn.t responding|keeps stopping/i.test(n.text)); if (!m) return; assert.ok(!/شادر|shader/i.test(m.text), m.text); console.log('أندرويد:', m.text); const w = s.find(n => /^(Wait|Close app)$/i.test(n.text)); if (w) tap(w); await sleep(4000); } };
const results = []; let bad = 0;
setTimeout(() => { console.log('التجربة وقفت. اللي خلص:\n' + results.join('\n')); process.exit(2); }, 18 * 60e3).unref();
const test = async (name, f) => { const t = Date.now(); try { await calm(); await f(); results.push(`ok   ${name} (${Date.now() - t}ms)`); } catch (e) { bad++; results.push(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 6).join('\n     ')}`); try { shot('FAIL'); } catch { /* الصورة مش مهمة */ } } console.log(results.at(-1)); fs.writeFileSync(path.join(shots, 'results.txt'), results.join('\n') + '\n'); };

adb('install', '-r', apk);
await test('أول فتح: فاضي، ومن غير نت، وعلى عنوانه', async () => {
  sh('svc', 'wifi', 'disable'); sh('svc', 'data', 'disable'); await sleep(2000);
  await start(); assert.equal(page.url(), HOME); assert.equal(await count(), 0); await sleep(500); shot('first');
  assert.equal(await page.evaluate(() => fetch('https://example.com/').then(r => r.status)).catch(() => 'blocked') === 200, false);
  sh('svc', 'wifi', 'enable'); sh('svc', 'data', 'enable'); console.log('webview', await page.evaluate(() => navigator.userAgent));
});
await test('التسجيل يفضل بعد فرض الإيقاف', async () => {
  for (const [entityId, kind, name, x] of [['c', 'client', 'عميل تجربة'], ['f', 'farm', 'مزرعة تجربة', { clientId: 'c' }], ['m1', 'merchant', 'مبيع الأول'], ['m2', 'merchant', 'مبيع التاني'], ['m3', 'merchant', 'مبيع التالت'], ['t', 'feed_type', 'علف 25%']]) await run('setEntity', { entityId, kind, name, ...x });
  for (const [entityId, amount] of [['m1', 1250000], ['m2', 300050], ['m3', 780000]]) await run('openCash', { entityId, amount, date: '2026-11-01' });
  for (const [kg, date, x] of [[2500, '2026-12-20'], [4000, '2026-12-22', { farmId: 'f' }]]) await run('feedOrder', { clientId: 'c', feedTypeId: 't', kg, date, ...x });
  const n = await count(); sh('am', 'force-stop', PKG); await start(); assert.equal(await count(), n); await sleep(500); shot('home');
});
await test('التثبيت فوق القديم بيسيب الدفتر', async () => { const n = await count(); adb('install', '-r', apk); await sleep(4000); await start(); assert.equal(await count(), n); });
await test('زرار الرجوع: يقفل المفتوح، ومن الرئيسية يخرج من غير ما يتقفل', async () => {
  await page.evaluate(() => HOST.show('feed')); key(4); await page.waitForFunction(() => document.querySelector('iframe.on').src.endsWith('screens.html')); assert.match(front(), /shader/);
  key(4); await until(() => !/shader/.test(front()), 'خرج'); await start();
});
await test('الكيبورد مابيغطيش خانة المبلغ', async () => {
  await page.evaluate(() => HOST.api('screens').open('go', 'coll|a|m1', '')); const f = page.frames().find(x => x.url().includes('screens.html')), i = f.locator('.ov [data-n=n]').first();
  const b0 = await page.evaluate(() => innerHeight), b = await i.boundingBox(), dpr = await page.evaluate(() => devicePixelRatio), top = screen().find(n => n.pkg === PKG && n.b[1] > 0)?.b[1] || 0;
  sh('input', 'tap', Math.round((b.x + b.width / 2) * dpr), Math.round((b.y + b.height / 2) * dpr) + top); await sleep(2500); shot('keyboard');
  const h = await page.evaluate(() => innerHeight), c = await i.boundingBox(); console.log('height', b0, '->', h, 'field', c);
  assert.ok(h < b0 - 100, 'الشاشة ماصغرتش مع الكيبورد'); assert.ok(c.y + c.height <= h);
  key(4); await sleep(800); await page.evaluate(() => HOST.back());
});
await test('المشاركة: القايمة بتفتح، والرجوع منها مش «اتبعت»', async () => {
  const p = page.evaluate(() => HOST.shareFile(new File(['%PDF-1.4 test'], 'كشف مبيع.pdf', { type: 'application/pdf' })));
  await until(() => /chooser|resolver/i.test(front()), 'قايمة المشاركة'); await sleep(1500); shot('share'); key(4); assert.equal(await p, 'off');
});
await test('التنزيل: الملف في التنزيلات كامل، ثم يتقري من اختيار ملف', async () => {
  const text = await page.evaluate(async () => { const t = HOST.store.ledger.length + ' ' + 'س'.repeat(300000); window.wrote = await HOST.download(new File([t], 'shader-test.txt', { type: 'text/plain' })); return t; });
  assert.equal(await page.evaluate(() => window.wrote), 'ok');
  assert.equal(execFileSync('adb', ['exec-out', 'cat', '/sdcard/Download/shader-test.txt'], { maxBuffer: 1 << 28 }).toString(), text);
  await page.evaluate(() => { const i = document.querySelector('#file'); i.value = ''; window.got = null; i.onchange = async () => { window.got = await i.files[0].text(); }; i.oncancel = () => { window.got = 'cancel'; }; });
  const pick = async () => { await page.evaluate(() => { const b = document.createElement('button'); b.id = 'pk'; b.onclick = () => document.querySelector('#file').click(); document.body.append(b); }); await page.locator('#pk').evaluate(b => b.click()); };
  await pick(); await until(() => /documentsui/i.test(front()), 'اختيار ملف'); await sleep(1500); shot('picker'); key(4);
  assert.equal(await until(() => page.evaluate(() => window.got), 'إلغاء الاختيار'), 'cancel');
  await page.evaluate(() => { window.got = null; }); await page.locator('#pk').evaluate(b => b.click()); await until(() => /documentsui/i.test(front()), 'اختيار ملف'); await sleep(1500);
  let f = screen().find(n => /shader-test/.test(n.text)); if (!f) { const m = screen().find(n => /roots|القائمة|Show roots/i.test(n.desc)); if (m) { tap(m); await sleep(800); tap(await see(/^(Downloads|التنزيلات|عمليات التنزيل)$/)); } f = await see(/shader-test/); }
  tap(f); assert.equal(await until(() => page.evaluate(() => window.got), 'الملف المختار'), text);
});
await test('جهات الاتصال: الرقم المختار بس، من غير إذن قراية الأسامي، والرجوع من غير اختيار', async () => {
  assert.doesNotMatch(sh('dumpsys', 'package', PKG), /READ_CONTACTS/);
  const put = (uri, ...b) => sh('content', 'insert', '--uri', 'content://com.android.contacts/' + uri, ...b.flatMap(x => ['--bind', x]));
  put('raw_contacts', 'account_type:n:', 'account_name:n:'); const id = sh('content', 'query', '--uri', 'content://com.android.contacts/raw_contacts', '--projection', '_id').match(/_id=(\d+)/g).at(-1).slice(4);
  put('data', 'raw_contact_id:i:' + id, 'mimetype:s:vnd.android.cursor.item/name', 'data1:s:Shader-Test'); put('data', 'raw_contact_id:i:' + id, 'mimetype:s:vnd.android.cursor.item/phone_v2', 'data1:s:01000000006', 'data2:i:2');
  assert.equal(await page.evaluate(() => HOST.canPick), true);
  const open = async () => { await page.evaluate(() => { window.who = 'wait'; HOST.pickContact().then(v => { window.who = v; }); }); await until(() => front() && !/shader/.test(front()), 'شاشة الأسامي'); await sleep(2500); }, got = () => until(() => page.evaluate(() => window.who === 'wait' ? '' : JSON.stringify(window.who)), 'الرد');
  // على أندرويد 16، أول مرة بس: لو تطبيق جهات الاتصال نفسه لسه ماخدش إذنه، بيطلبه ويفتح قايمة جديدة ردّها مابيوصلش لحد. فأول مرة ممكن ترجع فاضية، والتانية لازم تنجح
  await open(); tap(await see(/Shader-Test/, 'الاسم في القايمة')); const first = JSON.parse(await got()); if (first) assert.equal(first.phone, '01000000006'); else console.log('أول اختيار رجع فاضي: تطبيق جهات الاتصال كان من غير إذن');
  await open(); shot('contacts'); tap(await see(/Shader-Test/, 'الاسم في القايمة')); assert.deepEqual(JSON.parse(await got()), { name: 'Shader-Test', phone: '01000000006' });
  await open(); for (let i = 0; i < 3 && !/shader/.test(front()); i++) { key(4); await sleep(1200); } assert.equal(await got(), 'null');
});
await test('النسخ في الحافظة', async () => {
  await page.evaluate(() => { const b = document.querySelector('#pk'); b.onclick = () => navigator.clipboard.writeText('x').then(() => { window.clip = 'ok'; }, e => { window.clip = e.message; }); b.style.cssText = 'position:fixed;inset:0;z-index:99'; });
  sh('input', 'tap', 500, 1200); assert.equal(await until(() => page.evaluate(() => window.clip), 'الحافظة'), 'ok'); await page.evaluate(() => document.querySelector('#pk').remove()); });
await test('الودجتين: بيتضافوا، ونفس الأرقام، والتحصيل بيفتح على المبيع ويحدّثهم', async () => {
  for (const w of ['buyers', 'orders']) { await page.evaluate(w => { HOST.pin(w); }, w); const b = await see(/^(Add to home screen|Add automatically|إضافة إلى الشاشة الرئيسية|إضافة تلقائيًا|إضافة تلقائية)$/i, 'إضافة الودجت'); if (w === 'buyers') shot('pin'); tap(b); await sleep(1500); }
  key(3); await sleep(2500); shot('widgets');
  assert.ok(await page_(/^مزرعة تجربة · علف 25% · 22\/12$/), 'سطر الطلب مش ظاهر'); assert.ok(screen().some(n => n.text === 'الحساب الشخصي · علف 25% · 20/12'), 'الطلب القديم على الحساب الشخصي'); assert.ok(screen().some(n => n.text === '6.5 طن')); shot('orders');
  assert.ok(await page_(/^مبيع الأول$/), 'سطر المبيع مش ظاهر'); shot('buyers'); const s = screen();
  const row = s.find(n => n.text === 'مبيع الأول'); assert.ok(row, 'سطر المبيع مش ظاهر'); assert.ok(s.some(n => n.text === '12,500')); assert.ok(s.some(n => n.text === '23,300.5'), 'الإجمالي');
  tap(s.filter(n => n.text === 'تحصيل').sort((a, b) => Math.abs(a.y - row.y) - Math.abs(b.y - row.y))[0]);
  await until(() => /shader/.test(front()), 'التطبيق اتفتح'); await attach(); const f = () => page.frames().find(x => x.url().includes('screens.html')); await f().locator('.ov').waitFor(); assert.match(await said(f()), /مبيع الأول/); await sleep(500); shot('collect');
  await f().locator('.ov [data-n=n]').first().fill('2500'); await sleep(600); await f().locator('[data-a=save]:not([disabled])').first().click(); await sleep(800);
  assert.equal(await page.evaluate(() => HOST.book.state.cash.get('m1')), 1000000); key(3); await sleep(2000);
  assert.ok(await page_(/^10,000$/), 'الودجت بعد التحصيل'); shot('buyers-after'); assert.ok(await see(/^20,800\.5$/, 'الإجمالي بعد التحصيل'));
  // والتطبيق مقفول خالص
  await die(); key(3); await sleep(1000); const r2 = await page_(/^مبيع التاني$/), s2 = screen(); assert.ok(r2, 'الودجت بعد قفل التطبيق'); shot('killed');
  tap(s2.filter(n => n.text === 'تحصيل').sort((a, b) => Math.abs(a.y - r2.y) - Math.abs(b.y - r2.y))[0]); await until(() => /shader/.test(front()), 'فتح من مقفول'); await attach(); await f().locator('.ov').waitFor(); assert.match(await said(f()), /مبيع التاني/);
});
// ألوان خلفية الموبايل بتتغيّر، والودجت يتلوّن معاها لوحده. الصور للعين، والتجربة إن مافيش سطر اختفى
await test('الودجتين بألوان الموبايل، فاتح وغامق', async () => {
  await start(); for (const [entityId, name, amount] of [['m4', 'مبيع الرابع', 465000], ['m5', 'مبيع الخامس', -120000]]) { await run('setEntity', { entityId, kind: 'merchant', name }); await run('openCash', { entityId, amount, date: await page.evaluate(() => new Date().toLocaleDateString('en-CA')) }); }
  await run('setEntity', { entityId: 'c9', kind: 'client', name: 'عميل تاني' }); await run('feedOrder', { clientId: 'c9', feedTypeId: 't', kg: 1500, date: '2026-12-24' }); await sleep(1000); key(3); await sleep(1000);
  const paint = async (c, dark) => { sh('settings', 'put', 'secure', 'theme_customization_overlay_packages', `'${JSON.stringify({ 'android.theme.customization.system_palette': c, 'android.theme.customization.accent_color': c, 'android.theme.customization.color_source': 'preset', 'android.theme.customization.theme_style': 'TONAL_SPOT' })}'`); sh('cmd', 'uimode', 'night', dark ? 'yes' : 'no'); await sleep(5000); };
  for (const [n, c] of [['teal', '00696D'], ['plum', '8E4585'], ['amber', 'B5651D']]) for (const dark of [false, true]) {
    await paint(c, dark); assert.ok(await page_(/^مبيع الأول$/), 'المبايع ' + n); await sleep(400); shot(`look-buyers-${n}-${dark ? 'dark' : 'light'}`); assert.ok(screen().some(x => /^متأخر/.test(x.text)));
    assert.ok(await page_(/^عميل تاني$/), 'الطلبات ' + n); await sleep(400); shot(`look-orders-${n}-${dark ? 'dark' : 'light'}`);
  }
  sh('settings', 'delete', 'secure', 'theme_customization_overlay_packages'); sh('cmd', 'uimode', 'night', 'no'); await sleep(3000); await start();
});
await test('الربط: صفحة كروم بتسلّم الرد للتطبيق', async () => {
  await start(); sh('am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'shader://oauth?state=apk.zz&code=1'"); await sleep(2500); await attach(); assert.equal(page.url(), HOME); assert.equal(await page.locator('#dlg:not([hidden])').count(), 0);
  const docs = path.resolve(import.meta.dirname, '../../docs'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png' };
  const srv = http.createServer((q, r) => { const f = path.join(docs, new URL(q.url, 'http://x').pathname.replace('/Abo-zaghlol/', '/').replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/json' }); r.end(fs.readFileSync(f)); }).listen(8123);
  try {
    adb('reverse', 'tcp:8123', 'tcp:8123'); sh("echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"); sh('am', 'set-debug-app', '--persistent', 'com.android.chrome');
    await page.evaluate(() => { window.before = 1; });
    sh('am', 'start', '-a', 'android.intent.action.VIEW', '-p', 'com.android.chrome', '-d', "'http://localhost:8123/Abo-zaghlol/?state=apk.zz&code=1'"); await sleep(5000);
    const skip = screen().find(n => /without an account|بدون حساب|Accept|No thanks|Got it/i.test(n.text)); if (skip) { tap(skip); await sleep(3000); }
    shot('chrome'); tap(await see(/^فتح تطبيق الشادر$/)); await until(() => /shader/.test(front()), 'الرجوع للتطبيق'); await sleep(2500); await attach(); assert.equal(await page.evaluate(() => window.before), undefined);
  } finally { srv.closeAllConnections(); srv.close(); }
});
await test('النسخ والتطبيق مقفول: بيشتغل ويوصل لجوجل الحقيقية', async () => {
  // ربط وهمي: جوجل لازم ترفضه، وده بيثبت إن الكود اشتغل في الضل والطلب وصل والرد اتقرا
  await page.evaluate(() => { localStorage.setItem('shader-drive', JSON.stringify({ id: 'none.apps.googleusercontent.com', secret: 'none', refresh: 'none', linkedAt: Date.now() })); }); await sleep(1500);
  key(3); await sleep(1500); await die(); adb('logcat', '-c');
  console.log(sh('cmd', 'jobscheduler', 'run', '-f', PKG, '1')); await until(() => /quiet end/.test(adb('logcat', '-d', '-s', 'shader').toString()), 'الشغل خلص', 80);
  assert.doesNotMatch(front(), /shader/); await start(); const d = await page.evaluate(() => JSON.parse(localStorage.getItem('shader-drive'))); console.log('drive', JSON.stringify(d)); assert.equal(d.err?.code, 'CLIENT'); await sleep(500); shot('drive-refused'); await page.evaluate(() => localStorage.removeItem('shader-drive'));
});
await test('مسح كل البيانات: بيفتح فاضي، والربط زي ما هو، والودجت بيفضى', async () => {
  await page.evaluate(() => { localStorage.setItem('shader-drive', JSON.stringify({ id: 'none.apps.googleusercontent.com', secret: 'none', refresh: 'none', linkedAt: Date.now() })); HOST.wipe(); });
  await page.locator('#dlg [data-v=y]').click(); await page.locator('#dlg .nd input').fill('مسح'); await page.locator('#dlg [data-v=y]').click();
  await page.locator('#dlg h2', { hasText: 'تم المسح' }).waitFor(); shot('wiped'); assert.equal(await count(), 0); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('shader-drive')).refresh), 'none');
  key(3); await sleep(1000); assert.ok(await page_(/^لا توجد مديونية$/), 'الودجت لسه فيه أسامي');
});
// النسخة اللي على موبايل صاحب الشغل، وفوقها الجديدة: الدفتر والأرصدة والطلبات زي ما هم، والبرنامج نفسه اتغيّر
for (const old of owned) await test('التحديث فوق النسخة اللي مع صاحب الشغل: ' + path.basename(old, '.apk'), async () => {
  await dev?.close().catch(() => {}); dev = null; adb('uninstall', PKG); adb('install', old); await start();
  for (const [entityId, kind, name, x] of [['c', 'client', 'عميل تجربة'], ['f', 'farm', 'مزرعة تجربة', { clientId: 'c' }], ['f2', 'farm', 'مزرعة تانية', { clientId: 'c' }], ['m1', 'merchant', 'مبيع الأول'], ['t', 'feed_type', 'علف 25%']]) await run('setEntity', { entityId, kind, name, ...x });
  await run('openCash', { entityId: 'm1', amount: 1250000, date: '2026-11-01' }); await run('feedOrder', { clientId: 'c', feedTypeId: 't', kg: 2500, date: '2026-12-20' });
  await page.evaluate(() => { localStorage.setItem('shader-drive', JSON.stringify({ id: 'none', secret: 'none', refresh: 'none', linkedAt: 1 })); });
  const look = () => page.evaluate(() => ({ ledger: JSON.stringify(HOST.store.ledger), cash: HOST.book.state.cash.get('m1'), orders: HOST.book.state.feed.orders.map(o => [o.clientId, o.farmId || null, o.left]), drive: JSON.parse(localStorage.getItem('shader-drive')).refresh }));
  const was = await look(); assert.equal(was.cash, 1250000); const v0 = sh('dumpsys', 'package', PKG).match(/versionName=(\S+)/)[1];
  await sleep(8000); // كروم بيكتب localStorage على الجهاز بعد ثواني، والتثبيت بيقفل العملية فورًا
  adb('install', '-r', apk); await sleep(4000); await start(); assert.deepEqual(await look(), was);
  const v = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../app/app.json'))).version, shown = await page.frames().find(x => x.url().includes('screens.html')).locator('body').innerText();
  console.log('التحديث', v0, '->', v); assert.ok(shown.includes('نسخة ' + v), 'البرنامج اللي ظاهر مش الجديد'); await run('feedOrder', { clientId: 'c', farmId: 'f2', feedTypeId: 't', kg: 1000, date: '2026-12-21' }); assert.deepEqual((await look()).orders, [...was.orders, ['c', 'f2', 1000]]); await sleep(500); shot('updated');
});
// النسخة اللي بتتسلّم نفسها (release)، بمفتاح مؤقت. بتتقري من على الشاشة
if (release) await test('نسخة التسليم بتفتح، ومش نسخة تجربة', async () => {
  await dev?.close().catch(() => {}); dev = null; adb('uninstall', PKG); adb('install', release); sh('am', 'start', '-W', '-n', PKG + '/.MainActivity'); await see(/السمك/); await sleep(500); shot('release');
  assert.doesNotMatch(sh('dumpsys', 'package', PKG), /\bDEBUGGABLE\b/);
});
fs.writeFileSync(path.join(shots, 'results.txt'), results.join('\n') + '\n'); fs.writeFileSync(path.join(shots, 'logcat.txt'), adb('logcat', '-d', '-t', '3000'));
await dev?.close().catch(() => {});
console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
