// ياخد أحدث نسخة من الشاشات والتقارير والعلف من مجلد المشروع. node tools/take.mjs [المجلد]
import fs from 'node:fs';
import path from 'node:path';
const from = process.argv[2] || '/mnt/project-files', to = path.resolve(import.meta.dirname, '../app');
const D = 'dashboard-simple/', R = 'reports/src/', F = 'feed/src/';
const PARTS = {
  screens: [D, ['font.css', 'base.css', 'set.css', 'dash.css', 'ops.css', 'calm.css', 'sale.css', 'one.css', 'band.css', 'export.css', 'core.js', 'flow.js', 'parts.js', 'form.js', 'sale.js', 'ui.js', 'act.js', 'settings.js', 'lists.js', 'cost.js', 'stl.js', 'arc.js', 'more.js', 'filter.js', 'find.js', 'first.js', 'ftrip.js', 'view.js', 'band.js', 'export.js', 'start.js']],
  reports: [R, ['base/core.js', 'base/flow.js', 'base/parts.js', 'base/form.js', 'base/ui.js', 'base/act.js', 'base/settings.js', 'base/lists.js', 'base/cost.js', 'base/stl.js', 'base/start.js', 'base/base.css', 'base/set.css', 'base/dash.css', 'base/ops.css', 'rep.css', 'font.js', 'pdf.js', 'filt.js', 'hand.js', 'stm.js', 'rpt.js', 'shape.js', 'wire.js', 'figures.js']],
  feed: [F, ['util.js', 'engine-book.js', 'ui.js', 'far.js', 'forms.js', 'pages.js', 'names.js', 'papers.js', 'seed.js', 'feed.css', 'names.css']],
  brand: ['brand/', ['icon-192.png', 'icon-512.png', 'maskable-192.png', 'maskable-512.png', 'favicon-32.png', 'mark.svg']],
};
let n = 0;
for (const [name, [dir, files]] of Object.entries(PARTS)) for (const f of files) {
  const a = fs.readFileSync(path.join(from, dir, f)), out = path.join(to, name, f);
  if (fs.existsSync(out) && fs.readFileSync(out).equals(a)) continue;
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, a); n++; console.log('جديد:', name + '/' + f);
}
console.log(n ? `${n} ملف اتغيّر. شغّل npm run build وبعده الاختبارات` : 'مافيش جديد');
