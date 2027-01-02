// النسخة الاحتياطية: ملف كامل، وفحص كل حركة قبل ما أي حاجة تتكتب.
import { fail } from './errors.js';
import { verifyChain, strip, bodyOf } from './chain.js';
import { checkIntegrity, NEWER } from './rules.js';
import { derive } from './derive.js';

const APP = 'daftar2', FORMAT = 10; // يزيد لما شكل الحركات يتغيّر. الأقدم بيرجع زي ما هو
// damaged: السلسلة مكسورة. الملف بيترفع لوحده عشان مافيش حاجة تضيع، ومابيرجعش مكان سليم
export const exportBook = (ledger, { damaged } = {}) => JSON.stringify({ app: APP, format: FORMAT, damaged, count: ledger.length, tip: ledger.at(-1)?.hash || '', ledger });

/* وصف النسخة على Drive من غير ما الملف يتفتح. book: رقم الدفتر، وهو رقم أول حركة فيه: ثابت عمره كله ومع الرجوع من نسخة،
   فنسخة دفتر تاني ماتتخلطش ولا تتمسح مكانه */
export const aboutBook = (ledger, damaged) => ({ book: ledger[0]?.id || '', count: ledger.length, tip: ledger.at(-1)?.hash || '', last: ledger.reduce((d, r) => r.date > d ? r.date : d, ''), damaged: !!damaged });

const through = (data, stream) => new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
export const pack = async text => new Uint8Array(await through(text, new CompressionStream('gzip')));
// نص، أو ملف مضغوط أو مش مضغوط زي ما الموبايل فتحه
async function unpack(file) {
  if (typeof file === 'string') return file;
  const bytes = new Uint8Array(await new Response(file).arrayBuffer());
  return new TextDecoder().decode(bytes[0] === 0x1f && bytes[1] === 0x8b ? await through(bytes, new DecompressionStream('gzip')) : bytes);
}

async function open(file) {
  let f;
  try { f = JSON.parse(await unpack(file)); } catch { fail('FILE', 'الملف مش نسخة سليمة'); }
  if (f?.app !== APP || !Array.isArray(f.ledger) || f.count !== f.ledger.length) fail('FILE', 'الملف مش نسخة من دفتر السماكة ٢');
  if (f.format > FORMAT) fail('UPDATE', NEWER);
  if (!Number.isInteger(f.format) || f.format < 1) fail('FILE', 'الملف مش نسخة سليمة');
  return f;
}
// حركات ملف متعلّم تالف زي ما هي. مابترجعش غير من recover.js، اللي بيفحص كل واحدة
export async function readDamaged(file) {
  const f = await open(file);
  if (!f.damaged || f.ledger.some(r => !r || typeof r !== 'object' || !Number.isInteger(r.seq))) fail('FILE', 'الملف مش نسخة سليمة');
  return f.ledger;
}
export async function readBook(file) {
  const f = await open(file);
  if (f.damaged) fail('CHAIN', 'النسخة دي متاخدة من سجل تالف. اختار نسخة سليمة');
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
export const inspectImport = async (local, text) => { const file = await readBook(text); return { ...compare(local, file), book: file[0]?.id }; };

// الحركات اللي تتزاد على الموبايل. دفترين اتفرّعوا مايتدمجوش، لأن التحصيل اللي اتكتب في الاتنين هيتحسب مرتين
export async function planImport(local, text) {
  const file = await readBook(text), c = compare(local, file);
  if (c.mode === 'nothing') fail('NOTHING', 'مافيش جديد في الملف ده', c);
  if (c.mode === 'replace') fail('DIVERGED', 'الملف مش تكملة للي على الموبايل، فماينفعش يتدمج', c);
  return file.slice(local.length);
}
// الملف كله مكان اللي على الموبايل. store.js بيحفظ القديم على جنب الأول
export const planReplace = readBook;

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
