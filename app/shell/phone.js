// تطبيق أندرويد: نفس البرنامج، واللي المتصفح مابيعملوش جوه تطبيق بيتطلب من أندرويد (android/). phone = null في المتصفح.
// كل طلب ليه رقم، والرد بييجي على window.fromApp(رقم، كلمة).
const app = globalThis.ShaderNative, waits = new Map();
let n = 0;
const ask = f => new Promise(ok => { const id = String(++n); waits.set(id, ok); f(id); });
if (app) globalThis.fromApp = (id, v) => { waits.get(id)?.(v); waits.delete(id); };
const b64 = async file => { const u = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(file); }); return u.slice(u.indexOf(',') + 1); };
const type = f => f.type.split(';')[0] || 'application/octet-stream';
const RELEASES = 'https://github.com/bhendam/Abo-zaghlol/releases/download/';

export const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

export const phone = app ? {
  version: app.version(),
  share: async file => { const d = await b64(file); return ask(id => app.share(id, file.name, type(file), d)); },
  save: async file => { const d = await b64(file); return ask(id => app.save(id, file.name, type(file), d)); },
  take: () => app.take(),
  // رقم واحد من جهات الاتصال بشاشة أندرويد نفسها، من غير إذن قراية الأسامي. null لو رجع من غير اختيار
  contact: app.contact && (async () => { const v = await ask(id => app.contact(id)); return v === 'no' ? 'no' : v ? JSON.parse(v) : null; }),
  quietDone: () => app.quietDone(),
  widgets: x => app.widgets(JSON.stringify(x)),
  pin: key => ask(id => app.pin(id, key)),
  // نسخة أحدث من التطبيق منشورة؟ رقمها أو null
  async newest() { const v = (await ask(id => app.newest(id))).match(/^v(\d+\.\d+\.\d+)$/)?.[1]; return v && newer(v, app.version()) ? v : null; },
  update: v => app.open(`${RELEASES}v${v}/shader-${v}.apk`),
} : null;

const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }), say = v => nf.format(v).replace('-', '−');
// الطلب على أنهي حساب: اسم المزرعة، أو «الحساب الشخصي» لو العميل ليه كذا مزرعة. اللي ليه مزرعة واحدة مابيتكتبش له حاجة
function orderOn(state, o) {
  const E = state.idx.entities, f = o.farmId && E.get(o.farmId); // المزرعة اللي اسمها اسم العميل: زي شاشات العلف
  if (f) return `${f.name === E.get(o.clientId)?.name ? 'مزرعة باسمه' : f.name} · `;
  return [...state.idx.entities.values()].filter(e => e.kind === 'farm' && e.clientId === o.clientId && !e.deleted && !e.archived).length > 1 ? 'الحساب الشخصي · ' : '';
}
/* اللي الودجتين بيعرضوه. الأرقام هي أرقام الشاشات: الرصيد من state.cash، والطلبات من state.feed.orders.
   ages: عمر دين كل مبيع. رصيد البداية متأخر من أول يوم، وأيامه قبل الدفتر مش معروفة، فمابيتكتبش رقم. hide: المبالغ مخفية على الشاشة الرئيسية */
export function boards({ state, ages, at, hide = false, days }) {
  const name = id => state.idx.entities.get(id)?.name || '', money = v => hide ? '•••' : say(v / 100);
  const owe = [...state.idx.entities.values()].filter(e => e.kind === 'merchant').map(e => ({ id: e.entityId, v: state.cash.get(e.entityId) || 0 })).filter(b => b.v).sort((a, b) => b.v - a.v);
  const orders = state.feed.orders.filter(o => o.left);
  return {
    at,
    buyers: {
      total: money(owe.reduce((t, b) => t + b.v, 0)),
      list: owe.map(({ id, v }) => { const a = ages.get(id); return { who: name(id), what: v < 0 ? 'له رصيد' : a?.late ? (a.older.days < a.days ? 'متأخر · رصيد البداية' : `متأخر ${days(a.older.days)}`) : '', num: money(v), go: 'st|' + id, ...(v > 0 && a?.late && { late: true }), ...(v > 0 && { collect: 'coll|' + id }) }; }),
    },
    orders: { total: orders.length ? say(orders.reduce((t, o) => t + o.left, 0) / 1000) + ' طن' : '', list: orders.map(o => ({ who: name(o.clientId), what: `${orderOn(state, o)}${name(o.feedTypeId)} · ${+o.date.slice(8)}/${+o.date.slice(5, 7)}`, num: say(o.left / 1000), go: 'orders' })) },
  };
}
