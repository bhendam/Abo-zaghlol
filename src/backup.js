// النسخة الاحتياطية: ملف كامل، وفحص كل حركة قبل ما أي حاجة تتكتب.
import { fail } from './errors.js';
import { verifyChain, strip, bodyOf } from './chain.js';
import { checkIntegrity } from './rules.js';
import { derive } from './derive.js';

const APP = 'daftar2', FORMAT = 1; // يزيد لما شكل الحركات يتغيّر
export const exportBook = ledger => JSON.stringify({ app: APP, format: FORMAT, count: ledger.length, tip: ledger.at(-1)?.hash || '', ledger });

async function read(text) {
  let f;
  try { f = JSON.parse(text); } catch { fail('FILE', 'الملف مش نسخة سليمة'); }
  if (f?.app !== APP || !Array.isArray(f.ledger) || f.count !== f.ledger.length) fail('FILE', 'الملف مش نسخة من دفتر السماكة ٢');
  if (f.format !== FORMAT) fail('UPDATE', 'النسخة دي من إصدار أحدث. حدّث البرنامج الأول');
  const v = await verifyChain(f.ledger);
  if (!v.ok || (v.tip || '') !== f.tip) fail('CHAIN', 'السلسلة مكسورة: الملف اتلعب فيه أو ناقص');
  const list = f.ledger.map(strip);
  checkIntegrity(list);
  derive(list); // لو الأرصدة ماتتحسبش منه يترفض هنا، قبل ما يتكتب
  return list;
}
const side = l => ({ count: l.length, last: l.reduce((d, r) => r.date > d ? r.date : d, '') });
/* نعرض للمستخدم قبل أي حاجة تتكتب:
   merge الموبايل هو بداية الملف، فبيتزاد عليه · nothing الملف كله موجود هنا · replace اتفرّعوا، فالاستبدال بس
   leaving: كام حركة هتخرج من الموبايل لو اختار الاستبدال */
function compare(local, file) {
  let same = 0;
  while (same < local.length && same < file.length && bodyOf(local[same]) === bodyOf(file[same])) same++;
  const mode = same === file.length ? 'nothing' : same === local.length ? 'merge' : 'replace';
  return { mode, same, leaving: local.length - same, mine: side(local), file: side(file) };
}
export const inspectImport = async (local, text) => compare(local, await read(text));

// الحركات اللي تتزاد على الموبايل. دفترين اتفرّعوا مايتدمجوش، لأن التحصيل اللي اتكتب في الاتنين هيتحسب مرتين
export async function planImport(local, text) {
  const file = await read(text), c = compare(local, file);
  if (c.mode === 'nothing') fail('NOTHING', 'مافيش جديد في الملف ده', c);
  if (c.mode === 'replace') fail('DIVERGED', 'الملف مش تكملة للي على الموبايل، فماينفعش يتدمج', c);
  return file.slice(local.length);
}
// الملف كله مكان اللي على الموبايل. store.js بيحفظ القديم على جنب الأول
export const planReplace = read;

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
