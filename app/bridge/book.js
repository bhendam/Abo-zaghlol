// الدفتر اللي كل الشاشات بتكتب عليه. الشاشة بتشوف نتيجة الحفظة على طول، ومابتقولش «تم الحفظ» غير لما تتكتب على الموبايل.
import { plan } from '../../src/run.js';
import { derive } from '../../src/derive.js';
import { fail } from '../../src/errors.js';
import { localDay } from '../../src/dates.js';

const uuid = () => crypto.randomUUID();
const tipOf = l => l.at(-1)?.id ?? null;

/* حفظة واحدة: خطوات ورا بعض برقم عملية واحد. مابتكتبش حاجة.
   اللي محتاج موافقة بيتجمّع في asks، والشاشة تسأل مرة واحدة قبل الحفظ */
export function makeTx(ledger, state, { opId, late, close, now = () => new Date() } = {}) {
  const used = opId && ledger.some(r => r.opId === opId);
  const tx = { base: ledger, was: state, after: tipOf(ledger), opId: opId && !used ? opId : uuid(), ledger, state, recs: [], asks: [], touched: new Set() };
  const at = now(), ctx = () => { let first = true; return { today: localDay(at.getTime()), now: at.toISOString(), newId: () => first ? (first = false, tx.opId) : uuid() }; };
  // ردود الأسئلة اللي ليها سؤال في الآخر، واللي مالهاش سؤال أصلاً
  function answer(e, { op, close: said }) {
    if (e.code === 'NO_CYCLE') { if (e.settled && late === undefined) return null; return e.settled && late ? { toSettled: e.settled } : { openCycle: true }; }
    if (e.code === 'CONFIRM' && e.settlementId) { if (op !== 'fixSettlement') tx.touched.add(e.settlementId); return { acceptNetDelta: e.netDelta }; }
    // «اتحاسبنا» ولا «لسه في حسابه»: من الشاشة أو من السؤال. من غير اختيار الحفظة بتقف، ومافيش اختيار بيتاخد لوحده
    if (e.code === 'CONFIRM' && e.close !== undefined) {
      if (!e.close) { tx.asks.push({ kind: 'balance', before: e.before, after: e.after }); return { acceptClose: 0 }; } // دفعة اتغيّرت بعد «اتحاسبنا»
      const pick = said || close;
      if (pick !== 'out' && pick !== 'keep') return null;
      tx.asks.push({ kind: 'close', amount: e.close, diff: e.diff, pick, before: e.before, after: e.after + (pick === 'keep' ? e.close : 0) });
      return pick === 'keep' ? { keepOpen: e.close } : { acceptClose: e.close };
    }
    if (e.code === 'CONFIRM' && op === 'changeClose') { tx.asks.push({ kind: 'balance', before: e.before, after: e.after }); return { acceptBalance: e.after }; }
    if (e.code === 'PENDING' && (op === 'settle' || op === 'audit')) { tx.asks.push({ kind: 'pending', op, ice: e.ice?.length || 0, trips: e.trips?.length || 0, boxes: e.boxes?.length || 0 }); return { acceptPending: true }; }
    if (e.code === 'FUTURE') { tx.asks.push({ kind: 'future', date: e.date }); return { acceptFuture: true }; }
    return null;
  }
  tx.add = steps => {
    for (const make of steps) {
      const s = typeof make === 'function' ? make(tx.state, tx.recs) : make;
      if (!s) continue;
      let opts = { ...s.opts }, recs;
      for (let i = 0; ; i++) {
        try { recs = plan(tx.ledger, [{ op: s.op, input: s.input, opts }], ctx(), tx.state); break; } catch (e) {
          if (e.code === 'EMPTY' && s.op === 'confirmDay') { recs = []; break; }
          const more = i < 8 && answer(e, s);
          if (!more) throw e;
          opts = { ...opts, ...more };
        }
      }
      if (!recs.length) continue;
      tx.recs.push(...recs);
      tx.ledger = [...tx.ledger, ...recs];
      tx.state = derive(tx.ledger);
    }
    return tx;
  };
  // تصفيات صافيها اتغيّر بالحفظة دي، برقمها قبل وبعد
  tx.settled = () => [...tx.touched].flatMap(id => {
    const a = tx.was.settlements.find(s => s.id === id), b = tx.state.settlements.find(s => s.id === id);
    return a && b && a.net !== b.net ? [{ id, farmId: a.farmId, date: a.date, was: a.pending ? a.pending.oldNet : a.net, now: b.net }] : [];
  });
  return tx;
}

