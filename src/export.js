/* أوراق Excel للتحليل: كل حركة صف، وكل معلومة في عمود لوحدها، والأسامي مكررة في كل صف، ومافيش مجموع جوه البيانات.
   المجاميع في ورقة «ملخص» لوحدها، ومن نفس دوال التقارير. قراية بس، ومافيش حركة بتتسجّل.
   كل ورقة: { key, name, about, cols, rows() }، وpart مجموعتها في الشاشة: sum أرصدة، names أسامي، ومن غيره حركة. المبالغ بالجنيه، والملغي مش موجود، واللي من غير سعر خانته فاضية ومكتوب جنبه. */
import { derive, moneyEffects } from './derive.js';
import { isStart, rootOf } from './ref.js';
import { farmCharge } from './money.js';
import { periodSummary, volumeReport } from './report.js';
import { buyerAges } from './buyers.js';
import { clientsTable } from './clients.js';
import { WH } from './rules.js';
import { OFFICE, amountOf, returnAmount, returnPrice, freightOf, tripsOf, isRest } from './feed-rules.js';
import { HAUL, feedNet, feedTrips, feedClient, feedAccounts, feedSupplier } from './feed.js';

const egp = v => v === null || v === undefined ? null : v / 100 || 0;
const T = t => [t, 'text'], N = t => [t, 'num'], D = t => [t, 'date'];
const day = [D('التاريخ'), T('الشهر')], dated = r => [r.date, r.date.slice(0, 7)];
const PLACES = { [WH]: 'المخزن', '#PURCHASE': 'شراء', '#RECYCLE': 'تدوير', '#REPLACE': 'استبدال', '#LOSS': 'فاقد', '#EXT': 'بدون مصدر' };

// الحالة لحد آخر المدة (s)، والدفتر كله (all) لاسم صنف اتباع قبل ما يتكتب شراؤه، والحركات اللي جواها، والأسامي
function context(ledger, { from = '', to = '', today }) {
  const all = derive(ledger), s = to ? derive(ledger, { asOf: to }) : all, E = s.idx.entities, name = id => E.get(id)?.name || '';
  const inside = r => r.date >= from && (!to || r.date <= to);
  const farm = id => [name(E.get(id)?.clientId), name(id)];
  const live = new Map();
  for (const r of s.live) if (inside(r)) { if (!live.has(r.type)) live.set(r.type, []); live.get(r.type).push(r); }
  // بترتيب السجل، حتى لو كذا نوع في ورقة واحدة
  const of = (...types) => types.length === 1 ? live.get(types[0]) || [] : s.live.filter(r => types.includes(r.type) && inside(r));
  return { s, all, name, farm, inside, of, from, to, today, period: { ...(from && { from }), ...(to && { to }) }, end: to && to < today ? to : today };
}
const info = ({ from, to, today }, cols) => [['الملف', 'الفترة', ...cols(from ? `من ${from}` : 'من أول الدفتر', to ? `إلى ${to}` : 'إلى اليوم')], ['الملف', 'تاريخ الاستخراج', ...cols(today)]];
const SUMMARY = [T('القسم'), T('البند'), N('المبلغ'), N('العدد'), T('ملاحظة')];
const summaryRows = (x, list) => [...info(x, (...t) => [null, null, t.join(' ')]), ...list.map(([part, item, amount, count, note]) => [part, item, egp(amount), count ?? null, note || ''])];

