// الحفظ في IndexedDB حقيقي على Chromium. مافيش شاشات في المرحلة 1، فالاختبار بينادي طبقة الحفظ مباشرة.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '../../src');
let server, browser, url;

before(async () => {
  server = http.createServer((q, r) => {
    const f = path.join(root, path.basename(q.url));
    if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><title>t</title>'); }
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(fs.readFileSync(f));
  });
  await new Promise(d => server.listen(0, '127.0.0.1', d));
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

const open = async c => {
  const p = await c.newPage();
  await p.goto(url);
  await p.evaluate(async () => { window.st = await (await import('/store.js')).openStore(); await st.checking;
    window.fileText = async b => new Response(new Blob([b.file]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); });
  return p;
};
const seed = p => p.evaluate(async () => {
  await st.run('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل', farmId: 'f1' });
  await st.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  await st.run('sale', { date: '2026-12-20', farmId: 'f1', merchantId: 'm1', boxes: 0, amount: 100000 }, { openCycle: true });
});
const bal = p => p.evaluate(() => st.state.cash.get('m1') || 0);

test('الحركات تفضل بعد قفل البرنامج وفتحه والسلسلة سليمة', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p); await p.close();
  const q = await open(c);
  assert.equal(await bal(q), 100000);
  assert.equal(await q.evaluate(() => st.health.ok), true);
  await c.close();
});

test('تبويبين: واحد يكتب والتاني قراءة ورقمه محدّث', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const q = await open(c);
  assert.deepEqual([await p.evaluate(() => st.canWrite), await q.evaluate(() => st.canWrite)], [true, false]);
  await p.evaluate(() => st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 40000 }));
  await q.waitForFunction(() => st.state.cash.get('m1') === 60000);
  assert.match(await q.evaluate(() => st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 1 }).then(() => 'اتقبل', e => e.message)), /تبويب/);
  await p.close();
  await q.waitForFunction(() => st.canWrite);
  await q.evaluate(() => st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 10000 }));
  assert.equal(await bal(q), 50000);
  assert.equal(await q.evaluate(async () => (await st.verify()).ok), true);
  await c.close();
});

test('ضغطتين ورا بعض: الاتنين يتسجّلوا بالترتيب والسلسلة سليمة', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  await p.evaluate(() => Promise.all([1, 2, 3].map(() => st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 1000 }))));
  assert.equal(await bal(p), 97000);
  assert.equal(await p.evaluate(async () => (await st.verify()).ok), true);
  await c.close();
});

test('فشل في نص العملية: ولا حركة منها تتكتب', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const r = await p.evaluate(async () => {
    const id = st.ledger.at(-1).id;
    await st.run('settle', { date: '2026-12-20', farmId: 'f1', num: 4, den: 96 });
    const n = st.ledger.length, add = IDBObjectStore.prototype.add; let k = 0;
    IDBObjectStore.prototype.add = function (...a) { if (this.name === 'ledger' && ++k === 2) throw new Error('عطل'); return add.apply(this, a); };
    const err = await st.run('edit', { id, amount: 9000000 }, { acceptNetDelta: 8900000 - 370000 }).then(() => '', e => e.message);
    IDBObjectStore.prototype.add = add;
    await st.reload();
    return { err, k, same: st.ledger.length === n, ok: (await st.verify()).ok };
  });
  assert.deepEqual(r, { err: 'عطل', k: 2, same: true, ok: true });
  await c.close();
});

test('النسخة ماتبقاش «تمّت» غير بعد التأكيد، وترجع على موبايل فاضي', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const out = await p.evaluate(async () => {
    const b = await st.prepareBackup(); const a = st.backup.done;
    await st.confirmBackup(b.token, 'drive');
    return { a, z: st.backup.done, since: st.backup.since, text: await fileText(b) };
  });
  assert.deepEqual([out.a, out.z, out.since], [false, true, 0]);
  const c2 = await browser.newContext(); const q = await open(c2);
  assert.equal(await q.evaluate(t => st.importText(t), out.text), 5);
  assert.equal(await bal(q), 100000);
  const bad = out.text.replace('"amount":100000', '"amount":999');
  assert.match(await q.evaluate(t => st.importText(t).then(() => 'اتقبل', e => e.message), bad), /السلسلة/);
  assert.equal(await bal(q), 100000);
  await c.close(); await c2.close();
});

