// كل رسالة عامية في الحسابات ممكن توصل لصاحب الشغل لها صيغة رسمية في app/bridge/words.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FORMAL, SHAPED, formal } from '../app/bridge/words.js';
const COLLOQUIAL = /مافيش|(^|[\s«])(ما|هي|بي|بت)[؀-ۿ]*ش(?=$|[\s،.:»])|سواق|تلج|لسه|كده|عشان|اللي|(^|\s)(ات)[؀-ۿ]+|(^|\s)(ده|دي|مش|بس|فيه|هو|تاني|بره|جوه|الغيه?ا?|بيت[؀-ۿ]+|هي?ت[؀-ۿ]+)(?=$|[\s،.:])|بيعة|مشوار/;
test('مافيش رسالة عامية توصل للشاشة', () => {
  const left = [];
  for (const f of fs.readdirSync(new URL('../src/', import.meta.url)).filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    for (const [q] of src.matchAll(/'[^'\n]*'|`[^`\n]*`/g)) {
      const t = q.slice(1, -1).replace(/\$\{[^}]*\}/g, '5');
      if (t !== '5 تلج' && COLLOQUIAL.test(t) && formal(t) === t) left.push(`${f}: ${t}`);
    }
  }
  assert.deepEqual(left, []);
  for (const t of Object.values(FORMAL)) assert.ok(!COLLOQUIAL.test(t), t);
  assert.ok(SHAPED.length && formal('فيه 2 تلج مستني تأكيد، وتكلفته مش داخلة التصفية').includes('2 ثلج'));
});
