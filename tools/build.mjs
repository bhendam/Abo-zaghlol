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
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="font.css"><style>
${css}</style></head><body>${body}</body></html>
`;
const APP = '<div id="app"><div id="body"></div><div id="toast"></div></div>';
const script = js => (new vm.Script(`{${js}\n}`), `<script>{\n${js.replaceAll('</script', '<\\/script')}\n}</script>`);

const ACT = [["return save(v)}", 'return APP.act(()=>save(v))}'], ['X2[a](v);draw()});', 'APP.act(()=>{X2[a](v);draw()})});'], ["{saveEd();draw()}return}", '{APP.act(()=>{saveEd();draw()})}return}']];
const FORM = ["localStorage.setItem('samak2-form',", 'APP.keep('];

function screens() {
  const js = {};
  for (const f of ['core', 'flow', 'parts', 'form', 'sale', 'ui', 'act', 'settings', 'lists', 'cost', 'stl', 'arc', 'more', 'filter', 'find', 'first', 'start']) js[f] = open(f === 'core' ? fixPad(S(f + '.js')) : S(f + '.js'));
  js.act = patch(js.act, ACT, 'act.js');
  js.lists = patch(js.lists, [["X2[e.key=='Enter'?'its':'ite']('');draw()", "APP.act(()=>{X2[e.key=='Enter'?'its':'ite']('');draw()})"]], 'lists.js');
  js.ui = patch(js.ui, [FORM, ['تحريك لأعلى ${ago(s.date)}', 'آخر فاتورة ${ago(s.date)}']], 'ui.js');
  js.lists = patch(js.lists, [['aria-label="صادر ${esc(x)}"', 'aria-label="تحريك لأسفل ${esc(x)}"']], 'lists.js');
  js.form = patch(js.form, [['التعديل في النسخة القادمة', 'تُعدّل من صفحة العلف']], 'form.js');
  js.first = patch(js.first, [['{id:uid(),kind:base,name:n};', '{id:uid(),kind:base,name:n,...(k==\'ice\'?{sp:ar(r.sp),fp:ar(r.fp)}:{})};']], 'first.js');
  const cut = js.start.indexOf('function start(d)');
  if (cut < 0) throw new Error('start.js: مافيش start');
  js.start = patch(js.start.slice(0, cut), [["document.addEventListener('click',guard);", ''], ["addEventListener('popstate',()=>{arm=0;", 'APP.back=()=>{arm=0;'], ['else return;draw();guard()});', 'else return 0;draw();return 1};'], ["const guard=()=>{if(!arm)try{history.pushState({s:1},'');arm=1}catch{}}", 'let guard=()=>{}']], 'start.js');
  const css = ['base', 'set', 'dash', 'ops', 'calm', 'sale'].map(f => S(f + '.css')).join('\n') + R('app/frames/screens.css');
  const { first, start, ...rest } = js, order = ['core', 'flow', 'parts', 'form', 'sale', 'ui', 'act', 'settings', 'lists', 'cost', 'stl', 'arc', 'more', 'filter', 'find'].map(f => rest[f]);
  return page(name, css, APP + script(['const APP={};', ...order, M('backup.js'), first, start, M('screens.js')].join('\n')));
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
const MORE = {};
if (process.argv[1] === import.meta.filename) console.log(`${build()} ملف في ${path.relative(root, out) || out}، نسخة ${version}`);
