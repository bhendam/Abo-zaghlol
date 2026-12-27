// الكلام مع Google Drive: الربط، والرفع، والتأكد، والقراية. مافيش شاشات هنا، وكل حاجة بتوصل من بره (fetch والساعة ومكان المفاتيح) عشان تتختبر.
// بيانات الربط (رقم البرنامج وسره عند جوجل) صاحب الدفتر بيحطها على موبايله. مش في الكود ولا في الدفتر ولا في النسخة.
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth', OAUTH = 'https://oauth2.googleapis.com/';
const FILES = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
export const SCOPE = 'https://www.googleapis.com/auth/drive.file'; // الملفات اللي البرنامج عملها بس
export const FOLDER = 'الشادر - نسخ احتياطية';
const FIELDS = 'id,name,size,createdTime,sha256Checksum,trashed,mimeType,appProperties', DIR = 'application/vnd.google-apps.folder';
const SMALL = 4.5 * 1024 * 1024; // جوجل: الرفع بطلب واحد لحد 5 ميجا

/* code: NET مافيش نت أو الرد اتأخر · BUSY جوجل مشغولة · FULL المساحة خلصت · AUTH الإذن انتهى أو اتسحب
   USER حساب غير اللي عمل المشروع · CLIENT بيانات الربط غلط أو اتمسحت من جوجل · API خدمة Drive مش مفعّلة في المشروع · GONE الملف مش موجود · BAD اللي وصل مش اللي اتبعت */
export class DriveError extends Error { constructor(code, detail = '') { super(detail || code); this.code = code; } }
const fail = (code, detail) => { throw new DriveError(code, detail); };

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const sha = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));

// ملف بيانات الربط اللي بينزل من جوجل. here: عنوان الرجوع اللي لازم يكون متسجّل فيه
export function readClient(text, here) {
  let f; try { f = JSON.parse(text); } catch { fail('FILE'); }
  if (f?.installed) fail('KIND');
  const w = f?.web;
  if (!w?.client_id || !w.client_secret) fail('FILE');
  if (!w.redirect_uris?.includes(here)) fail('REDIRECT');
  return { id: w.client_id, secret: w.client_secret };
}