/* ---- السمك ---- */
// رصيد كل جهة: أول المدة، وكل نوع حركة بأثره، وآخر المدة. نفس أرقام كشف الحساب
function accounts({ s, from, to }) {
  const m = new Map();
  for (const r of s.live) for (const [id, v] of moneyEffects(r)) {
    if (!m.has(id)) m.set(id, { opening: 0, closing: 0, by: {} });
    const a = m.get(id);
    if (!to || r.date <= to || isStart(r)) a.closing += v; // تصحيح تصفية اتسجّل بعد المدة: مش في رصيدها، زي الكشف
    if (isStart(r) || r.date < from) a.opening += v; else a.by[r.type] = (a.by[r.type] || 0) + v;
  }
  return m;
}
// كل جهات النوع، ومعاها الموقوف والممسوح: حركته لسه في المدة
const everyone = (s, kind) => [...s.idx.entities.values()].filter(e => e.kind === kind).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
const sum = (a, ...types) => types.reduce((t, k) => t + (a.by[k] || 0), 0);
// صفوف الأرصدة: groups أنواع كل عمود وإشارته، واللي مش في أي عمود بينزل في «أخرى»، فالصف دايماً بيقفل
function balances(x, kind, groups, lead, tail = () => []) {
  const all = accounts(x);
  return everyone(x.s, kind).flatMap(({ entityId: id }) => {
    const a = all.get(id);
    if (!a || (!a.opening && !a.closing && !Object.keys(a.by).length)) return [];
    const V = groups.map(([sign, ...types]) => sign * sum(a, ...types)), rest = a.closing - a.opening - groups.reduce((t, [sign], i) => t + sign * V[i], 0);
    return [[...lead(id), ...[a.opening, ...V, rest, a.closing].map(egp), ...tail(id)]];
  });
}
const COSTS = ['expense', 'expense_cut', 'ice', 'trip'], FARES = ['trip', 'feed_sale', 'feed_sale_trip', 'feed_trip'];
const settledOn = (s, r) => { const id = s.idx.covered.get(rootOf(r)); return id ? s.idx.recs.get(id).date : null; };

function boxRows({ s, name, of }) {
  const at = id => PLACES[id] || name(id), audits = new Map(s.audits.map(a => [a.id, a])), out = [];
  const put = (r, what, from, to, intact, damaged, more = {}) => out.push([...dated(r), what, from, to, intact || 0, damaged || 0, more.unsorted ?? null, name(r.driverId), egp(more.cost), r.negligence ? 'نعم' : '', r.note || '']);
  const kind = ({ from, to }) => ({ '#PURCHASE': 'شراء', '#REPLACE': 'استبدال', '#EXT': 'بدون مصدر' })[from] || ({ '#RECYCLE': 'تدوير', '#REPLACE': 'استبدال', '#LOSS': 'فاقد', '#EXT': 'خارج الدفتر' })[to] || (from === WH ? 'صادر من المخزن' : to === WH ? 'وارد للمخزن' : 'تحويل بين جهتين');
  for (const r of of('sale', 'box', 'box_swap', 'box_fix', 'audit', 'opening_box')) {
    if (r.type === 'sale') { for (const [what, n] of [['مع فاتورة بيع', r.boxes], ['فارغ مع فاتورة بيع', r.empties]]) if (n) put(r, what, at(r.farmId), at(r.merchantId), n, 0); }
    else if (r.type === 'box') put(r, kind(r), at(r.from), at(r.to), r.intact, r.damaged, r);
    else if (r.type === 'box_swap') { put(r, 'استبدال تالف', at(WH), 'استبدال', 0, r.damaged); if (r.intact || r.cost) put(r, 'استبدال تالف', 'استبدال', at(WH), r.intact, 0, r); }
    else if (r.type === 'box_fix') { const n = r.to === 'intact' ? r.count : -r.count; put(r, 'تصحيح الفرز', '', at(WH), n, -n); }
    else if (r.type === 'audit') { const a = audits.get(r.id); put(r, 'فرق جرد', '', at(r.loc), a.diffIntact, a.diffDamaged); }
    else put(r, 'رصيد افتتاحي', '', at(r.loc), r.intact, r.damaged);
  }
  return out;
}

