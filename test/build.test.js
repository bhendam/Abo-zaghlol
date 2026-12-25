// النشر: رقم النسخة واحد في البرنامج والعامل، وكل ملف محتاجه البرنامج من غير نت موجود في القايمة، ومافيش طلب لموقع بره
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..');
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const list = d => fs.readdirSync(d, { recursive: true }).filter(f => fs.statSync(path.join(d, f)).isFile() && f !== '.nojekyll').sort();

test('البناء كامل، والمنشور في docs هو نفس الكود', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'build-'));
  try {
    execFileSync('node', [path.join(root, 'tools/build.mjs'), d]);
    const { version } = JSON.parse(read(root, 'app/app.json')), files = list(d), sw = read(d, 'sw.js');
    assert.ok(sw.includes(`VERSION = '${version}'`)); assert.ok(read(d, 'app/shell.js').includes(`VERSION = '${version}'`));
    const cached = JSON.parse(sw.match(/const FILES = (\[.*\]);/)[1]);
    assert.deepEqual(cached.filter(f => f !== './').sort(), files.filter(f => !['index.html', 'sw.js'].includes(f)));
    for (const f of files.filter(f => /\.(js|html|css|json)$/.test(f))) {
      const t = read(d, f); assert.doesNotMatch(t, /%(VERSION|NAME|BUILD|FILES)%/, f);
      assert.doesNotMatch(t, /(src|href)="https?:|url\(["']?https?:|import[^;]*["']https?:|fetch\(["']http/, f);
    }
    assert.deepEqual(files, list(path.join(root, 'docs')), 'شغّل npm run build');
    for (const f of files) assert.ok(fs.readFileSync(path.join(d, f)).equals(fs.readFileSync(path.join(root, 'docs', f))), f + ' في docs قديم. شغّل npm run build');
  } finally { fs.rmSync(d, { recursive: true }); }
});
