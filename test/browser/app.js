// أدوات اختبار البرنامج المركّب: بناء في مجلد مؤقت، وسيرفر على نفس مسار النشر، ومتصفح بمقاس موبايل
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '../..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
export const PHONE = { viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true, acceptDownloads: true, locale: 'ar-EG', timezoneId: 'Africa/Cairo' };

export function buildTo(dir) { execFileSync('node', [path.join(root, 'tools/build.mjs'), dir]); return dir; }
export const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'shader-'));
// dirs: { '/Abo-zaghlol/': مجلد, '/BIDO/': مجلد }
export async function serve(dirs) {
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), base = Object.keys(dirs).find(d => p.startsWith(d));
    let f = base && path.join(dirs[base], p.slice(base.length));
    if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok));
  return { url: `http://localhost:${s.address().port}`, dirs, close: () => { s.closeAllConnections(); return new Promise(ok => s.close(ok)); } };
}
export const launch = () => chromium.launch();

// صفحة مفتوحة: f إطار الشاشات، وkeys بيكتب على لوحة الأرقام، وbook بيقرا الدفتر المتخزّن
export async function app(ctx, url, { path: p = '/Abo-zaghlol/', errors = [] } = {}) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror ' + (e.stack || e.message).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text()); });
  await page.goto(url + p);
  const a = tools(page); a.page = page; a.errors = errors;
  await a.up();
  return a;
}
export function tools(page) {
  const fr = n => page.frames().find(f => f.url().includes(n + '.html'));
  const a = {
    get f() { return fr('screens'); }, get rep() { return fr('reports'); }, get feed() { return fr('feed'); },
    up: () => page.waitForFunction(() => window.HOST && !document.getElementById('splash') && document.querySelector('iframe.on'), null, { timeout: 15000 }),
    // ضغطة زي الصباع: لازم الزرار يبقى ظاهر ومش متغطي
    tap: async (sel, n = 0) => { await a.f.locator(sel).nth(n).click({ timeout: 5000 }); await a.quiet(); },
    act: async (x, v, n = 0) => a.tap(`[data-a="${x}"]${v === undefined ? '' : `[data-v="${v}"]`}`, n),
    text: async t => { await a.f.getByRole('button', { name: t }).first().click({ timeout: 5000 }); await a.quiet(); },
    // الكتابة في خانة رقم باسمها، وكل رقم بضغطة لوحده زي الكيبورد
    put: async (k, v) => { const x = a.f.locator(`${await a.f.locator('.ov').count() ? '.ov' : 'main'} [data-n="${k}"]`).first(); await x.click({ timeout: 5000 }); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.type(String(v)); await a.quiet(); },
    val: async k => (await a.f.locator(`${await a.f.locator('.ov').count() ? '.ov' : 'main'} [data-n="${k}"]`).first().inputValue()).replace(/,/g, ''),
    save: async () => { await page.waitForTimeout(470); await a.f.locator('[data-a=save]:not([disabled])').first().click({ timeout: 5000 }); await a.quiet(); },
    dlg: async v => { await page.locator(v === null ? '#dlg [data-no]' : `#dlg [data-v="${v}"]`).click({ timeout: 5000 }); await a.quiet(); },
    quiet: async () => { await page.waitForTimeout(30); await page.waitForFunction(() => !HOST.book.busy); },
    toast: () => a.f.evaluate(() => document.querySelector('.tin')?.innerText || ''),
    run: (op, input, opts) => page.evaluate(async ([op, input, opts]) => { const t = HOST.book.begin().add([{ op, input, opts }]); await HOST.book.commit(t, { from: 'test' }); return t.recs.map(r => ({ id: r.id, type: r.type })); }, [op, input, opts]),
    ledger: () => page.evaluate(() => HOST.store.ledger.map(({ hash, prevHash, ...r }) => r)),
    cash: id => page.evaluate(id => (HOST.book.state.cash.get(id) || 0) / 100, id),
    boxes: id => page.evaluate(id => HOST.book.state.boxes.get(id)?.intact || 0, id),
  };
  return a;
}
