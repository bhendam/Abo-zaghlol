// ملف Excel: بيتفتح ويتقري بأداة تانية مش بتاعتنا، والصفر اللي في أول الرقم موجود، والورقة من اليمين
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { xlsx } from '../src/xlsx.js';

const has = (() => { try { execFileSync('unzip', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();
test('ملف Excel سليم: zip صحيح، والخلايا نص زي ما هي', { skip: !has && 'unzip مش موجود' }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'xl-')), f = path.join(d, 'a.xlsx');
  try {
    fs.writeFileSync(f, xlsx({ name: 'العملاء', head: ['الاسم', 'رقم'], rows: [['أ & <ب> "ج"\u0001', '01000000001'], ['=1+1', ''], ['', '+201000000002']] }));
    execFileSync('unzip', ['-tq', f]); // بيراجع CRC كل ملف جواه
    const x = execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString();
    assert.match(x, /rightToLeft="1"/);
    assert.match(x, /<c r="B2"[^>]*t="inlineStr"><is><t[^>]*>01000000001<\/t>/);
    assert.match(x, />أ &amp; &lt;ب&gt; &quot;ج&quot;</); assert.match(x, /t="inlineStr"><is><t[^>]*>=1\+1</); assert.doesNotMatch(x, /<f>|\u0001/);
    assert.equal((x.match(/<row /g) || []).length, 4);
  } finally { fs.rmSync(d, { recursive: true }); }
});
