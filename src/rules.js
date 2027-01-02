// شكل كل حركة وقواعد قبولها. أي حركة، من نموذج أو من استيراد، بتعدّي من هنا.
import { fail } from './errors.js';
import { isDate } from './dates.js';
import { commissionOf, farmCharge, ROUND_TO } from './money.js';
import { rootOf } from './ref.js';
import { FEED_SHAPES, FEED_EXTRA, checkFeedVoid, feedLinks, isParts, isUnits, isExtras, isTrips, tripsOf, OFFICE } from './feed-rules.js';
export { rootOf, OFFICE };

export const WH = 'WH';
export const NEWER = 'النسخة دي من إصدار أحدث. حدّث البرنامج الأول';
const EXT_FROM = ['#PURCHASE', '#REPLACE', '#EXT'];
const EXT_TO = ['#RECYCLE', '#REPLACE', '#LOSS', '#EXT'];
const WAREHOUSE_ONLY = ['#PURCHASE', '#RECYCLE', '#REPLACE'];
const KINDS = ['client', 'farm', 'merchant', 'driver', 'factory', 'route', 'feed_supplier', 'feed_type'];

const COMMON = { id: 'text', opId: 'text', type: 'text', date: 'date', createdAt: 'text', note: 'text?', replaces: 'text?', root: 'text?', seq: 'any?', prevHash: 'any?', hash: 'any?' };

const SHAPES = {
  entity: { entityId: 'text', kind: 'text', name: 'text', clientId: 'any?', place: 'text?', phone: 'text?', phones: 'names?', manager: 'text?', price: 'pos?', farmPrice: 'zero?', business: 'text?', fare: 'pos?', farmFare: 'zero?', isDefault: 'bool?', maker: 'bool?', noIce: 'bool?', num: 'ratio?', den: 'ratio?', archived: 'bool?', deleted: 'bool?' },
  company: { name: 'text?', phone: 'any?', logo: 'any?' },
  cycle_open: { farmId: 'farm' },
  settings: { driverDay: 'zero?', iceDay: 'zero?', lateDays: 'pos?', backupWarn: 'pos?', backupAuto: 'pos?', num: 'ratio?', den: 'ratio?', boxCounts: 'counts?', iceCounts: 'counts?', farmItems: 'names?', companyItems: 'names?', discountReasons: 'names?', plus: 'names?', feedOverPct: 'ratio?', feedInSettle: 'bool?', feedItems: 'names?', feedOfficeItems: 'names?', feedUnits: 'units?', feedHaulItems: 'names?', feedPlus: 'names?' },
  sale: { farmId: 'farm', merchantId: 'merchant', driverId: 'driver?', boxes: 'zero', empties: 'pos?', amount: 'zero', lateTo: 'text?' }, // empties: بكش فارغ راح مع الفاتورة على نفس العربية، فوق boxes
  collection: { merchantId: 'merchant', amount: 'pos' },
  discount: { merchantId: 'merchant', amount: 'pos', kind: 'text' },
  farm_payment: { farmId: 'farm', amount: 'pos' },
  farm_collection: { farmId: 'farm', amount: 'pos' }, // العميل دفع اللي عليه
  driver_advance: { driverId: 'driver', amount: 'pos' },
  driver_payment: { driverId: 'driver', amount: 'pos' },
  factory_payment: { factoryId: 'factory', amount: 'pos' },
  ice: { factoryId: 'factory', farmId: 'farm', driverId: 'driver?', qty: 'pos', supplierPrice: 'pos', farmPrice: 'zero', confirmed: 'bool?' },
  trip: { driverId: 'driver', routeId: 'route?', farmId: 'farm?', supplierFare: 'pos', farmFare: 'zero?', suggested: 'bool?' },
  trip_dismiss: { driverId: 'driver', farmId: 'farm' },
  ice_dismiss: { farmId: 'farm' },
  expense: { category: 'text', farmId: 'farm', driverId: 'driver?', amount: 'pos' },
  expense_cut: { farmId: 'farm', amount: 'pos' },
  company_expense: { category: 'text', amount: 'pos' },
  forgive: { entityId: 'any', amount: 'int' },
  box: { from: 'text', to: 'text', intact: 'zero', damaged: 'zero', unsorted: 'pos?', driverId: 'driver?', negligence: 'bool?', cost: 'pos?' },
  box_swap: { damaged: 'pos', intact: 'zero', cost: 'pos?' }, // تالف خرج من المخزن، والسليم اللي دخل بداله بأي عدد أو صفر
  box_fix: { to: 'text', count: 'pos' },
  audit: { loc: 'loc', intact: 'zero', damaged: 'zero?' },
  driver_damage_clear: { driverId: 'driver', count: 'pos' },
  opening_cash: { entityId: 'any', amount: 'int', recent: 'zero?' },
  opening_box: { loc: 'loc', intact: 'int', damaged: 'int?' },
  settlement: { farmId: 'farm', cycleId: 'text', num: 'ratio', den: 'ratio', round: 'pos', fix: 'text?', sales: 'list', total: 'pos', costs: 'roots', costTotal: 'zero', autoCommission: 'zero', commission: 'zero', reason: 'text?' },
  settlement_confirm: { settlementId: 'text', farmId: 'farm', total: 'zero', commission: 'zero', costTotal: 'zero', closed: 'int', kept: 'int?' }, // فرق اللي كان اتدفع: closed اتحاسبنا عليه بره · kept لسه في حسابه
  commission_adjust: { settlementId: 'text', farmId: 'farm', saleRoot: 'text?', amount: 'int', manual: 'int?', num: 'ratio?', den: 'ratio?', reason: 'text?' }, // saleRoot: بسبب بيعة · manual: المستخدم عدّل عمولة التصفية نفسها، والفرق عن الآلي
  settlement_reason: { settlementId: 'text', farmId: 'farm', reason: 'text' },
  late_cost: { settlementId: 'text', farmId: 'farm', costRoot: 'text', diff: 'bool?' }, // diff: ده بند «فرق المصاريف» بتاع التصفية
  day_confirm: { farmId: 'farm', items: 'roots' },
  day_delivery: { lastId: 'text', shape: 'shape?' }, // اتسلّم اليوم ده. lastId آخر حركة في السجل وقتها
  agreement: { entityId: 'any', lastId: 'text', amount: 'int', boxes: 'int' }, // اتفقنا مع الجهة على رصيدها لحد date
  report_shape: { report: 'text', shape: 'shape' },
  alert_ignore: { key: 'text', print: 'text?' }, // print حالة التنبيه وقتها. من غيره = إظهاره تاني
  period_lock: { until: 'any' },
  season: { name: 'text' },
  ...FEED_SHAPES,
  void: { voidOf: 'text' },
  undo: { undoOf: 'text' },
};
const NOT_EDITABLE = ['entity', 'company', 'settings', 'day_confirm', 'settlement', 'commission_adjust', 'settlement_reason', 'late_cost', 'feed_close', 'day_delivery', 'agreement', 'report_shape', 'alert_ignore', 'period_lock', 'season', 'void', 'undo'];
const NOT_VOIDABLE = ['entity', 'company', 'settings', 'day_confirm', 'commission_adjust', 'settlement_reason', 'late_cost', 'report_shape', 'alert_ignore', 'period_lock', 'season', 'void', 'undo'];
const LOCK_FREE = ['entity', 'company', 'settings', 'day_delivery', 'agreement', 'report_shape', 'alert_ignore', 'period_lock', 'season', 'undo'];

