// يجمع البرنامج في docs/ (اللي GitHub Pages بينشره). node tools/build.mjs [مجلد]
// الشاشات والتقارير والعلف بتتاخد زي ما هي من app/، والتوصيل بالحسابات تعديلات قليلة مكتوبة هنا، وأي تعديل مالقاش مكانه بيوقّف البناء.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] || path.join(root, 'docs'));
const R = f => fs.readFileSync(path.join(root, f), 'utf8');
const { name, version } = JSON.parse(R('app/app.json'));
const S = f => R('app/screens/' + f), P = f => R('app/reports/' + f), F = f => R('app/feed/' + f), M = f => R('app/frames/' + f);

// كل [قديم، جديد] لازم يتلاقى n مرة بالظبط (مرة واحدة لو مش مكتوب)
export function patch(text, list, where) {
  for (const [a, b, n = 1] of list) {
    const c = text.split(a).length - 1;
    if (c !== n) throw new Error(`${where}: «${a.slice(0, 70)}» اتلاقت ${c} مرة، والمطلوب ${n}`);
    text = text.split(a).join(b);
  }
  return text;
}
// ملفات الشاشات سطورها const، والتوصيل بيبدّل دوال بالاسم
const open = js => js.replace(/^const /gm, 'let ');
const fixPad = js => js.replace(/^const pad=n=>/m, 'const p2=n=>').replaceAll('pad(d.', 'p2(d.');
const page = (title, css, body) => `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<link rel="stylesheet" href="font.css"><style>
${css}</style></head><body>${body}</body></html>
`;
const APP = '<div id="app"><div id="body"></div><div id="toast"></div></div>';
const script = js => (new vm.Script(`{${js}\n}`), `<script>{\n${js.replaceAll('</script', '<\\/script')}\n}</script>`);

const ACT = [["return save(v)}", 'return APP.act(()=>save(v))}'], ['X2[a](v);draw()});', 'APP.act(()=>{X2[a](v);draw()})});'], ["{saveEd();draw()}return}", '{APP.act(()=>{saveEd();draw()})}return}']];
const FORM = ["localStorage.setItem('samak2-form',", 'APP.keep('];

// أسامي الأوراق لصفحة الإعدادات، من ملف التقارير نفسه
function shapes() {
  const js = P('shape.js'), a = js.indexOf('const RS={'), b = js.indexOf('\nconst shD=');
  const RS = vm.runInNewContext(js.slice(a, b).replace('const RS=', 'RS=') + ';RS', { say() {} });
  return Object.entries(RS).map(([k, r]) => [k, r.ic, r.t]);
}
function screens() {
  const js = {};
  for (const f of ['core', 'flow', 'parts', 'form', 'sale', 'ui', 'act', 'settings', 'lists', 'cost', 'stl', 'arc', 'more', 'filter', 'find', 'first', 'ftrip', 'view', 'band', 'export', 'start']) js[f] = open(f === 'core' ? fixPad(S(f + '.js')) : S(f + '.js'));
  js.act = patch(js.act, ACT, 'act.js');
  js.lists = patch(js.lists, [["X2[e.key=='Enter'?'its':'ite']('');draw()", "APP.act(()=>{X2[e.key=='Enter'?'its':'ite']('');draw()})"]], 'lists.js');
  js.ui = patch(js.ui, [FORM, ["[['kk','الحسابات'],['log','كل الحركة']]", TABS], ["N('kk','acc','التقارير')", "N('hand','acc','التقارير')"], ["if(tb=='log')tb='kk'", "if(tb=='log')tb='hand'"]], 'ui.js');
  js.ui = patch(js.ui, [['[r.f,r.m,r.d,r.i,r.from].includes(id)', '[r.f,r.m,r.d,r.i,r.from,...(r.tr||[])].includes(id)'], ["r=>r.type==(k=='driver'?'trip':'ice')", "r=>k=='driver'?r.type=='trip'||!!r.tr:r.type=='ice'"]], 'ui.js lastMv');
  js.ui = patch(js.ui, [['${modeB()}</div><div class="dsh">', '${modeB()}</div>${swF()}<div class="dsh">']], 'ui.js dash');
  js.lists = patch(js.lists, [['aria-label="صادر ${esc(x)}"', 'aria-label="تحريك لأسفل ${esc(x)}"']], 'lists.js');
  js.settings = patch(js.settings, [[",feed:{t:'موردو العلف',o:'مورد',ic:'bag',n:'اسم المورد'}", '']], 'settings.js');
  js.arc = patch(js.arc, [["['مدفوع بعد التصفية',-z.after]", "['خصم علف',-z.fd],['مدفوع بعد التصفية',-z.after],['سماح',-z.fg]"]], 'arc.js');
  js.form = patch(js.form, [['التعديل في النسخة القادمة', 'تُعدّل من صفحة العلف']], 'form.js');
  js.first = patch(js.first, [['{id:uid(),kind:base,name:n};', '{id:uid(),kind:base,name:n,...(k==\'ice\'?{sp:ar(r.sp),fp:ar(r.fp)}:{})};']], 'first.js');
  js.flow = patch(js.flow, [["ODK='samak2-odd'", "ODK=parent.HOST.key+'odd'"]], 'flow.js');
  const cut = js.start.indexOf('function start(d)');
  if (cut < 0) throw new Error('start.js: مافيش start');
  // اللي بعد start وقبل التشغيل: قفل نتايج البحث بعد الاختيار. لازم يفضل
  const picks = js.start.match(/^for\(const k of\['party','tf'\]\).*$/m)?.[0];
  if (!picks) throw new Error('start.js: مافيش قفل البحث بعد الاختيار');
  js.start = patch(js.start.slice(0, cut) + picks + '\n', [["document.addEventListener('click',guard);", ''], ["addEventListener('popstate',()=>{arm=0;", 'APP.back=()=>{arm=0;'], ['else return;draw();guard()});', 'else return 0;draw();return 1};'], ["const guard=()=>{if(!arm)try{history.pushState({s:1},'');arm=1}catch{}}", 'let guard=()=>{}']], 'start.js');
  const css = ['base', 'set', 'dash', 'ops', 'calm', 'sale', 'one', 'band', 'export'].map(f => S(f + '.css')).join('\n') + R('app/frames/screens.css');
  const { first, ftrip, view, band, export: exp, start, ...rest } = js, order = ['core', 'flow', 'parts', 'form', 'sale', 'ui', 'act', 'settings', 'lists', 'cost', 'stl', 'arc', 'more', 'filter', 'find'].map(f => rest[f]);
  return page(name, css, APP + script([`const APP={},SHAPES=${JSON.stringify(shapes())};`, ...order, M('backup.js'), first, ftrip, view, band, exp, start, M('screens.js')].join('\n')));
}