test('بيانات الشركة واللوجو يفضلوا ويرجعوا مع النسخة', async () => {
  const c = await browser.newContext(); const p = await open(c);
  const logo = 'data:image/png;base64,' + 'A'.repeat(40000);
  await p.evaluate(l => st.run('setCompany', { name: 'شركة متخيّلة', phone: '000', logo: l }), logo);
  const text = await p.evaluate(async () => Array.from((await st.prepareBackup()).file));
  const c2 = await browser.newContext(); const q = await open(c2);
  await q.evaluate(t => st.importText(new Uint8Array(t)), text);
  assert.deepEqual(await q.evaluate(() => st.state.company), { name: 'شركة متخيّلة', phone: '000', logo });
  await c.close(); await c2.close();
});

test('حركة ناقصة تتحفظ وترجع بعد قفل البرنامج، وتتشال مع حفظ الحركة نفسها', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const n = await p.evaluate(() => st.ledger.length);
  const id = await p.evaluate(() => st.saveForm({ op: 'collect', input: { merchantId: 'm1', amount: '' } }));
  await p.evaluate(id => st.saveForm({ id, op: 'collect', input: { merchantId: 'm1', amount: '', note: 'نص' } }), id);
  await p.evaluate(() => st.saveForm({ op: 'box', input: { from: 'm1' } }));
  assert.match(await p.evaluate(() => st.saveForm({ op: 'nope', input: {} }).then(() => 'اتقبل', e => e.message)), /عملية/);
  await p.close();
  const q = await open(c);
  assert.deepEqual(await q.evaluate(() => st.forms.map(f => [f.op, f.input.note])), [['collect', 'نص'], ['box', undefined]]);
  assert.equal(await q.evaluate(() => st.ledger.length), n, 'مش في السجل ولا الأرصدة');
  assert.equal(await q.evaluate(id => st.run('collect', { merchantId: 'm1', amount: 0 }, { formId: id }).then(() => 1, () => st.forms.length), id), 2, 'حفظ مرفوض: الناقصة تفضل');
  await q.evaluate(id => st.run('collect', { merchantId: 'm1', amount: 500 }, { formId: id }), id);
  assert.deepEqual(await q.evaluate(() => [st.forms.length, st.ledger.length]), [1, n + 1]);
  await q.evaluate(() => st.dropForm(st.forms[0].id));
  await q.close();
  const r = await open(c);
  assert.equal(await r.evaluate(() => st.forms.length), 0);
  await c.close();
});

test('معاد النسخة ظاهر من طبقة الحفظ', async () => {
  const c = await browser.newContext(); const p = await open(c);
  assert.equal(await p.evaluate(() => st.backupDue()), false);
  await seed(p);
  assert.equal(await p.evaluate(() => st.backupDue()), true);
  assert.equal(await p.evaluate(() => [...st.buyerAges().values()].every(a => a.recent.owed + a.older.owed === a.balance && a.days === 7)), true);
  assert.deepEqual(await p.evaluate(() => st.alerts().know.items.filter(i => i.kind === 'backup').map(i => i.since)), [await p.evaluate(() => new Set(st.ledger.map(r => r.opId)).size)]);
  await p.evaluate(async () => st.confirmBackup((await st.prepareBackup()).token, 'share'));
  assert.deepEqual(await p.evaluate(() => [st.backupDue(), st.backup.done, st.shared.since]), [true, false, 0], 'المشاركة اليدوية مش نسخة Drive');
  await p.evaluate(async () => { window.slow = await st.prepareBackup(); });
  await p.evaluate(() => st.run('collect', { merchantId: 'm1', amount: 100 }));
  await p.evaluate(async () => { const t = (await st.prepareBackup()).token; await st.run('collect', { merchantId: 'm1', amount: 100 }); await st.confirmBackup(t, 'drive'); await st.confirmBackup(slow.token, 'drive'); });
  assert.deepEqual(await p.evaluate(() => [st.backupDue(), st.backup.since]), [false, 1], 'الرفع القديم مارجّعش العدّ');
  await p.evaluate(() => st.reload());
  assert.deepEqual(await p.evaluate(() => [st.backupDue(), st.backup.since]), [false, 1]);
  await c.close();
});

