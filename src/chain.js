// سلسلة SHA-256: كل حركة موقّعة على اللي قبلها، فأي لعب في سجل قديم ينكشف.
const SKIP = new Set(['seq', 'hash', 'prevHash']);
export const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
  : JSON.stringify(v);

export const strip = r => Object.fromEntries(Object.entries(r).filter(([k]) => !SKIP.has(k)));
export const bodyOf = r => canon(strip(r));

export async function hashOf(prev, r) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prev + bodyOf(r)));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}
export async function chain(tip, recs) {
  const out = [];
  for (const r of recs) {
    const hash = await hashOf(tip, r);
    out.push({ ...strip(r), prevHash: tip, hash });
    tip = hash;
  }
  return out;
}
export async function verifyChain(ledger) {
  let tip = '';
  for (let i = 0; i < ledger.length; i++) {
    const r = ledger[i];
    if (r.prevHash !== tip || r.hash !== await hashOf(tip, r)) return { ok: false, at: i };
    tip = r.hash;
  }
  return { ok: true, tip };
}
