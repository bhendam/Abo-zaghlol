// Google وهمي للاختبار: الإذن وDrive في الذاكرة. نفس أشكال الردود المكتوبة في شرح جوجل، ومافيش أي اتصال بجوجل الحقيقية.
import { createHash } from 'node:crypto';
const res = (status, body, headers = {}) => ({ status, headers: { 'content-type': 'application/json', ...headers }, body: Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body)) });
const bad = (status, reason) => res(status, { error: { code: status, errors: [{ reason }], message: reason } });

export function fakeGoogle({ id = 'app-1.apps.googleusercontent.com', secret = 'sir-1', testing = false } = {}) {
  let n = 0, clock = Date.parse('2026-12-01T08:00:00Z');
  const g = {
    id, secret, testing, files: new Map(), tokens: new Set(), refresh: new Set(), codes: new Map(), log: [], mail: 'tajer@example.com',
    fail: null, // (طلب) => رد أو 'net' أو undefined
    tick(ms) { clock += ms; },
    live: () => [...g.files.values()].filter(f => !f.trashed && f.appProperties?.shader === 'copy'),
    client: here => JSON.stringify({ web: { client_id: id, client_secret: secret, redirect_uris: [here] } }),
    // المستخدم وافق على صفحة الإذن
    allow(url) { const q = new URL(url).searchParams, code = 'code-' + ++n; g.codes.set(code, { challenge: q.get('code_challenge'), uri: q.get('redirect_uri') }); g.asked = q; return `${q.get('redirect_uri')}?state=${encodeURIComponent(q.get('state'))}&code=${code}&scope=x`; },
    handle({ url, method = 'GET', headers = {}, body = Buffer.alloc(0) }) {
      const u = new URL(url), h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
      g.log.push(`${method} ${u.host}${u.pathname}`);
      const f = g.fail?.({ u, method, h, body }); if (f) return f;
      if (u.host === 'oauth2.googleapis.com') return oauth(u, new URLSearchParams(body.toString()));
      if (u.host !== 'www.googleapis.com') throw new Error('موقع غير متوقع ' + u.host);
      if (u.pathname === '/session/1') return create(g.session, body);
      if (!g.tokens.has((h.authorization || '').replace('Bearer ', ''))) return bad(401, 'authError');
      return drive(u, method, h, body);
    },
  };
  const grant = () => { const t = 'at-' + ++n; g.tokens.add(t); return { access_token: t, expires_in: 3599, token_type: 'Bearer', scope: 'https://www.googleapis.com/auth/drive.file', ...(g.testing && { refresh_token_expires_in: 604799 }) }; };
  function oauth(u, q) {
    if (u.pathname === '/revoke') { g.refresh.delete(q.get('token')); return res(200, {}); }
    if (q.get('client_id') !== g.id || q.get('client_secret') !== g.secret) return res(401, { error: 'invalid_client' });
    if (q.get('grant_type') === 'refresh_token') return g.refresh.has(q.get('refresh_token')) ? res(200, grant()) : res(400, { error: 'invalid_grant' });
    const c = g.codes.get(q.get('code')); g.codes.delete(q.get('code'));
    if (!c || c.uri !== q.get('redirect_uri') || createHash('sha256').update(q.get('code_verifier')).digest('base64url') !== c.challenge) return res(400, { error: 'invalid_grant' });
    const r = 'rt-' + ++n; g.refresh.add(r);
    return res(200, { ...grant(), refresh_token: r });
  }
  function create(meta, data) {
    const f = { id: 'f' + ++n, trashed: false, createdTime: new Date(clock += 1000).toISOString(), ...meta };
    if (f.parents) { const p = g.files.get(f.parents[0]); if (!p) return bad(404, 'notFound'); f.trashed = p.trashed; }
    if (data) { f.data = data; f.size = String(data.length); f.sha256Checksum = createHash('sha256').update(data).digest('hex'); }
    g.files.set(f.id, f);
    return res(200, { id: f.id });
  }
  const show = ({ data, parents, ...f }) => f;
  function drive(u, method, h, body) {
    if (u.pathname.endsWith('/about')) return res(200, { user: { emailAddress: g.mail } });
    if (u.pathname.startsWith('/upload/')) {
      if (u.searchParams.get('uploadType') === 'resumable') { g.session = JSON.parse(body); return res(200, {}, { location: 'https://www.googleapis.com/session/1', 'access-control-expose-headers': 'location' }); }
      const cut = Buffer.from('--' + h['content-type'].split('boundary=')[1]), gap = Buffer.from('\r\n\r\n'), one = body.indexOf(gap) + 4, two = body.indexOf(cut, one), start = body.indexOf(gap, two) + 4;
      return create(JSON.parse(body.subarray(one, two).toString()), body.subarray(start, body.lastIndexOf(cut) - 2));
    }
    const id = u.pathname.split('/files/')[1], f = id && g.files.get(decodeURIComponent(id));
    if (!id) {
      if (method === 'POST') return create(JSON.parse(body));
      const all = [...g.files.values()].filter(f => !f.trashed).reverse(), at = +u.searchParams.get('pageToken') || 0, page = g.page || 100;
      return res(200, { files: all.slice(at, at + page).map(show), ...(at + page < all.length && { nextPageToken: String(at + page) }) });
    }
    if (!f) return bad(404, 'notFound');
    if (method === 'PATCH') { Object.assign(f, JSON.parse(body)); return res(200, { id: f.id }); }
    return u.searchParams.get('alt') === 'media' ? { status: 200, headers: { 'content-type': 'application/octet-stream' }, body: f.data } : res(200, show(f));
  }
  // نفس الشكل بتاع fetch، لاختبارات node
  g.fetch = async (url, o = {}) => {
    const b = o.body instanceof Blob ? Buffer.from(await o.body.arrayBuffer()) : Buffer.from(String(o.body ?? '')), r = g.handle({ url, method: o.method, headers: o.headers, body: b });
    if (r === 'net') throw new TypeError('Failed to fetch');
    return new Response(r.body, { status: r.status, headers: r.headers });
  };
  return g;
}
export { bad, res };