test('المعاينة ترجّع قبل وبعد ومابتحفظش', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const r = await p.evaluate(async () => {
    const n = st.ledger.length, v = st.preview('box', { from: 'f1', to: 'm1', intact: 7 });
    await st.reload();
    return { v: v.boxes.map(b => [b.loc, b.after.intact]), same: st.ledger.length === n };
  });
  assert.deepEqual(r, { v: [['f1', -7], ['m1', 7]], same: true });
  await c.close();
});

test('حفظة مجمّعة: الكل أو ولا حاجة، والحركة الناقصة تتشال مع الكل بس، والمعاينة بنفس القايمة', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const r = await p.evaluate(async () => {
    const id = await st.saveForm({ op: 'sale', input: { farmId: 'f1' } }), n = st.ledger.length, one = { op: 'collect', input: { merchantId: 'm1', amount: 100 } };
    const err = await st.run([one, { op: 'collect', input: { merchantId: 'مين', amount: 1 } }], { formId: id }).then(() => null, e => e.step);
    const failed = [err, st.ledger.length - n, st.forms.length];
    const after = st.preview([one, one]).cash[0].after, still = st.ledger.length - n;
    await st.run([one, one, one], { formId: id });
    await st.reload();
    const saved = [st.ledger.length - n, st.forms.length, st.state.cash.get('m1'), new Set(st.lastOp.recs.map(x => x.opId)).size, st.lastOp.recs.length];
    const op = st.lastOp.opId, both = await Promise.allSettled([st.run('undo', { opId: op }), st.run('undo', { opId: op })]);
    return { failed, after, still, saved, undo: both.map(x => x.status), cash: st.state.cash.get('m1') };
  });
  assert.deepEqual(r, { failed: [1, 0, 1], after: 99800, still: 0, saved: [3, 0, 99700, 1, 3], undo: ['fulfilled', 'rejected'], cash: 100000 });
  await c.close();
});

test('الاستبدال: يسأل ومعاه الأعداد، ويحفظ القديم على جنب، والقديم يرجع', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const text = await p.evaluate(async () => fileText(await st.prepareBackup()));
  const c2 = await browser.newContext(); const q = await open(c2);
  const r = await q.evaluate(async t => {
    await st.run('openBox', { loc: 'WH', intact: 50 });
    const mode = (await st.inspectImport(t)).mode;
    const merge = await st.importText(t).then(() => 'اتقبل', e => e.code);
    const ask = await st.replaceBook(t).then(() => 'اتقبل', e => [e.code, e.leaving, e.mine.count, e.file.count]);
    const add = IDBObjectStore.prototype.add; let k = 0;
    IDBObjectStore.prototype.add = function (...a) { if (++k === 3) throw new Error('عطل'); return add.apply(this, a); };
    const broken = await st.replaceBook(t, { accept: 1 }).then(() => 'اتقبل', e => e.message);
    IDBObjectStore.prototype.add = add;
    await st.reload();
    const kept = [st.ledger.length, (await st.asides()).length];
    await st.replaceBook(t, { accept: 1 });
    await st.reload();
    const now = [st.ledger.length, st.state.cash.get('m1'), (await st.verify()).ok, st.backup.done], old = await st.asides();
    await st.run('collect', { merchantId: 'm1', amount: 100 });
    await st.replaceBook(old[0].text, { accept: 6 });
    return { mode, merge, ask, broken, kept, now, old: [old.length, old[0].count], back: st.state.boxes.get('WH').intact, all: (await st.asides()).length };
  }, text);
  assert.deepEqual(r, { mode: 'replace', merge: 'DIVERGED', ask: ['CONFIRM', 1, 1, 5], broken: 'عطل', kept: [1, 0], now: [5, 100000, true, false], old: [1, 1], back: 50, all: 2 });
  await c.close(); await c2.close();
});

