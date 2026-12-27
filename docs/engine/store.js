// الحفظ في IndexedDB. إضافة بس، وكل عملية في transaction واحدة، وتبويب واحد يكتب.
import { BookError, fail } from './errors.js';
import { derive } from './derive.js';
import { appendChecked } from './rules.js';
import { chain, verifyChain } from './chain.js';
import { exportBook, pack, inspectImport, planImport, planReplace, backupStatus, backupDue, newerMark, aboutBook, readDamaged } from './backup.js';
import { planRecover } from './recover.js';
import { preview } from './preview.js';
import { alerts } from './alerts.js';
import { buyerAges } from './buyers.js';
import { localDay } from './dates.js';
import { stateAt, deliveryChanges, sinceAgreement } from './papers.js';
import * as ops from './ops.js';
import { plan } from './run.js';

const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
// خطأ المتصفح بالإنجليزي ومابيتغيّرش نصه، فبيتبدّل برسالة بتاعتنا. الموبايل المليان ممكن يقفل الاتصال من غير ما يقول «المساحة»
const known = e => typeof e?.code === 'string' ? e : e?.name === 'QuotaExceededError' ? new BookError('SPACE', 'مساحة الموبايل خلصت، ومافيش حاجة اتحفظت. فضّي مساحة وجرّب تاني')
  : new BookError('WRITE', 'ماتحفظش: مساحة الموبايل خلصت أو التخزين واقف. فضّي مساحة وجرّب تاني', { cause: e });
const finished = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = () => no(known(tx.error)); });

// خطوة لكل إصدار من القاعدة، بالترتيب. خطوة نزلت مابتتغيّرش، والجديد يتزاد في الآخر
const UPGRADES = [
  db => { db.createObjectStore('ledger', { keyPath: 'seq' }); db.createObjectStore('meta'); },
];
async function openDB(name) {
  const r = indexedDB.open(name, UPGRADES.length);
  r.onupgradeneeded = e => UPGRADES.slice(e.oldVersion).forEach(step => step(r.result, r.transaction));
  try { return await req(r); } catch (e) {
    if (e.name === 'VersionError') fail('UPDATE', 'البيانات على إصدار أحدث من البرنامج ده. اقفله وافتحه تاني عشان يتحدّث');
    throw new BookError('OPEN', 'الدفتر مافتحش. فضّي مساحة على الموبايل وافتح البرنامج تاني', { cause: e });
  }
}
const today = () => localDay(Date.now());

const stepsOf = (name, input, extra = {}) => {
  if (Array.isArray(name)) return { steps: name, formId: input?.formId };
  const { formId, ...opts } = extra;
  return { steps: [{ op: name, input, opts }], formId };
};
const newCtx = () => ({ today: today(), now: new Date().toISOString(), newId: () => crypto.randomUUID() });