/* ---- الفهرس: إيه عايش، وإيه متغطّي بتصفية، والقفل لحد إمتى ---- */
export const newIndex = () => ({ recs: new Map(), order: new Map(), dead: new Set(), current: new Map(), entities: new Map(), covered: new Map(), cycles: new Map(), lateSales: new Map(), lateCosts: new Map(), dayConfirms: new Map(), reasons: new Map(), openings: new Map(), confirms: new Map(), terms: new Map(), diffs: new Map(), paidFixes: [], at: new Map(), company: {}, settings: {}, shapes: new Map(), ignored: new Map(), lastId: null, lockedUntil: '', undone: new Set(), lastOp: null });

const COMPANY = ['name', 'phone', 'logo'], DAYS = ['driverDay', 'iceDay'];
// بداية الإعدادات. النسبة الفاضية معناها ٤ على ٩٦، و plus و feedPlus (زر + في العلف) الفاضية معناها ترتيب الشاشة
const DEFAULTS = { driverDay: 4, iceDay: 5, lateDays: 7, backupWarn: 10, backupAuto: 20, num: 4, den: 96, boxCounts: [70, 84, 60], iceCounts: [60, 70, 90],
  farmItems: ['عمال', 'نثريات'], companyItems: ['إيجار', 'مرتبات', 'كهربا', 'بنزين', 'أخرى'], discountReasons: ['سماح', 'خصم بضاعة', 'فرق حساب'], plus: [],
  feedOverPct: 2, feedInSettle: false, feedItems: ['دُرة', 'صويا', 'شكاير', 'أجرة تصنيع'], feedOfficeItems: ['نقل مكونات', 'مواصلات', 'مصاريف شخصية'], feedUnits: [],
  feedHaulItems: null, feedPlus: [] }; // feedHaulItems: أسامي بنود النقل، وفاضية يعني المالك لسه ما علّمش، والشاشة بتبدأ من الاسم
const SETTINGS = Object.keys(DEFAULTS);
// كل حقل بآخر قيمة ليه في ترتيب السجل، مش بالساعة لأنها ممكن تكون غلط. وتغيير التليفون مايكررش اللوجو
function latest(into, keys, r) { for (const k of keys) if (r[k] !== undefined) into[k] = r[k]; }
export const settingsOf = x => ({ ...DEFAULTS, ...x.settings });
const SHAPE_MAX = 50000;
const LOGO_MAX = 300000; // حروف، يعني حوالي ٢٢٠ كيلو. الشاشة تصغّر الصورة قبل ما تبعتها
export const companyOf = x => Object.fromEntries(COMPANY.map(k => [k, x.company[k] ?? '']));

const openingKey = r => r.type === 'opening_cash' ? 'cash:' + r.entityId : r.type === 'opening_box' ? 'box:' + r.loc : r.type === 'opening_feed' ? 'feed:' + r.supplierId : null;

export const dayKey = r => r.date + '|' + r.farmId;

// بيعات التصفية: اللي كانت فيها، واللي اتنست واتكتبت عليها بعدين
const saleRoots = (x, st) => [...st.sales, ...(x.lateSales.get(st.id) || [])];
// مصاريف التصفية: اللي كانت فيها، واللي اتكتبت متأخر على تطليعاتها
const costRoots = (x, st) => [...st.costs, ...(x.lateCosts.get(st.id) || [])];