// يغيّر حركة متخزّنة من ورا البرنامج
const spoil = (p, seq, patch) => p.evaluate(([seq, patch]) => new Promise((ok, no) => {
  const o = indexedDB.open('daftar2');
  o.onsuccess = () => {
    const t = o.result.transaction('ledger', 'readwrite'), s = t.objectStore('ledger');
    s.get(seq).onsuccess = e => s.put({ ...e.target.result, ...patch });
    t.oncomplete = () => { o.result.close(); ok(); }; t.onabort = () => no(t.error);
  };
}), [seq, patch]);

test('سجل تالف: التسجيل شغّال، ونسخته متعلّمة ومش محسوبة، والرجوع بيكمّل باللي بعد النسخة', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const good = await p.evaluate(async () => { const b = await st.prepareBackup(); await st.confirmBackup(b.token, 'drive'); return [await fileText(b), b.damaged]; });
  await p.evaluate(() => st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 40000 }));
  await spoil(p, 5, { amount: 7 }); await spoil(p, 6, { amount: 9 });
  await p.close();
  const q = await open(c);
  const r = await q.evaluate(async good => {
    const health = st.health.ok, alert = st.alerts().know.items[0].kind;
    for (let i = 0; i < 25; i++) await st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 100 });
    const b = await st.prepareBackup(), before = [st.backup.at, st.backup.since, st.backupDue()];
    await st.confirmBackup(b.token, 'drive');
    const after = [st.backup.at, st.backup.since, st.backupDue()];
    const refused = await st.importText(b.file).then(() => 'اتقبل', e => e.code);
    const look = await st.inspectRecover(good);
    const ask = await st.recover(good).then(() => 'اتقبل', e => [e.code, e.lost.length]);
    const n = await st.recover(good, { accept: 1 });
    return { health, alert, damaged: b.damaged, name: b.name, same: before[0] === after[0] && before[1] === after[1], due: [before[2], after[2]], refused, look: look.lost[0].recs[0].type, ask, n,
      cash: st.state.cash.get('m1'), ok: st.health.ok, verified: (await st.verify()).ok, know: st.alerts().know.items.some(k => k.kind === 'damaged'), aside: (await st.asides()).map(a => [a.count, a.lost.length]), since: st.backup.since };
  }, good[0]);
  assert.equal(good[1], false);
  assert.match(r.name, /^daftar2-\d{4}-\d\d-\d\d-\d{6}-damaged\.json\.gz$/);
  delete r.name;
  assert.deepEqual(r, { health: false, alert: 'damaged', damaged: true, same: true, due: [true, false], refused: 'CHAIN', look: 'collection', ask: ['CONFIRM', 1], n: 30,
    cash: 100000 - 2500, ok: true, verified: true, know: false, aside: [[31, 1]], since: 25 });
  await c.close();
});

test('سجل مش مقروء أصلاً: البرنامج بيفتح ويقول، والرجوع شغّال', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const good = await p.evaluate(async () => fileText(await st.prepareBackup()));
  await spoil(p, 5, { farmId: 'مش موجودة' }); await p.close();
  const q = await open(c);
  const r = await q.evaluate(async t => {
    const bad = [st.broken, st.health.ok, await st.run('collect', { merchantId: 'm1', amount: 1 }).then(() => 'اتقبل', e => e.code), st.alerts().know.items[0].kind];
    await st.recover(t, { accept: 0 });
    return [...bad, st.broken, st.state.cash.get('m1')];
  }, good);
  assert.deepEqual(r, [true, false, 'DAMAGED', 'damaged', false, 100000]);
  const z = await open(c);
  assert.equal(await z.evaluate(() => st.health.ok), true);
  await c.close();
});