export function build() {
  fs.rmSync(out, { recursive: true, force: true });
  const W = (f, data) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), data); };
  W('.nojekyll', '');
  W('font.css', S('font.css'));
  W('screens.html', screens());
  for (const [f, make] of Object.entries(MORE)) if (make) W(f, make());
  for (const f of fs.readdirSync(path.join(root, 'src'))) W('engine/' + f, R('src/' + f));
  const eng = js => js.replaceAll('../../src/', '../engine/');
  for (const f of fs.readdirSync(path.join(root, 'app/bridge'))) W('app/' + f, eng(R('app/bridge/' + f)));
  for (const f of fs.readdirSync(path.join(root, 'app/shell'))) if (!['sw.js', 'index.html'].includes(f)) W((f.endsWith('.js') ? 'app/' : '') + f, eng(R('app/shell/' + f)).replaceAll('%VERSION%', version).replaceAll('%NAME%', name));
  W('app/figures.js', P('figures.js').replaceAll("'./engine/", "'../engine/"));
  const core = fixPad(S('core.js')), end = core.indexOf('const TYPE=');
  if (end < 0) throw new Error('core.js: بيانات التجربة مش في مكانها');
  W('app/sample-data.js', core.slice(0, end) + '\nexport { seed };\n');
  W('app/sample-feed.js', `const HOST={};\n${F('util.js')}\n${F('seed.js')}\nexport { seedFeed };\n`);
  for (const f of fs.readdirSync(path.join(root, 'app/brand'))) W('icons/' + f, fs.readFileSync(path.join(root, 'app/brand', f)));
  const stamp = s => s.replaceAll('%VERSION%', version).replaceAll('%NAME%', name);
  W('index.html', stamp(R('app/shell/index.html')));
  // العامل بياخد قايمة الملفات وبصمتها، فأي ملف اتغيّر = مخزن جديد
  const files = fs.readdirSync(out, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => fs.statSync(path.join(out, f)).isFile() && f !== '.nojekyll').sort();
  const hash = crypto.createHash('sha256');
  for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
  W('sw.js', stamp(R('app/shell/sw.js')).replace('%BUILD%', hash.digest('hex').slice(0, 10)).replace("['%FILES%']", JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])));
  return files.length + 1;
}
// التقارير بنفس ترتيب reports/src/build.py، ومكان book.js (حسابات النموذج) الأرقام الحقيقية من figures.js
function reports() {
  const B = f => open(P('base/' + f + '.js')), js = {};
  js.core = patch(open(fixPad(P('base/core.js'))), [['settle:r=>[[r.f,-r.comm-(r.adj||0)]]', 'settle:r=>[[r.f,-r.comm-(r.xd||0)-(r.adj||0)]]']], 'reports core');
  js.flow = patch(B('flow'), [["let S={mode:'',tab:'home'", "let S={mode:'',tab:'hand'"], ["try{localStorage.setItem('samak2-dash',JSON.stringify({db,mode:S.mode}))}catch{}", '']], 'reports flow');
  js.ui = patch(B('ui'), [
    ['تحريك لأعلى: ${ago(s.date)}', 'آخر فاتورة ${ago(s.date)}'],
    [':dash()}</main>${ft}', ":RP[P]?RP[P]():dash()}</main>${ft}${RF[P]?RF[P]():''}"],
    ['${S.ed?`<div class="ov">${edPg()}</div>`:\'\'}`;', '${S.hs?`<div class="ov">${HP[S.hs]()}</div>`:\'\'}${S.ed?`<div class="ov">${edPg()}</div>`:\'\'}`;'],
    ["[['kk','الحسابات'],['log','كل الحركة']]", TABS],
    ["if(tb=='log')tb='kk'", "if(['log','kk','rp'].includes(tb))tb='hand'"],
    ["${N('kk','acc','التقارير')}", "${B('fnd','',I('find')+'بحث')}${N('hand','acc','التقارير')}"],
    ["try{localStorage.setItem('samak2-form',JSON.stringify({t:today(),op:S.op,og:S.og,lo:S.lo,F}))}catch{}", ''],
    // الأرقام هنا من المحرك بالقروش
    ['${m$(bal(e.id))}</span>`,\'rw\')', '${p$(bal(e.id))}</span>`,\'rw\')'], ['m$(pendA(e.id).a)', 'p$(pendA(e.id).a)'],
    [doLine(P('base/ui.js')), doLine(S('ui.js'))],
  ], 'reports ui');
  js.settings = patch(B('settings'), [["['lk','sun',", "SGx(),['lk','sun',"], ['let stPg=()=>{', 'let stPg=()=>{return stPg4();']], 'reports settings');
  js.stl = patch(B('stl'), [['sNet=s=>sGross(s)-s.comm', 'sNet=s=>sGross(s)-s.comm-(s.xd||0)']], 'reports stl');
  js.hand = open(P('hand.js'));
  js.filt = patch(open(P('filt.js')), [
    ["const shareFile=async f=>{try{if(!navigator.canShare?.({files:[f]}))return'no';await navigator.share({files:[f]});return'ok'}catch(e){return e.name=='AbortError'?'off':'no'}};".replace('const ', 'let '), 'let shareFile=f=>parent.HOST.shareFile(f);'],
    ['واتساب مش متاح من الصفحة دي. لما البرنامج يتفتح من موقعه على كروم، الزرار ده هيفتح واتساب والملف جواه.', 'المشاركة غير متاحة هنا. ابعت الملف من التنزيلات.'],
  ], 'filt');
  const start = B('start'), cut = start.indexOf('// زرار الرجوع بتاع الموبايل');
  if (cut < 0) throw new Error('reports start.js: مكان الرجوع اتغيّر');
  const css = ['base', 'set', 'dash', 'ops'].map(f => P('base/' + f + '.css')).join('') + P('rep.css') + R('app/frames/reports.css');
  return page(name, css, APP + script([js.core, js.flow, B('parts'), B('form'), js.ui, B('act'), js.settings, B('lists'), B('cost'), js.stl,
    'const p$=v=>m$(v/BK.unit),ps=v=>(v>0?\'+\':\'−\')+p$(Math.abs(v)),cF=c=>c&&(c.ct||c.c==\'bk\')?m$:p$,BK={unit:100};',
    P('font.js'), P('pdf.js'), js.filt, js.hand, open(P('stm.js')), open(P('rpt.js')), open(P('shape.js')), open(P('wire.js')), start.slice(0, cut), 'let fabAt=()=>{};',
    "for(const[k,w]of[['r','400 500'],['b','600 700']])document.fonts.add(new FontFace('IBM Plex Sans Arabic',b64(FNT[k].d),{weight:w}));", M('reports.js')].join('\n')));
}
// أزرار العمليات فوق الكشف بأسامي شاشات السمك، لأنها بتفتح هناك
const doLine = t => t.match(/^const DO=(.*);$/m)[1];
const TABS = "[['hand','التسليم'],['kk','الحسابات'],['rp','التقارير'],['log','الحركة']]";
// العلف: ملفاته زي ما هي من غير دفتر النموذج وبياناته، والورق بأداة الـPDF بتاعة التقارير
function feed() {
  const js = ['util', 'engine-book', 'ui', 'far', 'forms', 'pages', 'names'].map(f => F(f + '.js')).join('\n') + '\n' + patch(F('papers.js'), [['switchHTML,makeBook,engineBook,seedFeed}', 'switchHTML,engineBook,go(v){ACT.go(v);draw()}}']], 'papers');
  const html = page(name, S('band.css') + '\n' + F('feed.css') + '\n' + F('names.css'), '<div id="feed"></div>' + script([P('font.js'), 'const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);', P('pdf.js'), "PC.feed=['#8f431b','#fbeadf'];", `const Feed=(()=>{\n${js}\n})();`, M('feed.js')].join('\n')));
  return patch(html, [['<style>', '<style>:root{color-scheme:light dark}html,body{height:100%}body{margin:0}']], 'feed page');
}
const MORE = { 'reports.html': reports, 'feed.html': feed };
if (process.argv[1] === import.meta.filename) console.log(`${build()} ملف في ${path.relative(root, out) || out}، نسخة ${version}`);