// نسبة التصفية وفرق عمولتها اليدوي دلوقتي، بعد أي تعديل عليها
export const termsOf = (x, st) => ({ num: st.num, den: st.den, manual: st.commission - st.autoCommission, ...x.terms.get(st.id), round: st.round });
// بند فرق المصاريف بتاع التصفية، لو عايش
export const diffOf = (x, stId) => x.current.get(x.diffs.get(stId));
// دفعة مزرعة اتغيّر مبلغها أو مزرعتها أو اتلغت: التأكيدات اللي اتعملت وهي موجودة محتاجة تتراجع
const paidFix = (x, t, r) => { if (['farm_payment', 'farm_collection'].includes(t?.type) && (r.amount !== t.amount || r.farmId !== t.farmId)) x.paidFixes.push({ farmId: t.farmId, root: rootOf(t), at: x.recs.size }); };

export function indexAdd(x, r) {
  x.recs.set(r.id, r);
  const root = rootOf(r), was = x.recs.get(r.replaces);
  // ترتيب الدفعة من أول ما اتكتبت، والتأكيد من آخر مرة الاختيار اتغيّر فيها
  if (['farm_payment', 'farm_collection', 'settlement_confirm'].includes(r.type)) x.at.set(r.id, was && (r.type !== 'settlement_confirm' || was.closed === r.closed) ? x.at.get(was.id) : x.recs.size);
  // التعديل ياخد ترتيب الأصل، عشان تعديل بيان ماينقلش الحركة بعد جرد نفس اليوم
  if (!x.order.has(root)) x.order.set(root, x.order.size);
  x.lastOp = r.opId;
  x.lastId = r.id;
  if (r.type === 'entity') x.entities.set(r.entityId, r);
  else if (r.type === 'company') latest(x.company, COMPANY, r);
  else if (r.type === 'alert_ignore') { if (r.print) x.ignored.set(r.key, r.print); else x.ignored.delete(r.key);
  } else if (r.type === 'report_shape') x.shapes.set(r.report, r.shape);
  else if (r.type === 'settings') { latest(x.settings, SETTINGS, r);
  } else if (r.type === 'period_lock') x.lockedUntil = r.until;
  else if (r.type === 'void') {
    const t = x.recs.get(r.voidOf);
    x.dead.add(r.voidOf);
    paidFix(x, t, r);
    if (t) {
      x.current.delete(rootOf(t));
      if (openingKey(t)) x.openings.delete(openingKey(t));
      if (t.type === 'settlement') {
        [...saleRoots(x, t), ...costRoots(x, t)].forEach(s => x.covered.delete(s));
        x.cycles.set(t.farmId, t.cycleId); // إلغاء التصفية يفتح دورتها
      }
      if (t.type === 'cycle_open') x.cycles.delete(t.farmId);
      if (t.type === 'settlement_confirm') x.confirms.get(t.settlementId).pop();
    }
    return x;
  }
  if (r.replaces) {
    const t = x.recs.get(r.replaces);
    x.dead.add(r.replaces);
    paidFix(x, t, r);
    if (t && openingKey(t)) x.openings.delete(openingKey(t));
  }
  x.current.set(root, r);
  if (openingKey(r)) x.openings.set(openingKey(r), r.id);
  if (r.type === 'cycle_open') x.cycles.set(r.farmId, root);
  if (r.type === 'settlement') {
    [...r.sales, ...r.costs].forEach(s => x.covered.set(s, r.id));
    x.cycles.delete(r.farmId);
    if (r.fix) x.diffs.set(r.id, r.fix);
  }
  if (r.manual !== undefined) {
    x.terms.set(r.settlementId, { num: r.num, den: r.den, manual: r.manual });
    x.reasons.set(r.settlementId, r.reason);
  }
  if (r.type === 'sale' && r.lateTo && !r.replaces) { x.covered.set(root, r.lateTo); x.lateSales.set(r.lateTo, [...(x.lateSales.get(r.lateTo) || []), root]); }
  if (r.type === 'settlement_reason') x.reasons.set(r.settlementId, r.reason);
  if (r.type === 'day_confirm') x.dayConfirms.set(dayKey(r), r);
  if (r.type === 'late_cost') { if (r.diff) x.diffs.set(r.settlementId, r.costRoot); x.covered.set(r.costRoot, r.settlementId); x.lateCosts.set(r.settlementId, [...(x.lateCosts.get(r.settlementId) || []), r.costRoot]); }
  if (r.type === 'settlement_confirm') {
    const was = x.confirms.get(r.settlementId) || [];
    x.confirms.set(r.settlementId, r.replaces ? was.map(c => c.id === r.replaces ? r : c) : [...was, r]);
  }
  return x;
}

/* التراجع: حركة واحدة بتشيل أثر آخر عملية كلها، كأنها ماحصلتش. حركات العملية بتفضل في السجل.
   بيرجّع السجل الفعّال من غير المتراجع عنه. strict: تراجع عن حاجة غير آخر عملية = غلط */
function effective(ledger, strict) {
  const stack = [], undone = new Set(), dropped = new Set();
  for (const r of ledger) {
    if (r.type === 'undo') {
      if (stack.at(-1) === r.undoOf) undone.add(stack.pop());
      else if (strict) fail('NOT_LAST', 'تراجع عن عملية مش الأخيرة');
    } else if (stack.at(-1) !== r.opId) stack.push(r.opId);
  }
  const list = ledger.filter(r => r.type !== 'undo' && !undone.has(r.opId) || (dropped.add(r.id), false));
  return { list, dropped, lastOp: stack.at(-1) ?? null };
}
export function buildIndex(ledger) {
  const { list, dropped, lastOp } = effective(ledger);
  return Object.assign(list.reduce(indexAdd, newIndex()), { undone: dropped, lastOp, lastId: ledger.at(-1)?.id ?? null });
}

