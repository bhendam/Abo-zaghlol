// الحفظ في IndexedDB. إضافة بس، وكل عملية في transaction واحدة، وتبويب واحد يكتب.
import { fail } from './errors.js';
import { derive } from './derive.js';
import { appendChecked } from './rules.js';
import { chain, verifyChain } from './chain.js';
import { exportBook, planImport, backupStatus, backupDue, newerMark } from './backup.js';
import { preview } from './preview.js';
import { alerts } from './alerts.js';
import { buyerAges } from './buyers.js';
import * as ops from './ops.js';

const DB = 'daftar2';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const finished = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = () => no(tx.error || new Error('الحفظ اتلغى')); });

function openDB() {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('ledger', { keyPath: 'seq' }); r.result.createObjectStore('meta'); };
  return req(r);
}
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

const newCtx = () => ({ today: today(), now: new Date().toISOString(), newId: () => crypto.randomUUID() });

export async function openStore() {
  const db = await openDB();
  const bus = new BroadcastChannel(DB);
  const listeners = new Set();
  let marks = {}, forms = [], queue = Promise.resolve();

  const st = {
    ledger: [], state: null, health: null, canWrite: false,
    get backup() { return backupStatus(st.ledger, marks.drive); }, // اللي وصل Drive بس
    get shared() { return backupStatus(st.ledger, marks.share); }, // آخر مشاركة يدوية
    // حركات اتكتب نصها ولسه ماتسجّلتش. على الجهاز بس: مش في السجل ولا الأرصدة ولا النسخة
    get forms() { return forms; },
    async saveForm({ id = crypto.randomUUID(), op, input }) {
      if (typeof ops[op] !== 'function') fail('FIELD', 'عملية مش معروفة');
      const form = { id, op, input, at: new Date().toISOString() };
      await putForms(old => old.some(f => f.id === id) ? old.map(f => f.id === id ? form : f) : [...old, form]);
      return id;
    },
    dropForm: id => putForms(old => old.filter(f => f.id !== id)),
    backupDue: () => backupDue(st.backup, new Date().toISOString(), st.state.settings.backupAuto),
    buyerAges: () => buyerAges(st.state, { today: today() }),
    alerts: () => alerts(st.state, { today: today(), backup: { due: st.backupDue(), since: st.backup.since, at: st.backup.at } }),
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    verify: () => verifyChain(st.ledger),

    async reload() {
      const tx = db.transaction(['ledger', 'meta']);
      const [ledger, mark, saved] = await Promise.all([req(tx.objectStore('ledger').getAll()), req(tx.objectStore('meta').get('backups')), req(tx.objectStore('meta').get('forms'))]);
      st.ledger = ledger; marks = mark || {}; forms = saved || []; st.state = derive(ledger);
      listeners.forEach(f => f());
    },
    // عملية من ops.js بالاسم، زي run('sale', {...})
    // formId: الحركة الناقصة اللي اتكمّلت، بتتشال في نفس الحفظ
    run: (name, input, { formId, ...opts } = {}) => enqueue(() => ops[name](st.state, input, newCtx(), opts), formId),
    // نفس run من غير حفظ: رصيد كل طرف قبل وبعد
    preview: (name, input, opts) => preview(st.ledger, ops[name](st.state, input, newCtx(), opts)),
    async importText(text) { return (await enqueue(() => planImport(st.ledger, text))).length; },
    async prepareBackup() { return { text: exportBook(st.ledger), token: { lastId: st.ledger.at(-1)?.id } }; },
    // بعد تأكيد الوصول بس. رفع فشل = ماتتندهش، فالعدّ يفضل زي ما هو
    confirmBackup: (token, via) => putMeta('backups', () => {
      if (via !== 'drive' && via !== 'share') fail('FIELD', 'نوع نسخة مش معروف');
      return { ...marks, [via]: newerMark(st.ledger, marks[via], { ...token, at: new Date().toISOString() }) };
    }, next => { marks = next; }),
  };

  const mustWrite = () => { if (!st.canWrite) fail('READONLY', 'البرنامج مفتوح في تبويب تاني، وده للقراءة بس'); };

  // العمليات واحدة ورا التانية، عشان ضغطتين سريعتين مايتداخلوش
  const putForms = change => putMeta('forms', () => change(forms), next => { forms = next; });
  function putMeta(key, change, keep) {
    const job = queue.then(async () => {
      mustWrite();
      const next = change(), tx = db.transaction('meta', 'readwrite'), done = finished(tx);
      tx.objectStore('meta').put(next, key);
      await done;
      keep(next);
      bus.postMessage('changed'); listeners.forEach(f => f());
    });
    queue = job.catch(() => {});
    return job;
  }
  function enqueue(build, formId) {
    const job = queue.then(async () => {
      mustWrite();
      const recs = await build();
      if (recs.length) await commit(recs, formId);
      return recs;
    });
    queue = job.catch(() => {});
    return job;
  }

  async function commit(recs, formId) {
    appendChecked(st.ledger, recs);
    const last = st.ledger.at(-1), tip = last?.hash || '';
    let seq = last?.seq || 0;
    const rows = (await chain(tip, recs)).map(r => ({ ...r, seq: ++seq }));
    const tx = db.transaction(['ledger', 'meta'], 'readwrite', { durability: 'strict' }), done = finished(tx);
    try {
      const store = tx.objectStore('ledger');
      const cur = await req(store.openCursor(null, 'prev'));
      if ((cur?.value.hash || '') !== tip) fail('STALE', 'السجل اتغيّر من مكان تاني. جرّب تاني');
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

  bus.onmessage = () => { st.reload(); };
  const never = new Promise(() => {}); // القفل يفضل معانا لحد ما التبويب يتقفل
  st.canWrite = await new Promise(ok => navigator.locks.request(DB, { ifAvailable: true }, lock => { ok(!!lock); return lock ? never : undefined; }));
  if (!st.canWrite) navigator.locks.request(DB, async () => { await st.reload(); st.canWrite = true; listeners.forEach(f => f()); return never; });
  await st.reload();
  st.health = await st.verify();
  return st;
}
