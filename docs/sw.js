// العامل اللي بيفتح البرنامج من غير نت. كل نسخة ليها مخزن لوحدها، وبيتملي كله قبل ما النسخة تشتغل.
// البرنامج القديم على نفس العنوان: مابنلمسش غير المخازن اللي اسمها بيبدأ بـ PRE.
const VERSION = '0.1.17', BUILD = 'ce358ba300', PRE = 'shader-app-', CACHE = PRE + VERSION + '-' + BUILD;
const FILES = ["./","app/book.js","app/cloud.js","app/drive.js","app/figures.js","app/files.js","app/phone.js","app/project.js","app/sample-data.js","app/sample-feed.js","app/sample.js","app/shell.js","app/words.js","app/writer.js","engine/alerts.js","engine/backup.js","engine/buyers.js","engine/chain.js","engine/clients.js","engine/cycles.js","engine/dates.js","engine/derive.js","engine/errors.js","engine/export.js","engine/feed-book.js","engine/feed-months.js","engine/feed-ops.js","engine/feed-rules.js","engine/feed.js","engine/ignore.js","engine/make.js","engine/money.js","engine/ops.js","engine/papers.js","engine/preview.js","engine/recover.js","engine/ref.js","engine/report.js","engine/rules.js","engine/run.js","engine/settle.js","engine/store.js","engine/trips.js","engine/xlsx.js","feed.html","font.css","icons/favicon-32.png","icons/icon-192.png","icons/icon-512.png","icons/mark.svg","icons/maskable-192.png","icons/maskable-512.png","manifest.json","reports.html","screens.html","shell.css"];
const at = f => new URL(f, self.registration.scope).href;

async function fill() {
  const c = await caches.open(CACHE), have = new Set((await c.keys()).map(r => r.url)), need = FILES.filter(f => !have.has(at(f)));
  await Promise.all(need.map(async f => {
    const r = await fetch(at(f), { cache: 'reload' });
    if (!r.ok) throw new Error(f + ' ' + r.status);
    await c.put(at(f), r);
  }));
  return true;
}
self.addEventListener('install', e => e.waitUntil(fill()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'update') self.skipWaiting();
  // المخازن ممكن تتمسح من بره (تحديث البرنامج القديم بيمسح كل حاجة على العنوان)، فبتتراجع مع كل فتح
  if (e.data === 'check') e.waitUntil(fill().then(() => true, () => false).then(ok => e.source?.postMessage({ offline: ok })));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  u.search = ''; u.hash = '';
  if (u.pathname.endsWith('/index.html')) u.pathname = u.pathname.slice(0, -10);
  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(u.href);
    return hit || fetch(e.request);
  })());
});
