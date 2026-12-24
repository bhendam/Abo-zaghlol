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

// since: عدد العمليات (جديد أو تعديل أو إلغاء) بعد آخر حركة مؤكدة في السجل، مش طرح رقمين، فعمره ما يبقى بالسالب
const at = (ledger, mark) => mark ? ledger.findIndex(r => r.id === mark.lastId) : -1;
export function backupStatus(ledger, mark) {
  const i = at(ledger, mark);
  return { done: i >= 0, since: new Set(ledger.slice(i + 1).map(r => r.opId)).size, at: i >= 0 ? mark.at : null };
}
// رفعين مع بعض ووصل القديم آخر واحد: العلامة ماترجعش لورا
export function newerMark(ledger, old, mark) {
  if (at(ledger, mark) < 0) fail('FILE', 'النسخة دي مش من الدفتر ده');
  return at(ledger, old) > at(ledger, mark) ? old : mark;
}

// النسخة التلقائية: كل auto عملية أو كل ١٢ ساعة من آخر رفع وصل Drive، اللي ييجي الأول. الشاشة تسأل وهي مفتوحة وفيه نت
const EVERY = 12 * 3600 * 1000;
export function backupDue(status, now, auto) {
  if (!status.since) return false;
  if (!status.done || status.since >= auto) return true;
  const age = Date.parse(now) - Date.parse(status.at);
  return !(age >= 0 && age < EVERY); // سالب = ساعة الموبايل رجعت، فمانستناش
}