/* ---- القبول ---- */
const isInt = v => Number.isSafeInteger(v);
const CHECK = {
  any: () => true,
  text: v => (typeof v === 'string' && v.trim() !== '') || 'نص فاضي',
  bool: v => typeof v === 'boolean' || 'لازم نعم أو لأ',
  date: v => isDate(v) || 'تاريخ غلط',
  int: v => isInt(v) || 'لازم عدد صحيح بالقرش أو بالصندوق',
  zero: v => (isInt(v) && v >= 0) || 'لازم عدد صحيح بالقرش أو بالصندوق، ومش سالب',
  pos: v => (isInt(v) && v > 0) || 'لازم عدد صحيح بالقرش أو بالصندوق، وأكبر من صفر',
  ratio: v => (typeof v === 'number' && v > 0 && Number.isFinite(v) && Math.abs(Math.round(v * 100) - v * 100) < 1e-6) || 'نسبة غلط',
  roots: v => (Array.isArray(v) && new Set(v).size === v.length) || 'قائمة متكررة',
  names: v => (Array.isArray(v) && v.length <= 100 && new Set(v).size === v.length && v.every(n => typeof n === 'string' && n.trim())) || 'قايمة أسامي غلط',
  counts: v => (Array.isArray(v) && v.length <= 100 && new Set(v).size === v.length && v.every(n => isInt(n) && n > 0)) || 'قايمة أعداد غلط',
  // شكل ورقة: كائن من الشاشة، والمحرك بيحفظه ومابيفسّروش
  shape: v => (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length <= SHAPE_MAX) || 'شكل الورقة غلط أو كبير',
  parts: isParts,
  units: isUnits,
  extras: isExtras,
  trips: isTrips,
  list: v => (Array.isArray(v) && v.length > 0 && new Set(v).size === v.length) || 'قائمة فاضية أو متكررة',
};

function entity(x, id, kind, key, deletedOk) {
  const e = x.entities.get(id);
  if (!e || (kind && e.kind !== kind)) fail('PARTY', `${key}: جهة مش موجودة`);
  if (e.deleted && !deletedOk) fail('PARTY', `${e.name}: جهة محذوفة`);
  return e;
}
function location(x, id, key, deletedOk) {
  if (id === WH) return;
  const e = entity(x, id, null, key, deletedOk);
  if (e.kind !== 'farm' && e.kind !== 'merchant') fail('BOX', `${e.name}: مالوش عهدة بكش`);
}

function checkShape(x, r, lax) {
  const was = r.replaces && x.recs.get(r.replaces);
  // في ملف راجع: السلسلة سليمة، فالحاجة المجهولة من إصدار أحدث
  const unknown = (code, text) => lax ? fail('UPDATE', NEWER) : fail(code, text);
  const shape = Object.hasOwn(SHAPES, r.type) ? SHAPES[r.type] : unknown('TYPE', `نوع حركة مش معروف: ${r.type}`);
  for (const k of Object.keys(r)) if (!(k in shape) && !(k in COMMON)) unknown('FIELD', `حقل مش معروف: ${k}`);
  for (const [k, spec] of [...Object.entries(COMMON), ...Object.entries(shape)]) {
    const kind = spec.replace('?', '');
    if (r[k] === undefined) { if (kind === spec && kind !== 'any') fail('FIELD', `ناقص: ${k}`); continue; }
    if (KINDS.includes(kind)) entity(x, r[k], kind, k, lax || (was && was[k] === r[k])); // تعديل حركة قديمة على جهة اتحذفت بعدها
    else if (kind === 'supplier') { if (r[k] !== OFFICE) entity(x, r[k], 'feed_supplier', k, lax || (was && was[k] === r[k])); }
    else if (kind === 'loc') location(x, r[k], k, lax);
    else { const ok = CHECK[kind](r[k]); if (ok !== true) fail('FIELD', `${k}: ${ok}`); }
    if (kind === 'trips') for (const t of r[k]) for (const [f, what] of [['driverId', 'driver'], ['routeId', 'route']])
      if (t[f] !== undefined) entity(x, t[f], what, f, lax || (was && tripsOf(was).some(o => o[f] === t[f])));
  }
}

// كل عميل ليه مزرعة افتراضية واحدة دايماً، والمزرعة ماتتنقلش لعميل تاني لأن رصيدها وتاريخها معاها
function checkFarm(x, r, old) {
  if (old && old.clientId !== r.clientId) fail('PARTY', 'عميل المزرعة مايتغيّرش');
  const client = x.entities.get(r.clientId);
  if (client?.kind !== 'client') fail('PARTY', 'المزرعة لازم لها عميل');
  if (client.deleted) { if (!r.deleted) fail('PARTY', `${client.name}: جهة محذوفة`); return; }
  if (r.isDefault && !r.archived && !r.deleted) return;
  if (!defaultFarmIn(x, r.clientId, r.entityId)) fail('DEFAULT', 'دي المزرعة الافتراضية. اختار واحدة تانية افتراضية الأول');
}
// بيعات المزرعة اللي لسه ماتصفّتش
const openSales = (x, farmId) => [...x.current].filter(([root, r]) => r.type === 'sale' && r.farmId === farmId && !x.covered.has(root));
// مدة دورة التصفية، وبيعة منسية جواها تتكتب عليها
export const inCycleOf = (x, st, date) => date >= x.current.get(st.cycleId).date && date <= st.date;