/* box: مكان نص صغير بيتكتب على طول {get,set}. الحفظة بتتكتب فيه الأول، فلو البرنامج اتقفل في نص الحفظ بتكمل لما يفتح */
export function makeBook(st, box) {
  let pend = [], cache = null, tail = Promise.resolve();
  const listeners = new Set();
  const list = () => pend.length ? [...st.ledger, ...pend.flatMap(p => p.recs)] : st.ledger;
  const writeBox = () => { try { box.set('wal', pend.length ? JSON.stringify(pend.map(({ recs, after, key, form }) => ({ recs, after, key, form }))) : null); } catch { /* مافيش مكان للنسخة الاحتياطية دي: الحفظ نفسه هو اللي يحكم */ } };
  const keepForm = p => { if (p.key) try { box.set(p.key, p.form); } catch { /* مسودة الفورم بس */ } };

  const book = {
    get ledger() { return look().ledger; },
    get state() { return look().state; },
    get busy() { return pend.length > 0; },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    begin: opts => makeTx(book.ledger, book.state, opts),
    // from: مين اللي حفظ، عشان الباقي يعيد قراية الدفتر. key وform: مسودة الشاشة بعد الحفظة
    commit(tx, { from, key, form } = {}) {
      if (!tx.recs.length) return Promise.resolve([]);
      if (tx.after !== tipOf(book.ledger)) return Promise.reject(Object.assign(new Error('الدفتر اتغيّر أثناء الحفظ. جرّب مرة تانية'), { code: 'STALE' }));
      const p = { recs: tx.recs, after: tx.after, key, form };
      pend.push(p);
      cache = { tip: tipOf(tx.ledger), n: tx.ledger.length, ledger: tx.ledger, state: tx.state };
      writeBox();
      const job = tail.then(async () => {
        if (!pend.includes(p)) fail('STALE', 'لم تُحفظ الحركة السابقة، فلم تُحفظ هذه أيضًا.');
        try { await st.append(p.recs, { after: p.after }); } catch (e) {
          pend = []; cache = null; writeBox(); // اللي بعدها مبني عليها
          throw e;
        }
        keepForm(p);
        pend.shift();
        writeBox();
        listeners.forEach(f => f({ from }));
        return p.recs;
      });
      tail = job.catch(() => {});
      return job;
    },
    // خطوات بأسامي الحسابات نفسها، وأي سؤال بيرجع غلطة للي ناداها (شاشات العلف بتسأل بنفسها)
    run(steps, { from, now = new Date() } = {}) {
      return new Promise(ok => {
        const recs = plan(book.ledger, steps, { today: localDay(now.getTime()), now: now.toISOString(), newId: uuid }, book.state), ledger = [...book.ledger, ...recs];
        ok(book.commit({ recs, ledger, after: tipOf(book.ledger), state: recs.length ? derive(ledger) : book.state }, { from }));
      });
    },
    // وقت الفتح: حفظة كانت ماشية لما البرنامج اتقفل. بترجّع اللي اتكمّل واللي ماينفعش
    async recover() {
      let left = [];
      try { left = JSON.parse(box.get('wal')) || []; } catch { /* نص ناقص: الحفظة نفسها ماوصلتش */ }
      const out = { done: 0, lost: 0 };
      if (left.length && !st.canWrite) return out;
      for (const p of left) {
        if (!st.ledger.some(r => r.id === p.recs[0].id)) try { await st.append(p.recs, { after: p.after }); out.done++; } catch { out.lost++; break; }
        keepForm(p);
      }
      box.set('wal', null);
      cache = null;
      return out;
    },
  };
  function look() {
    const n = st.ledger.length + pend.reduce((t, p) => t + p.recs.length, 0), tip = pend.length ? tipOf(pend.at(-1).recs) : tipOf(st.ledger);
    if (!cache || cache.tip !== tip || cache.n !== n) { const ledger = list(); cache = { tip, n, ledger, state: pend.length ? derive(ledger) : st.state }; }
    return cache;
  }
  // تبويب تاني كتب، أو نسخة رجعت
  st.onChange(() => { if (!pend.length && cache && (cache.tip !== tipOf(st.ledger) || cache.n !== st.ledger.length)) { cache = null; listeners.forEach(f => f({ from: 'store' })); } });
  return book;
}
