// النسخ على Drive من ناحية المستخدم: الربط، والمعاد، والتنبيه لو وقف، واختيار نسخة ترجع. الكلام مع جوجل نفسه في drive.js.
// «تلقائي» = والبرنامج مفتوح ومعاه نت. مافيش حاجة بتترفع وهو مقفول، والكلام على الشاشة بيقول كده.
import { makeDrive, readClient } from './drive.js';
import { pickFile } from './files.js';

// drive.file بيشوف ملفات نفس مشروع جوجل بس: مشروع جديد مابيشوفش نسخ القديم، فمانقولش «مافيش» وخلاص
const OTHER = 'إذا كانت لديك نسخ في مجلد «الشادر - نسخ احتياطية» على Drive، فقد أُنشئت بملف ربط آخر. نزّل أحدث ملف منها، ثم اختر استرجاع من ملف على الهاتف.';
const HOUR = 3600e3, DAY = 24 * HOUR;
const WHY = {
  NET: 'لا يوجد اتصال بالإنترنت، أو الاتصال ضعيف.', BUSY: 'خدمة Google لم تستجب.', BAD: 'الملف لم يصل كاملًا إلى Drive.', GONE: 'الملف غير موجود على Drive.',
  FULL: 'مساحة Drive ممتلئة.', AUTH: 'انتهى إذن Google أو أُلغي. أعد الربط.', CLIENT: 'بيانات الربط غير صحيحة، أو حُذفت من Google.', API: 'خدمة Google Drive API غير مفعّلة في مشروع Google.',
  USER: 'الحساب المختار ليس الحساب الذي أُنشئ به الربط في Google. اختر نفس الحساب.', DENIED: 'لم تتم الموافقة في صفحة Google.', SCOPE: 'لم يُمنح إذن حفظ الملفات. أعد الربط ووافق على الإذن.',
  FILE: 'الملف ليس ملف الربط. اختر الملف الذي نزل من Google واسمه يبدأ بـ client_secret.', KIND: 'نوع الربط في Google يجب أن يكون Web application.', REDIRECT: 'رابط البرنامج غير مضاف في Google تحت Authorized redirect URIs.',
};
const STOP = ['AUTH', 'USER', 'CLIENT', 'API', 'FULL']; // مابتتحلّش لوحدها