function fish(x) {
  const { s, name, farm, of, inside, period } = x, E = s.idx.entities;
  const party = r => name(r.farmId || r.driverId || r.factoryId || r.entityId), KIND = { farm: 'مزرعة', driver: 'سائق', factory: 'مصنع ثلج', merchant: 'مبيع' };
  const deducts = new Map();
  for (const r of s.live) if (r.type === 'feed_deduct') deducts.set(r.settlementId, (deducts.get(r.settlementId) || 0) + r.amount);
  return [
    { key: 'summary', part: 'sum', name: 'ملخص السمك', about: 'الصافي وبنوده والمجاميع', cols: SUMMARY, rows: () => {
      const m = periodSummary(s, { to: '9999', ...period }), v = volumeReport(s, period).totals, total = (...t) => of(...t).reduce((n, r) => n + r.amount, 0), A = 'الصافي', B = 'حركة المدة', C = 'أرصدة آخر المدة', neg = n => 0 - n;
      return summaryRows(x, [
        [A, 'العمولة', m.commission], [A, 'فرق سعر الثلج', m.iceMargin, null, m.waiting.ice ? `${m.waiting.ice} ثلج بانتظار التأكيد محسوب بتكلفته فقط` : ''], [A, 'فرق سعر الرحلات', m.tripMargin],
        [A, 'خصومات المبايع', neg(m.discounts)], [A, 'ديون معدومة', neg(m.badDebts)], [A, 'سماح', neg(m.forgiven)], [A, 'تنازل عن مصاريف', neg(m.expenseCuts)], [A, 'شراء البكش واستبداله', neg(m.boxPurchases)], [A, 'مصاريف الشركة', neg(m.companyExpenses)], [A, 'الصافي', m.net, null, 'مجموع البنود التي فوقه'],
        [B, 'فواتير البيع', v.amount, v.sales, v.drafts ? `منها ${v.drafts} مسودة، غير محسوبة في المبلغ` : ''], [B, 'البكش المباع', null, v.boxes], [B, 'المحصّل من المبايع', total('collection')], [B, 'المدفوع للمزارع', total('farm_payment')], [B, 'المحصّل من العملاء', total('farm_collection')], [B, 'بيع لم تتم تصفيته', m.waiting.amount, m.waiting.sales, 'بيع حتى آخر المدة لم تتم تصفيته إلى الآن، قبل العمولة'],
        [C, 'للمزارع', [...accounts(x)].reduce((t, [id, a]) => E.get(id)?.kind === 'farm' ? t + a.closing : t, 0)], [C, 'على المبايع', s.totals.merchant], [C, 'للسائقين', s.totals.driver, null, 'سمك وعلف، حساب واحد'], [C, 'لمصانع الثلج', s.totals.factory],
      ]);
    } },
    { key: 'sales', name: 'فواتير البيع', about: 'العميل والمزرعة والمبيع والبكش والسعر', cols: [...day, T('العميل'), T('المزرعة'), T('المبيع'), T('السائق'), N('البكش'), N('فارغ'), N('المبلغ'), N('سعر البكشة'), T('السعر مسجّل'), D('تاريخ التصفية'), T('بيان')],
      rows: () => of('sale').map(r => [...dated(r), ...farm(r.farmId), name(r.merchantId), name(r.driverId), r.boxes, r.empties || 0, r.amount ? egp(r.amount) : null, r.amount && r.boxes ? Math.round(r.amount / r.boxes) / 100 : null, r.amount ? 'نعم' : 'مسودة', settledOn(s, r), r.note || '']) },
    { key: 'collections', name: 'تحصيل المبايع', about: 'التحصيل والخصم والسماح', cols: [...day, T('المبيع'), T('النوع'), N('المبلغ'), T('بيان')],
      rows: () => of('collection', 'discount', 'forgive').filter(r => r.type !== 'forgive' || E.get(r.entityId).kind === 'merchant').map(r => [...dated(r), name(r.merchantId || r.entityId), r.type === 'collection' ? 'تحصيل' : r.type === 'forgive' ? 'سماح' : r.kind === 'bad_debt' ? 'دين معدوم' : 'خصم', egp(r.amount), r.note || '']) },
    { key: 'payments', name: 'المدفوعات', about: 'للمزارع والسائقين ومصانع الثلج', cols: [...day, T('الجهة'), T('نوع الجهة'), T('العميل'), T('النوع'), N('مدفوع'), N('محصّل'), N('سماح'), T('بيان')],
      rows: () => of('farm_payment', 'farm_collection', 'driver_advance', 'driver_payment', 'factory_payment', 'forgive').filter(r => r.type !== 'forgive' || E.get(r.entityId).kind === 'driver').map(r => {
        const back = r.type === 'farm_collection', cut = r.type === 'forgive', e = E.get(r.farmId || r.driverId || r.factoryId || r.entityId);
        return [...dated(r), party(r), KIND[e.kind], name(e.clientId), back ? 'محصّل من العميل' : cut ? 'سماح' : r.type === 'driver_advance' ? 'سلفة' : 'دفعة', back || cut ? null : egp(r.amount), back ? egp(r.amount) : null, cut ? egp(r.amount) : null, r.note || ''];
      }) },
    { key: 'expenses', name: 'مصاريف المزارع', about: 'العمال والنثريات، عدا الثلج والرحلات', cols: [...day, T('العميل'), T('المزرعة'), T('البند'), T('السائق'), N('المبلغ'), D('تاريخ التصفية'), T('بيان')],
      rows: () => of('expense', 'expense_cut').map(r => [...dated(r), ...farm(r.farmId), r.type === 'expense' ? r.category : 'تنازل عن مصاريف', name(r.driverId), egp(farmCharge(r)), settledOn(s, r), r.note || '']) },
    { key: 'ice', name: 'الثلج', about: 'العدد والسعران والفرق', cols: [...day, T('المصنع'), T('العميل'), T('المزرعة'), T('السائق'), N('عدد البلاط'), N('سعر الشراء'), N('سعر العميل'), N('للمصنع'), N('على المزرعة'), N('الفرق'), T('الحالة'), T('بيان')],
      rows: () => of('ice').map(r => { const cost = r.qty * r.supplierPrice, charge = farmCharge(r); return [...dated(r), name(r.factoryId), ...farm(r.farmId), name(r.driverId), r.qty, egp(r.supplierPrice), egp(r.farmPrice), egp(cost), egp(charge), egp((charge || 0) - cost), r.confirmed ? 'مؤكد' : 'بانتظار التأكيد', r.note || '']; }) },
    { key: 'trips', name: 'رحلات السمك', about: 'أجرة السائق وما على المزرعة والفرق', cols: [...day, T('السائق'), T('نوع الرحلة'), T('العميل'), T('المزرعة'), N('للسائق'), N('على المزرعة'), N('الفرق'), T('بيان')],
      rows: () => of('trip').map(r => [...dated(r), name(r.driverId), name(r.routeId), ...farm(r.farmId), egp(r.supplierFare), egp(r.farmFare), egp((r.farmFare || 0) - r.supplierFare), r.note || '']) },
    { key: 'settlements', name: 'التصفيات', about: 'البيع والعمولة والمصاريف والصافي', cols: [...day, T('العميل'), T('المزرعة'), D('بداية الدورة'), N('البيع'), N('العمولة'), N('المصاريف'), N('الصافي'), N('خصم علف'), N('الصافي بعد خصم العلف'), T('الحالة'), T('سبب تعديل العمولة')],
      rows: () => s.settlements.filter(inside).map(t => { const d = deducts.get(t.id) || 0; return [...dated(t), ...farm(t.farmId), t.start, egp(t.totalNow), egp(t.commissionNow), egp(t.costsNow), egp(t.net), egp(d), egp(t.net - d), t.pending ? 'تحتاج تأكيدًا' : 'مؤكدة', t.reason || '']; }) },
    { key: 'company', name: 'مصاريف الشركة', about: 'الإيجار والمرتبات وغيرها', cols: [...day, T('البند'), N('المبلغ'), T('بيان')], rows: () => of('company_expense').map(r => [...dated(r), r.category, egp(r.amount), r.note || '']) },
    { key: 'boxes', name: 'حركة البكش', about: 'من وإلى، والسليم والتالف', cols: [...day, T('الحركة'), T('من'), T('إلى'), N('سليم'), N('تالف'), N('بانتظار الفرز'), T('السائق'), N('التكلفة'), T('إهمال سائق'), T('بيان')], rows: () => boxRows(x) },
    { key: 'farmBalances', part: 'sum', name: 'أرصدة المزارع', about: 'أول المدة وحركتها وآخرها', cols: [T('العميل'), T('المزرعة'), N('أول المدة (له)'), N('البيع'), N('العمولة'), N('المصاريف'), N('خصم علف'), N('المدفوع له'), N('المحصّل منه'), N('أخرى'), N('آخر المدة (له)'), N('منه بيع قبل العمولة')],
      rows: () => balances(x, 'farm', [[1, 'sale'], [-1, 'settlement', 'commission_adjust'], [-1, ...COSTS], [-1, 'feed_deduct'], [-1, 'farm_payment'], [1, 'farm_collection']], farm, id => [egp(s.cycles.get(id)?.total || 0)]) },
    { key: 'buyerBalances', part: 'sum', name: 'أرصدة المبايع', about: 'الحركة والمتأخر وأقدم فاتورة', cols: [T('المبيع'), T('المسئول'), T('رقم الهاتف'), N('أول المدة (عليه)'), N('المشتريات'), N('المحصّل'), N('خصم وسماح'), N('أخرى'), N('آخر المدة (عليه)'), N('منه متأخر'), D('أقدم فاتورة غير مسددة'), N('فواتير بدون سعر')],
      rows: () => { const ages = buyerAges(s, { today: x.end }); return balances(x, 'merchant', [[1, 'sale'], [-1, 'collection'], [-1, 'discount', 'forgive']], id => [name(id), E.get(id).manager || '', E.get(id).phone || ''], id => { const a = ages.get(id); return [egp(a.older.owed), a.older.since, a.drafts]; }); } },
    { key: 'driverBalances', part: 'sum', name: 'حسابات السائقين', about: 'الأجرة والسلف والمدفوع، سمك وعلف', cols: [T('السائق'), N('أول المدة (له)'), N('أجرة السمك'), N('أجرة العلف'), N('سلف'), N('المدفوع له'), N('أخرى'), N('آخر المدة (له)')],
      rows: () => balances(x, 'driver', [[1, 'trip'], [1, ...FARES.slice(1)], [-1, 'driver_advance'], [-1, 'driver_payment']], id => [name(id)]) },
    { key: 'factoryBalances', part: 'sum', name: 'حسابات مصانع الثلج', about: 'المسحوب والمدفوع والباقي', cols: [T('المصنع'), N('أول المدة (له)'), N('ثلج المدة'), N('المدفوع له'), N('أخرى'), N('آخر المدة (له)')], rows: () => balances(x, 'factory', [[1, 'ice'], [-1, 'factory_payment']], id => [name(id)]) },
    { key: 'boxBalances', part: 'sum', name: 'أرصدة البكش', about: 'في المخزن وعند كل جهة', cols: [T('الجهة'), T('النوع'), T('العميل'), N('سليم'), N('تالف')],
      rows: () => [[WH, 'مخزن'], ...['farm', 'merchant'].flatMap(k => everyone(s, k).map(e => [e.entityId, KIND[k]]))].flatMap(([id, k]) => { const b = s.boxes.get(id); return b && (b.intact || b.damaged) ? [[PLACES[id] || name(id), k, name(E.get(id)?.clientId), b.intact, b.damaged]] : []; }) },
    { key: 'clients', part: 'names', name: 'العملاء', about: 'الاسم ورقم الهاتف والمزارع', cols: ['اسم العميل', 'رقم الهاتف', 'المزرعة الرئيسية', 'مزارع أخرى', 'الحالة'].map(T), rows: () => clientsTable(s).rows.map(r => Object.assign(Array(5).fill(''), r)) },
  ];
}