test('الفتح مايستناش فحص السلسلة، والنتيجة بتوصل للشاشة', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p); await p.close();
  const q = await c.newPage(); await q.goto(url);
  const r = await q.evaluate(async () => {
    const digest = crypto.subtle.digest.bind(crypto.subtle); let go; const gate = new Promise(ok => { go = ok; });
    crypto.subtle.digest = async (...a) => { await gate; return digest(...a); };
    const st = await (await import('/store.js')).openStore();
    let told = 0; st.onChange(() => told++);
    const before = [st.health, st.state.cash.get('m1')];
    go(); await st.checking;
    return [...before, st.health.ok, told > 0];
  });
  assert.deepEqual(r, [null, 100000, true, true]);
  await c.close();
});

test('نسخة أحدث من البرنامج بتفتح: القديمة بتسيب القاعدة والقفل وتقول', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const q = await c.newPage(); await q.goto(url);
  const opened = await q.evaluate(() => new Promise(ok => {
    const o = indexedDB.open('daftar2', 99);
    o.onsuccess = () => { o.result.close(); ok('اتفتحت'); }; setTimeout(() => ok('واقفة'), 3000);
  }));
  assert.equal(opened, 'اتفتحت');
  assert.deepEqual(await p.evaluate(async () => [st.closed, st.canWrite, await st.run('collect', { merchantId: 'm1', amount: 1 }).then(() => 'اتقبل', e => e.code), (await navigator.locks.query()).held.length]), [true, false, 'UPDATE', 0]);
  assert.equal(await q.evaluate(async () => (await import('/store.js')).openStore().then(() => 'اتفتح', e => e.code)), 'UPDATE', 'برنامج قديم على قاعدة أحدث');
  await c.close();
});

test('المساحة خلصت: رسالة مفهومة، ومافيش حاجة نصها اتكتب، والحركة الصغيرة بعدها بتتحفظ', async () => {
  const c = await browser.newContext(), blank = await c.newPage(); await blank.goto(url);
  // المتصفح بيفتكر المساحة الفاضية بعد أول فتح، فالحد بيتحط قبله
  await (await c.newCDPSession(blank)).send('Storage.overrideQuotaForOrigin', { origin: url.slice(0, -1), quotaSize: 200000 });
  const p = await open(c), logo = 'data:image/png;base64,' + 'A'.repeat(290000);
  assert.equal(await p.evaluate(async () => typeof await st.persisting), 'boolean', 'طلب التثبيت معروف رده');
  await seed(p);
  const r = await p.evaluate(l => st.run('setCompany', { logo: l }).then(() => 'اتقبل', e => [e.code, e.message, st.ledger.length]), logo);
  assert.deepEqual([r[0], /مساحة/.test(r[1]), r[2]], ['SPACE', true, 5]);
  await p.evaluate(() => st.run('collect', { merchantId: 'm1', amount: 1000 }));
  await p.evaluate(() => st.reload());
  assert.deepEqual([await bal(p), await p.evaluate(async () => (await st.verify()).ok)], [99000, true]);
  await c.close();
});

test('فحص بدأ قبل الرجوع وخلص بعده مايرجّعش علامة التالف، والتبويب التاني بيتفحص من جديد', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  const good = await p.evaluate(async () => fileText(await st.prepareBackup()));
  await spoil(p, 5, { amount: 7 }); await p.close();
  const q = await open(c), z = await open(c);
  assert.equal(await z.evaluate(() => st.health.ok), false);
  const ok = await q.evaluate(async t => {
    const real = st.verify; let go; const gate = new Promise(r => { go = r; });
    st.verify = async () => { const h = await real(); await gate; return h; };
    const slow = st.prepareBackup();
    await new Promise(r => setTimeout(r, 200));
    await st.recover(t, { accept: 0 });
    go(); await slow;
    return st.health.ok;
  }, good);
  assert.equal(ok, true);
  await z.waitForFunction(() => st.health?.ok === true && st.state.cash.get('m1') === 100000);
  await c.close();
});