// name: القاعدة والقفل والقناة بنفس الاسم، فدفتر التجربة منفصل خالص عن الأصلي
export async function openStore({ name: DB = 'daftar2' } = {}) {
  let db = await openDB(DB);
  // المتصفح بيقفل الاتصال لوحده لما المساحة تخلص. أول حفظة بعدها بتفتحه من جديد
  async function begin(stores, mode, opts) {
    try { return db.transaction(stores, mode, opts); } catch (e) {
      if (e.name !== 'InvalidStateError' || st.closed) throw known(e);
      try { db = await openDB(DB); } catch (x) { throw x.code === 'OPEN' ? known(x.cause) : x; }
      watch();
      return db.transaction(stores, mode, opts);
    }
  }
  const bus = new BroadcastChannel(DB);
  const listeners = new Set();
  let marks = {}, forms = [], wiped = [], queue = Promise.resolve(), release, epoch = 0; // epoch: السجل اتبدّل كله، فأي فحص بدأ قبلها ملوش لازمة

  const st = {
    ledger: [], state: null, canWrite: false,
    health: null, // نتيجة فحص السلسلة. null = لسه بيتفحص
    broken: false, // السجل مش مقروء أصلاً: الرجوع من نسخة بس
    closed: false, // إصدار أحدث فتح القاعدة: لازم البرنامج يتفتح من جديد
    checking: null, persisting: null, // وعود: الفحص خلص، والموبايل وافق مايمسحش البيانات (true أو false)
    get backup() { return backupStatus(st.ledger, marks.drive); }, // اللي وصل Drive بس
    get shared() { return backupStatus(st.ledger, marks.share); }, // آخر مشاركة يدوية
    // حركات اتكتب نصها ولسه ماتسجّلتش. على الجهاز بس: مش في السجل ولا الأرصدة ولا النسخة
    get forms() { return forms; },
    get wiped() { return wiped; }, // دفاتر اتمسحت من هنا: { at, book, count }، عشان نسخها على Drive ماتتحسبش الدفتر الحالي
    cleaning: false, // المسح تمّ ولسه مسودات الشاشات وعلاماتها على الجهاز ماتشالتش
    async saveForm({ id = crypto.randomUUID(), op, input }) {
      if (typeof ops[op] !== 'function') fail('FIELD', 'عملية مش معروفة');
      const form = { id, op, input, at: new Date().toISOString() };
      await putForms(old => old.some(f => f.id === id) ? old.map(f => f.id === id ? form : f) : [...old, form]);
      return id;
    },
    dropForm: id => putForms(old => old.filter(f => f.id !== id)),
    // السجل التالف نسخته ليها علامتها، فترفع مرة كل معاد ومابتتحسبش نسخة سليمة
    backupDue: () => backupDue(isDamaged() ? backupStatus(st.ledger, marks.damaged) : st.backup, new Date().toISOString(), st.state.settings.backupAuto),
    buyerAges: () => buyerAges(st.state, { today: today() }),
    alerts: () => alerts(st.state, { today: today(), damaged: isDamaged(), backup: { due: st.backupDue(), since: st.backup.since, at: st.backup.at } }),
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    verify: () => verifyChain(st.ledger),

    async reload() {
      const tx = await begin(['ledger', 'meta']);
      const get = k => req(tx.objectStore('meta').get(k)), [ledger, mark, saved, gone, dirty] = await Promise.all([req(tx.objectStore('ledger').getAll()), get('backups'), get('forms'), get('wiped'), get('cleaning')]);
      st.ledger = ledger; marks = mark || {}; forms = saved || []; wiped = gone || []; st.cleaning = !!dirty;
      try { st.state = derive(ledger); st.broken = false; } catch { st.state = derive([]); st.broken = true; }
      listeners.forEach(f => f());
    },
    // آخر عملية وحركاتها، عشان الشاشة تعرض «تراجع عن كذا» وتبعت رقمها: run('undo', { opId })
    get lastOp() { const { lastOp: opId } = st.state.idx; return opId && { opId, recs: st.ledger.filter(r => r.opId === opId) }; },
    // عملية من ops.js بالاسم: run('sale', {...}, { formId, ...opts })
    // أو كذا عملية بحفظة واحدة: run([{ op, input, opts }, ...], { formId })
    // formId: الحركة الناقصة اللي اتكمّلت، بتتشال في نفس الحفظ
    run: (name, input, extra) => { const { steps, formId } = stepsOf(name, input, extra); return enqueue(() => plan(st.ledger, steps, newCtx(), st.state), formId); },
    // الورق القديم من السجل: lastId أو التسليم من state.deliveries، والاتفاق من state.agreements
    stateAt: lastId => stateAt(st.ledger, lastId),
    deliveryChanges: delivery => deliveryChanges(st.ledger, delivery),
    sinceAgreement: (agreement, opts) => sinceAgreement(st.ledger, agreement, opts),
    // نفس run من غير حفظ: رصيد كل طرف قبل وبعد
    preview: (name, input, extra) => preview(st.ledger, plan(st.ledger, stepsOf(name, input, extra).steps, newCtx(), st.state)),
    // الاستيراد بيقبل نص أو ملف مضغوط أو مش مضغوط
    inspectImport: text => inspectImport(st.ledger, text),
    /* حركات الشاشة جهّزتها بنفسها من ops. بتتفحص تاني هنا.
       after: آخر حركة كانت الشاشة شايفاها وقت التجهيز. لو السجل سبقها بتترفض وتتجهز من جديد، عشان ضغطتين مايتحسبوش مرتين */
    append: (recs, { formId, after } = {}) => enqueue(() => {
      if (after !== undefined && after !== (st.ledger.at(-1)?.id ?? null)) fail('STALE', 'السجل اتغيّر من ساعة ما فتحت الحركة. جرّب تاني');
      return recs;
    }, formId),
    async importText(text) { return (await enqueue(() => planImport(st.ledger, text))).length; },
    // النسخة مكان اللي على الموبايل. من غير accept (عدد الحركات اللي هتخرج) بترمي CONFIRM بالأعداد، عشان الشاشة تسأل
    async replaceBook(text, { accept } = {}) {
      return inLine(async () => {
        const look = await inspectImport(st.ledger, text);
        if (accept !== look.leaving) fail('CONFIRM', 'أكّد إن النسخة هتبقى مكان اللي على الموبايل', look);
        await swap(await planReplace(text));
      });
    },
    // سجل تالف: list وlost وmissing من recover.js قبل أي كتابة. text نسخة سليمة، أو من غيرها
    // from: ملف متعلّم تالف، لما الموبايل نفسه ضاع بعد التلف. على دفتر فاضي بس
    inspectRecover: async (text, { from } = {}) => planRecover(await rowsOf(from), text),
    // accept: كام عملية وحركة هتضيع. اللي ضاع بيتحفظ مع السجل القديم على جنب
    async recover(text, { accept, from } = {}) {
      return inLine(async () => {
        const r = await planRecover(await rowsOf(from), text);
        if (accept !== r.lost.length + r.missing) fail('CONFIRM', 'أكّد إنك شفت اللي هيضيع ومحتاج يتكتب تاني', r);
        await swap(r.list, { lost: r.lost, missing: r.missing });
        return r.list.length;
      });
    },
    /* مسح كل البيانات والبدء بدفتر فاضي. القديم بيفضل على جنب، زي أي استبدال. accept عدد الحركات اللي المستخدم شافه.
       بيعلّم cleaning في نفس الحفظ: لو البرنامج اتقفل بعده، الفتح الجاي يكمّل شيل المسودات ومايقولش «الدفتر ضاع» */
    wipe: ({ accept } = {}) => inLine(async () => {
      if (!st.ledger.length) fail('EMPTY', 'الدفتر فاضي');
      if (accept !== st.ledger.length) fail('CONFIRM', 'الدفتر اتغيّر من ساعة السؤال. جرّب تاني', { count: st.ledger.length });
      await swap([], {}, meta => {
        meta.put([...wiped, { at: new Date().toISOString(), book: st.ledger[0].id, count: st.ledger.length }], 'wiped');
        meta.put(true, 'cleaning');
        meta.delete('forms'); meta.delete('backups');
      });
    }),
    wipeDone: () => putMeta('cleaning', () => false, () => { st.cleaning = false; }),
    // السجلات اللي اتشالت باستبدال، وكل واحد بنص نسخته عشان يتشارك أو يرجع
    async asides() { return (await req((await begin('meta')).objectStore('meta').get('asides')) || []).map(({ at, ledger, lost = [], missing = 0 }) => ({ at, count: ledger.length, lost, missing, text: exportBook(ledger) })); },
    // file مضغوط، وبيتفحص قبل ما يخرج. التالف باسم متعلّم وملف لوحده، ومابيشيلش نسخة سليمة
    async prepareBackup() {
      const ledger = st.ledger, damaged = !(await check()).ok, at = new Date().toISOString();
      return { file: await pack(exportBook(ledger, { damaged: damaged || undefined })), name: `daftar2-${at.slice(0, 10)}-${at.slice(11, 19).replaceAll(':', '')}${damaged ? '-damaged' : ''}.json.gz`, damaged, token: { lastId: ledger.at(-1)?.id, damaged }, about: aboutBook(ledger, damaged) };
    },
    // بعد تأكيد الوصول بس. رفع فشل = ماتتندهش، فالعدّ يفضل زي ما هو
    confirmBackup: ({ damaged, ...token }, via) => putMeta('backups', () => {
      if (via !== 'drive' && via !== 'share') fail('FIELD', 'نوع نسخة مش معروف');
      const key = damaged ? 'damaged' : via;
      return { ...marks, [key]: newerMark(st.ledger, marks[key], { ...token, at: new Date().toISOString() }) };
    }, next => { marks = next; }),
  };

  function rowsOf(from) {
    if (!from) return st.ledger;
    if (st.ledger.length) fail('DIVERGED', 'الملف مش تكملة للي على الموبايل، فماينفعش يتدمج');
    return readDamaged(from);
  }
  const isDamaged = () => st.broken || st.health?.ok === false;
  async function check() {
    const mine = epoch, health = await st.verify();
    if (mine === epoch) st.health = health;
    return health;
  }
  const mustWrite = () => { if (st.closed) fail('UPDATE', 'فيه إصدار أحدث من البرنامج شغّال. اقفل ده وافتحه تاني'); if (!st.canWrite) fail('READONLY', 'البرنامج مفتوح في تبويب تاني، وده للقراءة بس'); };

  // العمليات واحدة ورا التانية، عشان ضغطتين سريعتين مايتداخلوش
  const putForms = change => putMeta('forms', () => change(forms), next => { forms = next; });
  function inLine(f) {
    const job = queue.then(() => { mustWrite(); return f(); }).catch(e => { throw e instanceof DOMException ? known(e) : e; });
    queue = job.catch(() => {});
    return job;
  }
  function putMeta(key, change, keep) {
    return inLine(async () => {
      const next = change(), tx = await begin('meta', 'readwrite'), done = finished(tx);
      tx.objectStore('meta').put(next, key);
      await done;
      keep(next);
      bus.postMessage('changed'); listeners.forEach(f => f());
    });
  }
  function enqueue(build, formId) {
    return inLine(async () => {
      if (st.broken) fail('DAMAGED', 'السجل تالف ومش مقروء. رجّع آخر نسخة سليمة الأول');
      const recs = await build();
      if (recs.length) await commit(recs, formId);
      return recs;
    });
  }

  // السجل كله يتبدّل، والقديم على جنب، في transaction واحدة
  async function swap(list, extra, also) {
    const rows = await chain('', list);
    const tx = await begin(['ledger', 'meta'], 'readwrite', { durability: 'strict' }), done = finished(tx);
    try {
      const store = tx.objectStore('ledger'), meta = tx.objectStore('meta');
      await checkTip(store);
      if (st.ledger.length) meta.put([...(await req(meta.get('asides')) || []), { at: new Date().toISOString(), ledger: st.ledger, ...extra }], 'asides');
      also?.(meta);
      store.clear();
      rows.forEach((r, i) => store.add({ ...r, seq: i + 1 }));
    } catch (e) { done.catch(() => {}); tx.abort(); throw e; }
    await done;
    epoch++;
    await st.reload();
    st.health = { ok: true, tip: rows.at(-1)?.hash || '' };
    bus.postMessage('swapped'); listeners.forEach(f => f());
  }
  // السجل المتخزّن لسه هو اللي في الذاكرة
  async function checkTip(store) {
    const cur = await req(store.openCursor(null, 'prev'));
    if ((cur?.value.hash || '') !== (st.ledger.at(-1)?.hash || '')) fail('STALE', 'السجل اتغيّر من مكان تاني. جرّب تاني');
  }
  async function commit(recs, formId) {
    appendChecked(st.ledger, recs);
    const last = st.ledger.at(-1), tip = last?.hash || '';
    let seq = last?.seq || 0;
    const rows = (await chain(tip, recs)).map(r => ({ ...r, seq: ++seq }));
    const tx = await begin(['ledger', 'meta'], 'readwrite', { durability: 'strict' }), done = finished(tx);
    try {
      const store = tx.objectStore('ledger');
      await checkTip(store);
      rows.forEach(r => store.add(r));
      if (formId) tx.objectStore('meta').put(forms.filter(f => f.id !== formId), 'forms');
    } catch (e) {
      done.catch(() => {});
      tx.abort();
      if (e.code === 'STALE') await st.reload();
      throw e;
    }
    await done;
    if (formId) forms = forms.filter(f => f.id !== formId);
    st.ledger = [...st.ledger, ...rows];
    st.state = derive(st.ledger);
    bus.postMessage('changed');
    listeners.forEach(f => f());
  }

  bus.onmessage = async ({ data }) => {
    if (data === 'swapped') { epoch++; st.health = null; }
    await st.reload();
    if (data === 'swapped') { await check(); listeners.forEach(f => f()); }
  };
  const never = new Promise(ok => { release = ok; }); // القفل يفضل معانا لحد ما التبويب يتقفل، أو إصدار أحدث يفتح
  function watch() { db.onversionchange = () => { db.close(); release(); st.closed = true; st.canWrite = false; listeners.forEach(f => f()); }; }
  watch();
  st.canWrite = await new Promise(ok => navigator.locks.request(DB, { ifAvailable: true }, lock => { ok(!!lock); return lock ? never : undefined; }));
  if (!st.canWrite) navigator.locks.request(DB, async () => { if (st.closed) return; await st.reload(); st.canWrite = true; listeners.forEach(f => f()); return never; });
  await st.reload();
  // الاتنين في الخلفية، عشان السجل الكبير مايعطّلش الفتح
  st.checking = check().then(() => listeners.forEach(f => f()));
  st.persisting = Promise.resolve(navigator.storage?.persist?.() ?? false).catch(() => false);
  return st;
}