/* store: () => الدفتر · box: مكان نص على الجهاز · ui: ask وtellUser والكلام · changed: حالة النسخ اتغيّرت · recover: رجوع من نسخة تالفة على موبايل فاضي */
export function makeCloud({ store, box, key, sample, here, tag, ui, changed, recover, fetch = (...a) => window.fetch(...a), now = () => Date.now() }) {
  const { ask, tellUser, ops, stamp, words, esc } = ui;
  const keys = { get() { try { return JSON.parse(box.getItem(key)); } catch { return null; } }, set(v) { v ? box.setItem(key, JSON.stringify(v)) : box.removeItem(key); } };
  const note = x => { const k = keys.get(); if (k) keys.set({ ...k, ...x }); };
  const drive = makeDrive({ fetch, keys, now });
  const linked = () => !sample && drive.linked;
  const hurt = () => store().broken || store().health?.ok === false;
  const why = e => WHY[e.code] || words(e.message);
  const mark = () => store().backup;
  // Drive هو الحكم: ربط بحساب جديد، أو آخر نسخة اتمسحت من هناك = مافيش نسخة، مهما كان متسجّل على الموبايل
  // gone بيفضل بعد فك الربط: النسخة لسه مش هناك
  const lost = () => !sample && (!!keys.get()?.gone || (linked() && !drive.last));
  const status = () => lost() ? { done: false, since: new Set(store().ledger.map(r => r.opId)).size, at: null } : mark();

  let job = null, next = 0, tries = 0;
  async function run() {
    const s = store(), p = await s.prepareBackup(), d = new Date(now()), z = n => String(n).padStart(2, '0');
    const name = `shader-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${p.damaged ? '-damaged' : ''}.json.gz`;
    await drive.backup({ file: p.file, name, about: p.about });
    await s.confirmBackup(p.token, 'drive');
    note({ err: null, seen: now(), ...(!p.damaged && { gone: false }) });
    return p;
  }
  // رفعة واحدة في الوقت الواحد، واللي يطلب في النص يستنى نفسها
  function upload() {
    return job ??= run().then(p => { tries = 0; next = 0; return p; }, e => {
      if (e.code === 'GONE') e.code = 'BUSY';
      note({ err: { code: e.code || 'BUSY', at: now() } });
      next = now() + (STOP.includes(e.code) ? HOUR : Math.min(30, 2 ** tries++) * 60e3);
      console.warn('drive', e.code, e.message);
      throw e;
    }).finally(() => { job = null; changed(); });
  }
  let looking = false;
  async function tick() {
    const s = store();
    if (looking || job || !linked() || !s?.canWrite || !s.ledger.length || !navigator.onLine || now() < next) return changed();
    looking = true;
    try {
      await s.checking;
      // وعطل اتصلّح من بره (خدمة اتفعّلت مثلاً) بيتعرف من نفس السؤال. المساحة بس بتتعرف من رفع بجد
      const err = keys.get().err?.code, heal = STOP.includes(err) && err !== 'FULL';
      if (!hurt() && drive.last && !keys.get().gone && (heal || now() - (keys.get().seen || 0) > DAY)) {
        const ok = await drive.still();
        note({ seen: now(), ...(!ok && { gone: true }), ...(heal && { err: null }) });
      }
      if (s.backupDue() || (!hurt() && lost())) await upload(); else changed();
    } catch (e) {
      if (!job && next <= now()) { next = now() + 5 * 60e3; if (STOP.includes(e.code)) note({ err: { code: e.code, at: now() } }); }
      changed();
    } finally { looking = false; }
  }

  async function go(client) {
    if (!navigator.onLine) return tellUser('لا يوجد إنترنت', 'الربط يحتاج اتصالًا بالإنترنت.');
    location.href = await drive.start(client, here, tag);
    await new Promise(ok => setTimeout(ok, 10e3)); // الصفحة خارجة لجوجل
  }
  async function connect() {
    const k = keys.get(), old = k?.id && k?.secret ? { id: k.id, secret: k.secret } : null;
    for (;;) {
      const v = await ask({ t: 'ربط Google Drive', x: old ? 'تفتح صفحة Google لاختيار الحساب والموافقة، ثم تعود إلى البرنامج.' : 'يلزم إعداد مرة واحدة في صفحة Google، وينتهي بملف اسمه يبدأ بـ client_secret. اختره هنا.\nيبقى الملف على هذا الهاتف، ولا يدخل في الدفتر.',
        b: [...(old ? [['again', 'إعادة الربط']] : []), ['file', old ? 'اختيار ملف ربط آخر' : 'اختيار ملف الربط'], ['copy', 'نسخ رابط البرنامج لصفحة Google']] });
      if (!v) return;
      if (v === 'again') return go(old);
      if (v === 'copy') { let ok = true; try { await navigator.clipboard.writeText(here); } catch { ok = false; } await tellUser(ok ? 'نُسخ الرابط' : 'انسخ الرابط', here); continue; }
      const f = await pickFile(document.querySelector('#file'));
      if (!f) continue;
      let client; try { client = readClient(await f.text(), here); } catch (e) { await tellUser('لم يتم الربط', why(e)); continue; }
      return go(client);
    }
  }
  const testing = () => drive.until ? `\nالمشروع في Google في وضع Testing، فينتهي الإذن ${stamp(drive.until)}. للربط الدائم أنشئ مشروعًا من نوع Personal واختر ملفه.` : '';

  // المستخدم رجع من صفحة جوجل. النتيجة بتتقال بعد أول نسخة مؤكدة، مش بعد الموافقة
  async function back(q) {
    if (sample) return;
    try { if (!await drive.finish(q)) return; } catch (e) { changed(); return tellUser('لم يتم الربط', why(e)); }
    next = 0;
    try {
      const mail = await drive.account(); note({ mail });
      if (!store().ledger.length) {
        const L = (await drive.list()).filter(c => !dead(c));
        changed();
        return L.length ? 'restore' : tellUser('تم الربط', `الحساب: ${mail}.\nالدفتر فارغ، ولم تظهر نسخ لهذا الربط.\n${OTHER}\nإذا كان هذا أول استخدام، فالنسخ يبدأ مع التسجيل.${testing()}`);
      }
      const p = await upload();
      return tellUser('تم الربط ووصلت أول نسخة', `الحساب: ${mail}.\n${ops(p.about.count)} على Drive، في مجلد «الشادر - نسخ احتياطية».${testing()}`);
    } catch (e) { note({ err: { code: e.code || 'BUSY', at: now() } }); changed(); return tellUser('تم الربط، ولم تصل أي نسخة بعد', why(e)); }
  }
  // «انسخ الآن»
  async function send() {
    try { const p = await upload(); return tellUser(p.damaged ? 'وصلت نسخة معلّمة تالفة' : 'وصلت النسخة إلى Drive', `${ops(p.about.count)}، ${stamp(now())}.${p.damaged ? '\nالدفتر فيه جزء تالف. أصلحه من آخر نسخة سليمة.' : ''}`); } catch (e) {
      if (!STOP.includes(e.code)) return tellUser('لم تصل النسخة إلى Drive', `${why(e)}\nيُعاد النسخ تلقائيًا والبرنامج مفتوح.`);
      return fix();
    }
  }
  async function fix() {
    const c = keys.get()?.err?.code;
    const v = await ask({ t: 'توقف النسخ على Drive', x: why({ code: c, message: '' }), b: c === 'FULL' ? [['now', 'المحاولة مرة أخرى']] : c === 'API' ? [['now', 'المحاولة مرة أخرى'], ['link', 'إعادة الربط']] : [['link', 'إعادة الربط']], no: 'إغلاق' });
    if (v === 'now') return send();
    if (v === 'link') return connect();
  }
  async function unlink() {
    if (await ask({ t: 'إلغاء الربط مع Drive', x: 'يتوقف النسخ التلقائي. النسخ الموجودة على Drive تبقى.', b: [['y', 'إلغاء الربط', 'no']], no: 'رجوع' })) { const gone = lost(); await drive.unlink(); if (gone) keys.set({ gone }); changed(); }
  }
  const dead = c => c.book !== store().ledger[0]?.id && store().wiped.some(w => w.book === c.book);
  // اختيار نسخة ترجع. التالفة لطريق لوحده، وعلى موبايل فاضي بس
  async function pick() {
    let L; try { L = await drive.list(); } catch (e) { await tellUser('لم تُقرأ النسخ من Drive', why(e)); return null; }
    if (!L.length) { await tellUser('لم تظهر نسخ', `الحساب: ${keys.get()?.mail || 'غير معروف'}.\n${OTHER}`); return null; }
    const book = store().ledger[0]?.id || L.find(c => !dead(c))?.book; // دفتر فاضي: الأحدث هو المقصود، والباقي متعلّم
    const v = await ask({ t: 'اختيار نسخة من Drive', html: L.slice(0, 40).map((c, i) => `<div class="rw"><span>${esc(stamp(c.at))}<br><small>${ops(c.count)}${dead(c) ? ' · دفتر ممسوح' : book && c.book !== book ? ' · دفتر آخر' : ''}${c.damaged ? ' · تالفة' : ''}</small></span><button data-v="${i}">اختيار</button></div>`).join('') });
    if (v === null) return null;
    const c = L[+v];
    try {
      const f = await drive.download(c);
      if (!c.damaged) return f;
      if (store().ledger.length) { await tellUser('النسخة تالفة', 'اختر نسخة سليمة.'); return null; }
      const good = L.find(x => x.book === c.book && !x.damaged);
      await recover(good ? await drive.download(good) : undefined, f);
      return null;
    } catch (e) { if (!WHY[e.code] || e.code === 'FILE') throw e; await tellUser('لم تنزل النسخة', why(e)); return null; }
  }
  // سطر فوق الشاشة: وقف ومحتاج المستخدم، أو يوم كامل من غير ما الجديد يوصل
  function warn() {
    if (!linked()) return null;
    const k = keys.get(), b = status();
    if (STOP.includes(k.err?.code)) return ['bad', `توقف النسخ على Drive. ${why({ code: k.err.code })}`, 'drive', 'إصلاح'];
    if (b.since && now() - Math.max(Date.parse(b.at) || 0, k.linkedAt || 0) > DAY) return ['', 'العمليات الجديدة لم تصل إلى Drive منذ أكثر من يوم. افتح البرنامج ومعه إنترنت.'];
    return null;
  }
  return {
    get linked() { return linked(); }, status, tick, connect, back, send, unlink, pick, fix, warn,
    online() { next = 0; return tick(); },
    // التطبيق مقفول (أندرويد بس): أي جديد يترفع من غير ما يستنى العدد. الدفتر التالف بيستنى المستخدم
    async quiet() { if (linked() && store().canWrite && store().ledger.length && !hurt() && status().since) await upload().catch(() => {}); },
    info: () => { const k = keys.get(); return { linked: linked(), mail: k?.mail || '', busy: !!job, err: linked() && k.err ? why(k.err) : '', until: linked() ? drive.until : null }; },
  };
}