test('الورق القديم من السجل: التسليم والاتفاق وشكل الورقة يفضلوا بعد قفل البرنامج', async () => {
  const c = await browser.newContext(); const p = await open(c);
  await seed(p);
  await p.evaluate(async () => {
    await st.run('deliver', { date: '2026-12-20', shape: { hide: ['sec:wh'] } });
    await st.run('agree', { entityId: 'm1', date: '2026-12-20', amount: 100000, lastId: st.state.lastId });
    await st.run('setShape', { report: 'hand', shape: { off: ['x'] } });
    await st.run('collect', { date: '2026-12-20', merchantId: 'm1', amount: 40000 });
  });
  await p.close();
  const q = await open(c);
  const r = await q.evaluate(() => {
    const v = st.state.deliveries.get('2026-12-20')[0], a = st.state.agreements.get('m1')[0];
    return [v.n, v.shape.hide[0], st.stateAt(v.lastId).cash.get('m1'), st.deliveryChanges(v).rows.length, st.sinceAgreement(a).closing, st.state.shapes.get('hand').off[0], st.health.ok];
  });
  assert.deepEqual(r, [1, 'sec:wh', 100000, 1, 60000, 'x', true]);
  await c.close();
});

test('دفتر تجربة باسم لوحده: قاعدته وقفله منفصلين عن الأصلي', async () => {
  const c = await browser.newContext(); const p = await open(c); await seed(p);
  const got = await p.evaluate(async () => {
    const demo = await (await import('/store.js')).openStore({ name: 'daftar2-demo' });
    await demo.run('setEntity', { entityId: 'm9', kind: 'merchant', name: 'تجربة' });
    return [demo.canWrite, demo.ledger.length, st.canWrite, st.state.idx.entities.has('m9'), (await indexedDB.databases()).map(d => d.name).sort()];
  });
  assert.deepEqual(got, [true, 1, true, false, ['daftar2', 'daftar2-demo']]);
  await c.close();
});

test('append: حركات جاهزة بتتفحص وتتحفظ، والمتجهزة على سجل قديم بتترفض', async () => {
  const c = await browser.newContext(); const p = await open(c); await seed(p);
  const got = await p.evaluate(async () => {
    const { collect } = await import('/ops.js'), last = st.ledger.at(-1).id;
    const form = (await st.saveForm({ op: 'collect', input: {} }));
    const make = () => collect(st.state, { merchantId: 'm1', amount: 30000 }, { today: '2026-12-20', now: new Date().toISOString(), newId: () => crypto.randomUUID() });
    const a = make(), b = make(), id = st.forms[0].id, n = st.ledger.length;
    const both = await Promise.all([st.append(a, { formId: id, after: last }), st.append(b, { after: last }).then(() => 'اتقبل', e => e.code)]);
    const bad = await st.append([{ ...b[0], id: 'x', amount: -1 }]).then(() => 'اتقبل', e => e.code);
    return [both[0][0].id === a[0].id, both[1], bad, st.forms.length, st.ledger.length - n, st.state.cash.get('m1'), (await st.verify()).ok];
  });
  assert.deepEqual(got, [true, 'STALE', 'FIELD', 0, 1, 70000, true]);
  await c.close();
});

test('العلف بيتحفظ ويرجع من نسخة زي السمك', async () => {
  const c = await browser.newContext(); const p = await open(c); await seed(p);
  const got = await p.evaluate(async () => {
    await st.run('setEntity', { entityId: 'v1', kind: 'feed_supplier', name: 'مورد', openingCash: 5 });
    await st.run('setEntity', { entityId: 't1', kind: 'feed_type', name: 'علف' });
    const [l] = await st.run('feedLine', { supplierId: 'v1', feedTypeId: 't1', kg: 2000, price: 100000, salePrice: 110000 });
    await st.run('feedSale', { clientId: 'c1', source: l.id, kg: 500 });
    return st.state.feed.clients.get('c1').left;
  });
  await p.close();
  const q = await open(c);
  assert.deepEqual([got, await q.evaluate(() => [st.state.feed.clients.get('c1').left, st.state.feed.suppliers.get('v1')])], [55000, [55000, 200005]]);
  await c.close();
});