export function defaultFarmIn(x, clientId, except) {
  for (const e of x.entities.values()) if (e.kind === 'farm' && e.clientId === clientId && e.isDefault && !e.deleted && !e.archived && e.entityId !== except) return e;
}

// نقطة الورقة هي آخر السجل دايماً، فعمرها ما تقع في نص عملية
function onLast(x, r) { if (r.lastId !== x.lastId) fail('STALE', 'السجل اتغيّر بعد اللي شفته. بص على الورقة تاني'); }
const needNote = r => { if (!r.note || !r.note.trim()) fail('NOTE', 'لازم بيان'); };

const EXTRA = {
  ...FEED_EXTRA,
  entity(x, r) {
    if (!KINDS.includes(r.kind)) fail('PARTY', 'نوع جهة مش معروف');
    if (r.entityId === WH || r.entityId === OFFICE || r.entityId.startsWith('#')) fail('PARTY', 'رقم جهة محجوز');
    if (r.kind !== 'factory' && (r.price || r.farmPrice !== undefined)) fail('FIELD', 'سعر الشراء وسعر العميل لبيانات المصنع بس');
    if (r.kind === 'route') {
      if (r.business !== 'fish' && r.business !== 'feed') fail('FIELD', 'المشوار سمك ولا علف؟');
      if (!r.fare && !r.deleted) fail('FIELD', 'المشوار محتاج سعر');
    } else if (r.business || r.fare || r.farmFare !== undefined) fail('FIELD', 'النشاط والسعر دول لنوع المشوار بس');
    const old = x.entities.get(r.entityId);
    if (r.kind === 'farm') checkFarm(x, r, old);
    else if (r.clientId) fail('PARTY', 'العميل بيتحدد للمزرعة بس');
    if (r.isDefault !== undefined && r.kind !== 'farm' && r.kind !== 'route') fail('FIELD', 'الافتراضي للمزرعة ونوع المشوار بس');
    if (r.maker !== undefined && r.kind !== 'feed_supplier') fail('FIELD', 'المصنّع من موردين العلف بس');
    if (r.noIce !== undefined && r.kind !== 'farm') fail('FIELD', '«مابتاخدش تلج» للمزرعة بس');
    if (r.manager !== undefined && r.kind !== 'merchant') fail('FIELD', 'المسئول للمبيع بس');
    if (r.phones !== undefined && (r.kind !== 'driver' || !r.phones.length)) fail('FIELD', 'أكتر من رقم للسواق بس'); // phone هو الأول، وphones الزيادة
    if (old && old.kind !== r.kind) fail('PARTY', 'نوع الجهة مايتغيّرش');
  },
  company(x, r) {
    if (COMPANY.every(k => r[k] === undefined)) fail('EMPTY', 'مافيش حاجة اتغيّرت');
    if (r.phone !== undefined && typeof r.phone !== 'string') fail('FIELD', 'رقم التواصل غلط');
    if (r.logo === undefined || r.logo === '') return;
    if (typeof r.logo !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(r.logo)) fail('FIELD', 'اللوجو لازم صورة PNG أو JPG أو WebP');
    if (r.logo.length > LOGO_MAX) fail('FIELD', 'اللوجو كبير');
  },
  cycle_open(x, r) {
    const root = rootOf(r), now = x.cycles.get(r.farmId);
    if (r.replaces) {
      if (x.recs.get(r.replaces).farmId !== r.farmId) fail('CYCLE', 'مزرعة الدورة ماتتغيّرش');
      if (now !== root) fail('CYCLE', 'دي دورة متصفّية');
      if (openSales(x, r.farmId).some(([, s]) => s.date < r.date)) fail('CYCLE', 'فيه بيع قبل بداية الدورة دي');
    } else if (now) fail('CYCLE', 'المزرعة ليها دورة مفتوحة');
  },
  sale(x, r) {
    if (!r.amount && !r.boxes) fail('EMPTY', 'بيعة من غير سعر ومن غير بكش');
    if (x.covered.has(rootOf(r))) return;
    if (r.lateTo && !r.replaces) {
      const st = x.recs.get(r.lateTo);
      if (!st || st.type !== 'settlement' || x.dead.has(st.id) || st.farmId !== r.farmId || !r.amount || !inCycleOf(x, st, r.date)) fail('SETTLE', 'بيعة منسية على تصفية مش مظبوطة');
      return;
    }
    const c = x.current.get(x.cycles.get(r.farmId));
    if (!c || c.date > r.date) fail('NO_CYCLE', 'المزرعة مالهاش دورة مفتوحة في التاريخ ده', { farmId: r.farmId, start: c?.date ?? null, settled: null });
  },
  discount(x, r) {
    if (r.kind !== 'discount' && r.kind !== 'bad_debt') fail('FIELD', 'خصم ولا دين معدوم؟');
    needNote(r);
  },
  trip(x, r) {
    if (!!r.farmId !== (r.farmFare !== undefined)) fail('FIELD', 'سعر المزرعة محتاج مزرعة، والعكس');
    if (r.routeId && x.entities.get(r.routeId).business !== 'fish') fail('FIELD', 'المشوار ده خاص بالعلف');
  },
  ice_dismiss(x, r) {
    for (const c of x.current.values()) if (c.farmId === r.farmId && c.date === r.date && rootOf(c) !== rootOf(r)) {
      if (c.type === 'ice') fail('DAY', 'المزرعة عليها تلج في اليوم ده');
      if (c.type === 'ice_dismiss') fail('DAY', '«مافيش تلج» متسجّل للمزرعة في اليوم ده');
    }
  },
  settings(x, r) {
    const v = DAYS.map(k => r[k]).filter(d => d !== undefined);
    if (!SETTINGS.some(k => r[k] !== undefined)) fail('EMPTY', 'مافيش حاجة اتغيّرت');
    if (v.some(d => d > 6)) fail('FIELD', 'يوم الأسبوع غلط');
    if (!r.num !== !r.den) fail('FIELD', 'النسبة محتاجة الرقمين');
    if (r.lateDays > 365) fail('FIELD', 'عدد أيام التأخير لحد ٣٦٥');
    const now = settingsOf(x);
    if ((r.backupWarn ?? now.backupWarn) > (r.backupAuto ?? now.backupAuto)) fail('FIELD', 'تنبيه النسخة لازم ييجي قبل معاد النسخة نفسها');
  },
  day_delivery: onLast,
  agreement(x, r) {
    if (!['merchant', 'farm', 'driver', 'factory'].includes(entity(x, r.entityId, null, 'entityId').kind)) fail('PARTY', 'الجهة دي مالهاش رصيد يتراجع');
    onLast(x, r);
  },
  expense_cut(x, r) { needNote(r); },
  forgive(x, r) {
    const { kind } = entity(x, r.entityId, null, 'entityId');
    if (kind !== 'merchant' && kind !== 'driver') fail('PARTY', 'السماح للمبيع والسواق بس');
    if (!r.amount) fail('EMPTY', 'مافيش باقي يتقفل');
    needNote(r);
  },
  box(x, r) {
    const { from, to } = r;
    if (from === to) fail('BOX', 'الطرفين نفس المكان');
    const extFrom = EXT_FROM.includes(from), extTo = EXT_TO.includes(to);
    if (!extFrom) location(x, from, 'from');
    if (!extTo) location(x, to, 'to');
    if ((WAREHOUSE_ONLY.includes(from) && to !== WH) || (WAREHOUSE_ONLY.includes(to) && from !== WH) || (extFrom && extTo)) fail('BOX', 'الحركة دي مع المخزن بس');
    if (r.unsorted) {
      if (to !== WH) fail('BOX', 'من غير فرز للوارد المخزن بس');
      if (extFrom) fail('BOX', 'من غير فرز للوارد من مزرعة أو مبيع بس');
      if (r.intact || r.damaged) fail('BOX', 'اكتب الإجمالي، أو السليم والتالف. مش الاتنين');
      if (r.negligence) fail('BOX', 'الإهمال بيتكتب مع الفرز');
      return;
    }
    if (!r.intact && !r.damaged) fail('EMPTY', 'اكتب عدد الصناديق');
    const damagedOk = to === WH ? from !== '#PURCHASE' : from === WH && extTo;
    if (r.damaged && !damagedOk) fail('BOX', 'التالف مايدخلش عهدة جهة، مكانه المخزن');
    if (r.negligence && !(r.driverId && r.damaged && to === WH)) fail('BOX', 'الإهمال محتاج سواق وتالف راجع المخزن');
    if (r.cost && from !== '#PURCHASE') fail('BOX', 'التمن مع شراء البكش بس');
  },
  box_fix(x, r) { if (r.to !== 'intact' && r.to !== 'damaged') fail('BOX', 'سليم ولا تالف؟'); },
  audit(x, r) { if (r.damaged !== undefined && r.loc !== WH) fail('BOX', 'التالف يتعدّ في المخزن بس'); },
  opening_cash(x, r) {
    const { kind } = entity(x, r.entityId, null, 'entityId');
    if (kind === 'route') fail('PARTY', 'المشوار مالوش رصيد');
    if (kind === 'feed_supplier') fail('PARTY', 'مورد العلف رصيد بدايته في العلف');
    if (kind === 'feed_type') fail('PARTY', 'نوع العلف مالوش رصيد');
    if (kind === 'client') fail('PARTY', 'العميل مالوش رصيد لوحده، الرصيد على مزرعته');
    if (r.recent && kind !== 'merchant') fail('PARTY', 'جزء آخر الأيام للمبيع بس');
    if (r.recent > Math.max(0, r.amount)) fail('FIELD', 'جزء آخر الأيام أكبر من الرصيد نفسه');
  },
  opening_box(x, r) { if (r.damaged && r.loc !== WH) fail('BOX', 'التالف في المخزن بس'); },
  settlement(x, r) {
    if (x.cycles.get(r.farmId) !== r.cycleId) fail('SETTLE', 'المزرعة مالهاش دورة مفتوحة');
    if (openSales(x, r.farmId).some(([root]) => !r.sales.includes(root))) fail('SETTLE', 'التصفية بتقفل الدورة، فلازم كل بيع الدورة يبقى فيها');
    let total = 0;
    for (const root of r.sales) {
      const s = x.current.get(root);
      if (!s || s.type !== 'sale' || s.farmId !== r.farmId || s.date > r.date) fail('SETTLE', 'بيعة في التصفية مش مظبوطة');
      if (!s.amount) fail('DRAFTS', 'فيه بيعة من غير سعر', { ids: [s.id] });
      if (x.covered.has(root)) fail('SETTLE', 'بيعة متصفّية قبل كده');
      total += s.amount;
    }
    let costs = 0;
    for (const root of r.costs) {
      const c = x.current.get(root), charge = c && farmCharge(c);
      if (charge === undefined || c.farmId !== r.farmId || c.date > r.date || x.covered.has(root)) fail('SETTLE', 'مصروف في التصفية مش مظبوط');
      costs += charge;
    }
    if (costs !== r.costTotal || total !== r.total || commissionOf(total, r.num, r.den) !== r.autoCommission || r.round !== ROUND_TO) fail('SETTLE', 'حساب التصفية مش مطابق للبيعات');
    if (r.commission !== r.autoCommission && !r.reason) fail('REASON', 'العمولة اتغيّرت باليد: اكتب السبب');
  },
  // كلام بس: مابيلمسش رقم ولا بيطلب تأكيد
  settlement_reason(x, r) {
    const st = x.recs.get(r.settlementId);
    if (st?.type !== 'settlement' || x.dead.has(st.id) || st.farmId !== r.farmId || st.date !== r.date) fail('TARGET', 'التصفية مش موجودة أو اتلغت');
    if (!st.reason && !x.terms.get(st.id)?.manual) fail('SETTLE', 'عمولة التصفية دي ماتغيّرتش باليد، فمالهاش سبب');
  },
  commission_adjust(x, r) {
    const st = x.recs.get(r.settlementId);
    if (!st || st.type !== 'settlement' || x.dead.has(st.id) || st.farmId !== r.farmId) fail('SETTLE', 'فرق عمولة من غير تصفية');
    if (r.manual === undefined) {
      if (!saleRoots(x, st).includes(r.saleRoot) || !r.amount || r.num || r.den || r.reason) fail('SETTLE', 'فرق عمولة من غير بيعة');
      return;
    }
    const now = [...x.current.values()].reduce((t, c) => c.type === 'commission_adjust' && c.settlementId === st.id ? t + c.amount : t, st.commission) + r.amount;
    if (r.saleRoot || !r.num || !r.den || now < 0 || now !== commissionOf(settledNow(x, st).total, r.num, r.den, st.round) + r.manual) fail('SETTLE', 'حساب العمولة مش مطابق للبيعات');
    if (r.manual && !r.reason) fail('REASON', 'العمولة اتغيّرت باليد: اكتب السبب');
  },
  day_confirm(x, r) {
    for (const id of r.items) {
      const c = x.recs.get(id);
      if (!c || x.dead.has(id) || farmCharge(c) === undefined || dayKey(c) !== dayKey(r)) fail('DAY', 'مصروف مش من مصاريف اليوم ده');
    }
  },
  late_cost(x, r) {
    const st = x.recs.get(r.settlementId), c = x.current.get(r.costRoot);
    if (!st || st.type !== 'settlement' || x.dead.has(st.id) || st.farmId !== r.farmId || !c || farmCharge(c) === undefined || c.farmId !== r.farmId || c.date > st.date || x.covered.has(r.costRoot)) fail('SETTLE', 'مصروف متأخر على تصفية مش مظبوطة');
  },
  settlement_confirm(x, r) {
    if (r.closed && r.kept) fail('SETTLE', 'الفرق يا اتحاسبتوا عليه يا لسه في حسابه');
    if (r.replaces) { // الاختيار والبيان بس، والأرقام اللي اتأكدت ثابتة
      const t = x.recs.get(r.replaces);
      if (['settlementId', 'farmId', 'date', 'total', 'commission', 'costTotal'].some(k => t[k] !== r[k]) || t.closed + (t.kept || 0) !== r.closed + (r.kept || 0)) fail('SETTLE', 'أرقام التأكيد ماتتغيّرش');
      return;
    }
    const st = x.recs.get(r.settlementId);
    if (!st || st.type !== 'settlement' || x.dead.has(st.id) || st.farmId !== r.farmId) fail('SETTLE', 'تأكيد من غير تصفية');
    const now = settledNow(x, st);
    if (now.total !== r.total || now.costTotal !== r.costTotal) fail('SETTLE', 'حساب التأكيد مش مطابق للبيعات');
  },
  period_lock(x, r) { if (r.until !== '' && !isDate(r.until)) fail('FIELD', 'until: تاريخ غلط'); },
};