// نسخة واحدة من ملفات Drive ← اللي يهمنا منها
const copyOf = f => { const p = f.appProperties; return { id: f.id, name: f.name, size: +f.size, at: f.createdTime, sha: f.sha256Checksum, book: p.book, count: +p.count || 0, tip: p.tip, last: p.last || '', damaged: p.damaged === '1' }; };
const month = at => { const d = new Date(at); return d.getFullYear() * 12 + d.getMonth(); };
const newest = (a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : b.count - a.count;

/* اللي يتشال من Drive: من نفس الدفتر بس، ونسخة دفتر تاني مابتتلمسش.
   بيفضل: آخر keep نسخة · آخر نسخة في كل شهر · أكبر نسخة، عشان الرجوع لنسخة قديمة مايشيلش الدفتر الكامل · وآخر 5 من التالفة لوحدهم */
export function extra(copies, book, keep = 10) {
  const mine = copies.filter(c => c.book === book).sort(newest), good = mine.filter(c => !c.damaged), stay = new Set(good.slice(0, keep));
  const months = new Set();
  for (const c of good) if (!months.has(month(c.at))) { months.add(month(c.at)); stay.add(c); }
  const most = good.reduce((m, c) => !m || c.count > m.count ? c : m, null);
  if (most) stay.add(most);
  mine.filter(c => c.damaged).slice(0, 5).forEach(c => stay.add(c));
  return mine.filter(c => !stay.has(c));
}

// keys: {get, set} لكائن واحد على الجهاز: id و secret و refresh و folder و last و until
export function makeDrive({ fetch, keys, now = () => Date.now() }) {
  let token = null; // إذن الساعة، في الذاكرة بس
  const save = x => keys.set({ ...keys.get(), ...x });

  async function call(url, { wait = 60e3, ...o } = {}) {
    let r, body = null;
    try {
      r = await fetch(url, { ...o, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(wait) });
      if (o.raw && r.ok) return new Uint8Array(await r.arrayBuffer());
      const text = await r.text();
      try { body = text ? JSON.parse(text) : {}; } catch { body = null; }
    } catch { fail('NET'); }
    if (r.ok && body) return o.head ? { body, r } : body;
    if (r.ok) fail('NET', 'رد مش مفهوم'); // شبكة واي فاي بصفحة دخول بترد هي مكان جوجل
    const e = body?.error, why = typeof e === 'string' ? e : e?.errors?.[0]?.reason || e?.details?.find(d => d.reason)?.reason || e?.status || '';
    throw Object.assign(new DriveError('HTTP', why), { status: r.status, why });
  }
  // كل خطأ من جوجل ← اسم واحد من اللي فوق
  function named(e) {
    if (e.code !== 'HTTP') return e;
    const { status: s, why } = e, is = code => new DriveError(code, `${s} ${why}`);
    if (/storageQuotaExceeded/i.test(why)) return is('FULL');
    if (/invalid_grant/.test(why)) return is('AUTH');
    if (/user_mismatch/.test(why)) return is('USER'); // مشروع Personal بيقبل حساب صاحبه بس
    if (/invalid_client|unauthorized_client|deleted_client|redirect_uri_mismatch/.test(why)) return is('CLIENT');
    if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) return is('API');
    if (s === 404) return is('GONE');
    if (s === 401 || /insufficient|appNotAuthorized|ACCESS_TOKEN_SCOPE|domainPolicy|admin_policy/i.test(why)) return is('AUTH');
    return is('BUSY'); // 429 و5xx وحدود السرعة، وأي حاجة مش معروفة: مش نجاح، وبتتجرّب تاني
  }
  const oauth = async (path, data) => {
    try { return await call(OAUTH + path, { method: 'POST', body: new URLSearchParams(data) }); } catch (e) { throw named(e); }
  };
  // المشروع لسه Testing عند جوجل: الإذن بينتهي بعد 7 أيام، وجوجل بتقول ده في الرد
  const until = t => t.refresh_token_expires_in ? now() + t.refresh_token_expires_in * 1000 : null;
  const keep = t => { token = { v: t.access_token, end: now() + (t.expires_in - 120) * 1000 }; };

  async function access(fresh) {
    if (!fresh && token && token.end > now()) return token.v;
    const k = keys.get();
    if (!k?.refresh) fail('AUTH');
    const t = await oauth('token', { client_id: k.id, client_secret: k.secret, refresh_token: k.refresh, grant_type: 'refresh_token' });
    if (!t.access_token) fail('BUSY');
    if (keys.get()?.refresh !== k.refresh) fail('AUTH'); // اتفك الربط أثناء الطلب
    keep(t);
    if (until(t)) save({ until: until(t) });
    return token.v;
  }
  async function api(url, o = {}) {
    for (let again = false; ; again = true) {
      try { return await call(url, { ...o, headers: { ...o.headers, authorization: 'Bearer ' + await access(again) } }); } catch (e) {
        if (e.code === 'HTTP' && e.status === 401 && !again) continue; // الإذن خلص قبل معاده: واحد جديد مرة واحدة
        throw named(e);
      }
    }
  }
  const json = (method, x) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(x) });

  async function all() {
    const out = [];
    for (let page = ''; ;) {
      const r = await api(`${FILES}?${new URLSearchParams({ q: 'trashed=false', pageSize: 200, fields: `nextPageToken,files(${FIELDS})`, ...(page && { pageToken: page }) })}`);
      if (!Array.isArray(r.files)) fail('BUSY');
      out.push(...r.files);
      if (!(page = r.nextPageToken)) return out;
    }
  }
  const copies = files => files.filter(f => f.appProperties?.shader === 'copy').map(copyOf).sort(newest);
  async function folder(files) {
    const f = files.find(f => f.mimeType === DIR && f.appProperties?.shader === 'folder');
    if (f) return f.id;
    const k = keys.get().folder;
    if (k && now() - k.at < 10 * 60e3) return k.id; // لسه معمول، والقايمة بتتأخر شوية
    const { id } = await api(`${FILES}?fields=id`, json('POST', { name: FOLDER, mimeType: DIR, appProperties: { shader: 'folder' } }));
    if (!id) fail('BUSY');
    save({ folder: { id, at: now() } });
    return id;
  }
  async function send(meta, bytes) {
    if (bytes.length <= SMALL) {
      const cut = 'shader' + random(), body = new Blob([`--${cut}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${cut}\r\ncontent-type: application/gzip\r\n\r\n`, bytes, `\r\n--${cut}--`]);
      return api(`${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', wait: 180e3, headers: { 'content-type': `multipart/related; boundary=${cut}` }, body });
    }
    const { r } = await api(`${UPLOAD}?uploadType=resumable&fields=id`, { ...json('POST', meta), head: true }), to = r.headers.get('location');
    if (!to || new URL(to).origin !== new URL(UPLOAD).origin) fail('BUSY');
    try { return await call(to, { method: 'PUT', wait: 600e3, headers: { 'content-type': 'application/gzip' }, body: new Blob([bytes]) }); } catch (e) { throw named(e); }
  }
  // Drive نفسه بيقول إيه عن الملف. مش كفاية إن الرفع رد
  async function sure(id, bytes) {
    const f = await api(`${FILES}/${encodeURIComponent(id)}?fields=${FIELDS}`);
    if (f.trashed || +f.size !== bytes.length) fail('BAD');
    if ((f.sha256Checksum || await sha(await get(id))) !== await sha(bytes)) fail('BAD');
    return f.createdTime; // ساعة جوجل، لأن ساعة الموبايل ممكن تكون غلط
  }
  const get = id => api(`${FILES}/${encodeURIComponent(id)}?alt=media`, { raw: true, wait: 300e3 });
  const bin = id => api(`${FILES}/${encodeURIComponent(id)}?fields=id`, json('PATCH', { trashed: true })); // للمهملات، وDrive بيفضّيها بعد 30 يوم

  const d = {
    get linked() { return !!keys.get()?.refresh; },
    get until() { return keys.get()?.until || null; },
    get last() { return keys.get()?.last || null; },
    // صفحة جوجل اللي المستخدم يوافق فيها. بيرجع بعدها على here، والباقي في finish
    async start({ id, secret }, here, tag = '') { // tag: علامة إن الرد لتطبيق أندرويد مش للصفحة
      const state = tag + random(), verifier = random();
      keys.set({ ...keys.get(), going: { id, secret, state, verifier, here } });
      const challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      return `${AUTH}?${new URLSearchParams({ client_id: id, redirect_uri: here, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'select_account consent', state, code_challenge: challenge, code_challenge_method: 'S256' })}`;
    },
    // q: اللي جوجل رجّعته في العنوان. false لو مش رجوع من ربط بدأ من هنا
    async finish(q) {
      const k = keys.get(), g = k?.going;
      if (!g || !q.get('state') || q.get('state') !== g.state) return false;
      const { going, ...rest } = k;
      if (q.get('error') || !q.get('code')) { keys.set(rest); fail(/user_mismatch/.test(q.get('error')) ? 'USER' : 'DENIED', q.get('error') || ''); }
      let t;
      try { t = await oauth('token', { client_id: g.id, client_secret: g.secret, code: q.get('code'), code_verifier: g.verifier, redirect_uri: g.here, grant_type: 'authorization_code' }); } finally { keys.set(rest); }
      if (!t.refresh_token || !t.access_token) fail('AUTH');
      if (!String(t.scope).split(' ').includes(SCOPE)) fail('SCOPE');
      // ممكن يكون حساب تاني: فولدر وآخر نسخة الحساب القديم مالهمش لازمة
      keys.set({ id: g.id, secret: g.secret, refresh: t.refresh_token, until: until(t), linkedAt: now() });
      keep(t);
      return true;
    },
    // الربط بيتفك هنا حتى لو جوجل ماردتش. الملفات اللي على Drive بتفضل
    async unlink() {
      const k = keys.get(); token = null; keys.set(null);
      if (k?.refresh) await oauth('revoke', { token: k.refresh }).catch(() => {});
    },
    account: async () => (await api('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).user?.emailAddress || '',
    list: async () => copies(await all()),
    /* file مضغوط، وabout: { book, count, tip, last, damaged }. بيرجع بعد ما Drive يأكد إن الملف كامل عنده.
       نفس الدفتر بنفس آخر حركة موجود وسليم (الرفع نجح والرد ضاع): مابيترفعش مرتين */
    async backup({ file, name, about }) {
      const files = await all(), had = copies(files);
      let id = null, at;
      for (const c of had.filter(c => c.tip === about.tip && c.count === about.count && c.damaged === !!about.damaged)) {
        try { at = await sure(c.id, file); id = c.id; break; } catch (e) { if (!['BAD', 'GONE'].includes(e.code)) throw e; }
      }
      if (!id) {
        const meta = async () => ({ name, mimeType: 'application/gzip', description: 'نسخة احتياطية من دفتر الشادر. تُفتح من البرنامج: الإعدادات، استرجاع نسخة.', parents: [await folder(files)], appProperties: { shader: 'copy', book: about.book, count: String(about.count), tip: about.tip, last: about.last, ...(about.damaged && { damaged: '1' }) } });
        try { id = (await send(await meta(), file)).id; } catch (e) {
          if (e.code !== 'GONE') throw e;
          // الفولدر اتمسح: واحد جديد
          save({ folder: null }); files.splice(0, files.length, ...files.filter(f => f.mimeType !== DIR));
          id = (await send(await meta(), file)).id;
        }
        if (!id) fail('BUSY');
        try { at = await sure(id, file); } catch (e) { if (e.code === 'BAD') { save({ folder: null }); await bin(id).catch(() => {}); } throw e; }
      }
      if (!about.damaged) save({ last: { id, tip: about.tip, at: now() } });
      // التنضيف بعد التأكيد، ولو فشل النسخة برضه تمّت
      const kept = [...had.filter(c => c.id !== id), { id, at, book: about.book, count: about.count, damaged: !!about.damaged }];
      for (const c of extra(kept, about.book)) if (c.id !== id) await bin(c.id).catch(() => {});
      return id;
    },
    // آخر نسخة مؤكدة لسه على Drive؟ ممكن تتمسح من هناك بعد التأكيد
    async still() {
      const l = d.last;
      if (!l) return false;
      try { return !(await api(`${FILES}/${encodeURIComponent(l.id)}?fields=id,trashed`)).trashed; } catch (e) { if (e.code === 'GONE') return false; throw e; }
    },
    async download(c) {
      const bytes = await get(c.id);
      if (bytes.length !== c.size || (c.sha && await sha(bytes) !== c.sha)) fail('BAD');
      return new File([bytes], c.name);
    },
  };
  return d;
}
