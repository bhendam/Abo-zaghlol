// النسخة الاحتياطية: ملف كامل، وفحص كل حركة قبل ما أي حاجة تتكتب.
import { fail } from './errors.js';
import { verifyChain, strip, bodyOf } from './chain.js';
import { appendChecked } from './rules.js';

const APP = 'daftar2';
export const exportBook = ledger => JSON.stringify({ app: APP, format: 1, count: ledger.length, tip: ledger.at(-1)?.hash || '', ledger });

// يرجّع الحركات الناقصة عندنا بس. أي غلطة في الملف ترفضه كله.
export async function planImport(local, text) {
  let f;
  try { f = JSON.parse(text); } catch { fail('FILE', 'الملف مش نسخة سليمة'); }
  if (f?.app !== APP || f.format !== 1 || !Array.isArray(f.ledger) || f.count !== f.ledger.length) fail('FILE', 'الملف مش نسخة من دفتر السماكة ٢');
  const v = await verifyChain(f.ledger);
  if (!v.ok || (v.tip || '') !== f.tip) fail('CHAIN', 'السلسلة مكسورة: الملف اتلعب فيه أو ناقص');
  const mine = new Map(local.map(r => [r.id, r]));
  const fresh = [];
  for (const r of f.ledger) {
    const m = mine.get(r.id);
    if (!m) fresh.push(strip(r));
    else if (bodyOf(m) !== bodyOf(r)) fail('FILE', 'نفس رقم الحركة ببيانات مختلفة');
  }
  appendChecked(local, fresh);
  return fresh;
}

// العدّاد من مكان آخر حركة مؤكدة في السجل، مش طرح رقمين، فعمره ما يبقى بالسالب
export function backupStatus(ledger, confirmed) {
  const i = confirmed ? ledger.findIndex(r => r.id === confirmed.lastId) : -1;
  return { done: i >= 0, since: ledger.length - 1 - i, at: i >= 0 ? confirmed.at : null, via: i >= 0 ? confirmed.via : null };
}

// النسخة التلقائية: كل ١٢ ساعة من آخر رفع مؤكد على Drive، لو فيه جديد. الشاشة تسأل وهي مفتوحة وفيه نت
const EVERY = 12 * 3600 * 1000;
export function backupDue(status, count, now) {
  if (!count) return false;
  if (status.via !== 'drive') return true;
  const age = Date.parse(now) - Date.parse(status.at);
  return status.since > 0 && !(age >= 0 && age < EVERY); // سالب = ساعة الموبايل رجعت، فمانستناش
}