// إجمالي بيعات ومصاريف التصفية بأرقامها دلوقتي، بعد أي تعديل
export function settledNow(x, st) {
  const sum = (roots, f) => roots.reduce((t, root) => { const c = x.current.get(root); return t + (c ? f(c) : 0); }, 0);
  return { total: sum(saleRoots(x, st), c => c.amount), costTotal: sum(costRoots(x, st), farmCharge) };
}
function checkVoid(x, t) {
  checkFeedVoid(x, t);
  if (t.type === 'cycle_open') {
    if (x.cycles.get(t.farmId) !== rootOf(t)) fail('CYCLE', 'دي دورة متصفّية');
    if (openSales(x, t.farmId).length) fail('CYCLE', 'الدورة فيها بيع. تتقفل بالتصفية');
  }
  if (t.type === 'settlement' && x.cycles.has(t.farmId)) fail('CYCLE', 'فيه دورة أجدد مفتوحة للمزرعة. لو فاضية الغيها الأول');
  const done = x.confirms.get(t.type === 'settlement' ? t.id : t.settlementId) || [];
  if (t.type === 'settlement' && done.reduce((t, c) => t + c.closed, 0)) fail('SETTLE', 'التصفية دي فرقها اتحاسب بره البرنامج. الغي التأكيد الأول');
  if (t.type === 'settlement_confirm' && done.at(-1).id !== t.id) fail('SETTLE', 'آخر تأكيد بس هو اللي يتلغي');
}
function checkLock(x, date) {
  if (x.lockedUntil && date <= x.lockedUntil) fail('LOCKED', `الفترة لحد ${x.lockedUntil} مقفولة`);
}
export function aliveTarget(x, id, blocked) {
  const t = x.recs.get(id);
  if (!t) fail('TARGET', 'الحركة مش موجودة');
  if (blocked.includes(t.type)) fail('TARGET', 'الحركة دي مابتتعدّلش من هنا');
  if (x.dead.has(id)) fail('TARGET', 'الحركة دي اتعدّلت أو اتلغت قبل كده');
  checkLock(x, t.date);
  return t;
}
export const editTarget = (x, id) => aliveTarget(x, id, NOT_EDITABLE);
export const voidTarget = (x, id) => aliveTarget(x, id, NOT_VOIDABLE);