/* ---- العلف ---- */
const UNIT = { kg: 'طن', kilo: 'كيلو', piece: 'وحدة' }, sized = (kg, qty, unit) => kg ? [kg / 1000, 'طن'] : qty ? [unit === 'kilo' ? qty / 1000 : qty, UNIT[unit] || 'وحدة'] : [null, ''];
const TRIP = { pending: 'بانتظار التأكيد', confirmed: 'مؤكدة', counted: 'مؤكدة', dismissed: 'لا توجد رحلة', changed: 'تغيّرت بعد التأكيد', removed: 'أُلغيت توزيعتها بعد التأكيد' };

function feed(x) {
  const { s, all, name, of, inside, period } = x, F = s.feed, E = s.idx.entities, who = id => id === OFFICE ? 'المكتب' : name(id);
  const farms = new Map();
  for (const e of E.values()) if (e.kind === 'farm' && !e.deleted && !e.archived) farms.set(e.clientId, [...(farms.get(e.clientId) || []), e.name]);
  // العميل اللي ليه مزرعة واحدة، مزرعته هي حسابه
  const account = (client, farmId) => farmId ? name(farmId) : (farms.get(client) || []).length === 1 ? farms.get(client)[0] : 'الحساب الشخصي';
  const goods = source => { const b = all.feed.sources.get(source), l = all.feed.lines.get(source); return b ? { item: name(b.feedTypeId), kind: 'علف', ready: b.kind === 'ready', date: b.date, from: who(b.makerId || b.supplierId) } : { item: l?.name || '', kind: 'خامة', date: l?.date, from: who(l?.supplierId), unit: l?.unit }; };
  const lines = [...F.lines.values()].filter(inside), haul = new Set(s.settings.feedHaulItems || []);
  return [
    { key: 'summary', part: 'sum', name: 'ملخص العلف', about: 'الصافي والتوزيع والتوريد', cols: SUMMARY, rows: () => {
      const n = feedNet(all, period), A = 'الصافي', B = 'للعلم', C = 'مخزون آخر المدة', some = n.stock.incomplete ? 'بعض البضاعة بدون سعر شراء' : '';
      return summaryRows(x, [
        [A, 'التوزيع بدون نقل', n.distribution, null, 'بعد خصم المرتجع'], [A, 'التوريد', 0 - n.supply, null, 'كل البنود، ومعها المكتب'], [A, 'الصافي', n.net, null, 'التوزيع ناقص التوريد'],
        [B, 'البيع قبل المرتجع', n.sales], [B, 'المرتجع', n.returns], [B, 'النقل على العملاء', n.freight], [B, 'التوزيع مع النقل', n.distribution + n.freight], [B, 'خامات مباعة كما هي', n.materials, null, 'داخلة في التوزيع'], [B, 'توريد المكتب', n.office, null, 'داخل في التوريد'], [B, 'تكلفة هالك الخامات', n.waste, null, 'داخلة في التوريد'],
        [B, 'بنود توريد بدون سعر', null, lines.filter(l => l.unpriced).length, 'غير محسوبة في التوريد'],
        [C, 'علف جاهز بتكلفته', n.stock.feed.cost, null, some], [C, 'خامات بتكلفتها', n.stock.materials.cost], [C, 'تشغيلات لم تخرج', n.stock.making],
      ]);
    } },
    { key: 'sales', name: 'توزيع العلف', about: 'كل توزيعة ومرتجع، بدون النقل ومعه', cols: [...day, T('الحركة'), T('العميل'), T('المزرعة'), T('الصنف'), T('نوع الصنف'), D('تاريخ التشغيلة أو الشراء'), T('المصنع أو المورد'), N('الكمية'), T('الوحدة'), N('سعر الوحدة'), N('المبلغ بدون نقل'), N('النقل'), N('المبلغ مع النقل'), T('السائقون'), T('بيان')],
      rows: () => of('feed_sale', 'feed_return').map(r => {
        const back = r.type === 'feed_return', d = back ? s.idx.current.get(r.saleId) : r, sign = back ? -1 : 1, g = goods(d.source), [qty, unit] = sized(r.kg, r.qty, g.unit), amount = sign * (back ? returnAmount(s.idx, r) : amountOf(r)), freight = back ? 0 : freightOf(r);
        return [...dated(r), back ? 'مرتجع' : 'توزيع', name(d.clientId), account(d.clientId, d.farmId), g.item, g.kind, g.date, g.from, sign * qty, unit, egp(back ? returnPrice(s.idx, r) : r.price), egp(amount), egp(freight), egp(amount + freight), back ? '' : [...new Set(tripsOf(r).map(t => name(t.driverId)))].join('، '), r.note || ''];
      }) },
    { key: 'supply', name: 'توريد العلف', about: 'كل بند من كل مورد بكميته وسعره', cols: [...day, T('المورد'), T('البند'), T('نوع البند'), N('الكمية'), T('الوحدة'), N('سعر الوحدة'), N('المبلغ'), T('السعر مسجّل'), T('بند نقل'), T('ضمن فاتورة'), T('بيان')],
      rows: () => lines.map(l => { const [qty, unit] = sized(l.kg, l.qty, l.unit); return [...dated(l), who(l.supplierId), l.feedTypeId ? name(l.feedTypeId) : l.name, l.feedTypeId ? 'علف جاهز' : l.unit === 'money' ? 'خدمة أو مصروف' : 'خامة', qty, unit, qty ? egp(l.price) : null, l.unpriced ? null : egp(l.amount), l.unpriced ? 'بدون سعر' : 'نعم', l.haul || haul.has(l.name) ? 'نعم' : '', l.billId ? 'نعم' : '', l.note || '']; }) },
    { key: 'batches', name: 'التشغيلات', about: 'المنتج والتكلفة والمباع والباقي', cols: [...day, T('نوع العلف'), T('المصدر'), T('المصنع أو المورد'), N('المنتج بالطن'), N('التكلفة'), N('تكلفة الطن'), N('سعر البيع المقترح'), N('المباع بالطن'), N('المرتجع بالطن'), N('تسوية بالطن'), N('الباقي بالطن'), N('قيمة المباع'), T('الحالة'), T('التكلفة كاملة'), T('المكونات'), T('بيان')],
      rows: () => [...F.sources.values()].filter(inside).map(b => [...dated(b), name(b.feedTypeId), b.kind === 'batch' ? 'تشغيلة' : 'علف جاهز', who(b.makerId || b.supplierId), b.made / 1000, egp(b.cost), egp(b.perTon), egp(b.salePrice), b.sold / 1000, b.returned / 1000, b.cleared / 1000, b.left / 1000, egp(b.revenue), { making: 'لم تخرج', available: 'فيها باقي', done: 'انتهت' }[b.status], b.incomplete ? 'لا' : 'نعم',
        (b.parts || []).map(p => { const l = all.feed.lines.get(p.line), [n, u] = sized(p.kg, p.qty, l?.unit); return `${l?.name || ''}${n ? ` ${n} ${u}` : p.amount ? ` ${egp(p.amount)} جنيه` : isRest(p) && l?.unit !== 'money' ? ' (الباقي كله)' : ''}`; }).concat((b.hauls || []).map(h => `${HAUL} مع ${name(h.driverId)}`), (b.extras || []).map(e => e.name)).join('، '), b.note || '']) },
    { key: 'trips', name: 'رحلات العلف', about: 'كل رحلة بسائقها وعميلها وأجرتها', cols: [...day, T('السائق'), T('نوع الرحلة'), T('العميل'), T('المزرعة'), N('الكمية بالطن'), N('على العميل'), N('محسوب للسائق'), T('الحالة'), T('بيان')],
      rows: () => [
        ...feedTrips(s, period).map(t => [...dated(t), name(t.driverId), name(t.routeId), name(t.clientId), account(t.clientId, t.farmId), t.kg ? t.kg / 1000 : null, t.status === 'removed' ? null : egp(t.freight), t.status === 'pending' || t.status === 'dismissed' ? null : egp(t.was?.freight ?? t.freight), TRIP[t.status], '']),
        ...of('feed_trip').map(r => [...dated(r), name(r.driverId), name(r.routeId), '', '', null, null, egp(r.fare), r.batchId ? 'نقل مكونات تشغيلة' : 'رحلة مستقلة', r.note || '']),
      ].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) },
    { key: 'collections', name: 'تحصيل العلف', about: 'دفعات العملاء والخصم من التصفيات', cols: [...day, T('العميل'), T('المزرعة'), T('النوع'), N('المبلغ'), T('بيان')],
      rows: () => of('feed_collection', 'feed_deduct', 'feed_close').map(r => { const deduct = r.type === 'feed_deduct', client = deduct ? E.get(r.farmId).clientId : r.clientId; return [...dated(r), name(client), account(client, deduct ? r.farmAccount && r.farmId : r.farmId), deduct ? 'خصم من تصفية سمك' : r.type === 'feed_close' ? 'إغلاق الحساب' : 'تحصيل', egp(r.amount), r.note || '']; }) },
    { key: 'payments', name: 'مدفوعات الموردين', about: 'كل دفعة لكل مورد', cols: [...day, T('المورد'), N('المبلغ'), T('بيان')], rows: () => of('feed_payment').map(r => [...dated(r), name(r.supplierId), egp(r.amount), r.note || '']) },
    { key: 'clientBalances', part: 'sum', name: 'حسابات عملاء العلف', about: 'المأخوذ والمدفوع والباقي', cols: [T('العميل'), T('المزرعة'), N('علف المدة بالطن'), N('المبلغ بدون نقل'), N('النقل'), N('المبلغ مع النقل'), N('المحصّل'), N('خصم من التصفية'), N('الباقي عليه آخر المدة')],
      rows: () => everyone(s, 'client').flatMap(c => feedAccounts(s, c.entityId).filter(a => a.used).map(a => { const t = feedClient(all, a.id, period).totals; return [c.name, account(c.entityId, a.farmId), t.kg / 1000, ...[t.amount, t.freight, t.total, t.paid, t.deducted, a.left].map(egp)]; })) },
    { key: 'supplierBalances', part: 'sum', name: 'حسابات موردي العلف', about: 'أول المدة والتوريد والمدفوع والباقي', cols: [T('المورد'), N('أول المدة (له)'), N('التوريد'), N('المدفوع له'), N('آخر المدة (له)')],
      rows: () => everyone(s, 'feed_supplier').flatMap(e => { const a = feedSupplier(s, e.entityId, { from: '0000-00-00', ...period }); return a.opening || a.rows.length ? [[e.name, ...[a.opening, a.supplied, a.paid, a.closing].map(egp)]] : []; }) },
    { key: 'stock', part: 'sum', name: 'مخزون العلف', about: 'العلف والخامات الباقية بتكلفتها', cols: [T('الصنف'), T('النوع'), D('تاريخ التشغيلة أو الشراء'), T('المصنع أو المورد'), N('الكمية'), T('الوحدة'), N('قيمتها بالتكلفة'), N('سعر البيع المقترح'), T('التكلفة كاملة')],
      rows: () => [
        ...[...F.sources.values()].filter(b => b.status !== 'done').map(b => [name(b.feedTypeId), b.status === 'making' ? 'تشغيلة لم تخرج' : 'علف', b.date, who(b.makerId || b.supplierId), b.status === 'making' ? null : b.left / 1000, b.status === 'making' ? '' : 'طن', egp(b.status === 'making' ? b.cost : b.leftCost), egp(b.salePrice), b.incomplete ? 'لا' : 'نعم']),
        ...[...F.lines.values()].filter(l => l.unit !== 'money' && !l.feedTypeId && l.left > 0).map(l => [l.name, 'خامة', l.date, who(l.supplierId), ...sized(l.kg && l.left, l.qty && l.left, l.unit), l.unpriced ? null : egp(l.leftAmount), null, l.unpriced ? 'لا' : 'نعم']),
      ] },
    { key: 'waste', name: 'الهالك والتسويات', about: 'خامات هلكت وفروق وزن', cols: [...day, T('الصنف'), T('النوع'), N('الكمية'), T('الوحدة'), N('التكلفة'), T('بيان')],
      rows: () => [...[...all.feed.wastes.values()].filter(inside).map(w => [...dated(w), w.name, 'هالك خامات', ...sized(w.kg, w.qty, w.unit), w.unpriced ? null : egp(w.amount), w.note || '']), ...of('feed_clear').map(r => [...dated(r), goods(r.source).item, 'تسوية باقي علف', r.kg / 1000, 'طن', null, r.note || ''])] },
    { key: 'orders', name: 'طلبات العلف المفتوحة', about: 'الطلبات التي لم تُسلَّم كاملة', cols: [...day, T('العميل'), T('المزرعة'), T('نوع العلف'), N('المطلوب بالطن'), N('المسلَّم بالطن'), N('الباقي بالطن'), T('بيان')],
      rows: () => F.orders.filter(inside).map(o => [...dated(o), name(o.clientId), account(o.clientId, o.farmId), name(o.feedTypeId), o.kg / 1000, o.delivered / 1000, o.left / 1000, o.note || '']) },
  ];
}

/* أوراق دفتر: book = 'fish' أو 'feed'. from و to اختياري وجوه المدة، وtoday يوم الاستخراج.
   pick مفاتيح الأوراق المطلوبة، ومن غيره كلها. الورقة الفاضية بترجع بصفوف فاضية، والشاشة هي اللي تسيبها */
export function exportSheets(ledger, book, { from, to, today, pick }) {
  return { fish, feed }[book](context(ledger, { from, to, today })).filter(t => !pick || pick.includes(t.key)).map(({ rows, ...t }) => ({ ...t, rows: rows() }));
}