export function checkNext(x, r) {
  checkShape(x, r);
  if (x.recs.has(r.id) || x.undone.has(r.id)) fail('ID', 'رقم حركة متكرر');
  if (r.type === 'undo') { if (!x.lastOp || r.undoOf !== x.lastOp) fail('NOT_LAST', 'التراجع عن آخر عملية بس'); return; }
  if (!LOCK_FREE.includes(r.type)) checkLock(x, r.date);
  if (r.type === 'void') return checkVoid(x, voidTarget(x, r.voidOf));
  if (r.replaces) {
    const t = editTarget(x, r.replaces);
    if (t.type !== r.type || r.root !== rootOf(t)) fail('TARGET', 'التعديل مش من نوع الأصل');
    if (r.type === 'sale' && x.covered.has(r.root)) {
      if (!r.amount) fail('SETTLE', 'البيعة متصفّية، ماينفعش تبقى من غير سعر');
      if (!inCycleOf(x, x.recs.get(x.covered.get(r.root)), r.date)) fail('SETTLE', 'البيعة متصفّية، فتاريخها لازم يفضل جوه مدة دورتها');
      if (r.farmId !== t.farmId) fail('SETTLE', 'البيعة متصفّية: عشان تغيّر المزرعة الغيها وسجّلها من جديد');
    }
    if (r.type !== 'sale' && x.covered.has(r.root) && (r.farmId !== t.farmId)) fail('SETTLE', 'المصروف متصفّي: عشان تغيّر المزرعة الغيه وسجّله من جديد');
    if (t.confirmed && !r.confirmed && x.covered.has(r.root)) fail('SETTLE', 'التلج متصفّي: عشان تشيله من على المزرعة الغيه');
  } else if (r.root) fail('TARGET', 'أصل من غير تعديل');
  else if (r.confirmed) fail('FIELD', 'التلج بيتسجّل الأول، والتأكيد لوحده');
  EXTRA[r.type]?.(x, r);
  const key = openingKey(r), has = key && x.openings.get(key);
  if (has && has !== r.replaces) fail('OPENING', 'الجهة ليها رصيد افتتاحي، عدّله بدل ما تضيف تاني');
}

// يا كل الحركات تتقبل يا ولا واحدة. السجل القديم مابيتغيّرش.
export function appendChecked(ledger, recs) {
  let x = buildIndex(ledger);
  const out = [...ledger];
  for (const r of recs) {
    checkNext(x, r);
    out.push(r);
    x = r.type === 'undo' ? buildIndex(out) : indexAdd(x, r);
  }
  return out;
}

/* سلامة سجل راجع من نسخة: شكل كل حركة، وإن كل رابط بيشاور على حركة موجودة قبلها ولسه عايشة.
   من غير قواعد القبول: دي للجديد بس، فتغييرها مايخلّيش نسخة قديمة ماترجعش */
export function checkIntegrity(ledger) {
  const { list } = effective(ledger, true), x = newIndex(), bad = () => fail('LINK', 'فيه حركة مربوطة بحركة مش موجودة');
  if (ledger.some((r, i) => r.lastId !== undefined && r.lastId !== ledger[i - 1]?.id)) bad();
  if (new Set(ledger.map(r => r.id)).size !== ledger.length) fail('ID', 'رقم حركة متكرر');
  const alive = id => x.recs.has(id) && !x.dead.has(id) ? x.recs.get(id) : bad();
  for (const r of list) {
    checkShape(x, r, true);
    if (r.replaces) { const t = alive(r.replaces); if (t.type !== r.type || r.root !== rootOf(t)) bad(); } else if (r.root) bad();
    if (r.voidOf) alive(r.voidOf);
    for (const id of [r.settlementId, r.replaces ? undefined : r.lateTo]) if (id && alive(id).type !== 'settlement') bad();
    for (const root of [r.cycleId, r.saleRoot, r.costRoot, r.fix, ...(r.sales || []), ...(r.costs || []), ...feedLinks(r)]) if (root && !x.order.has(root)) bad(); // ممكن تكون اتلغت بعد التصفية
    if (r.items && !r.items.every(id => x.recs.has(id))) bad();
    if (r.clientId && !x.entities.has(r.clientId)) bad();
    indexAdd(x, r);
  }
}
