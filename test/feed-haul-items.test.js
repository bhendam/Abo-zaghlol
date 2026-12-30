// أسامي بنود النقل: علامة للشاشة بس، ومابتغيّرش أي مبلغ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedBook } from './feed-helpers.js';
const code = c => e => e.code === c;

test('بنود النقل: فاضية في الأول، وبتتحفظ، وشكلها بيتفحص، والصافي ثابت', () => {
  const b = feedBook();
  assert.equal(b.s.settings.feedHaulItems, null);
  const was = JSON.stringify([...b.s.feed.lines]);
  b.do('setSettings', { feedHaulItems: ['عربية'] });
  assert.deepEqual(b.s.settings.feedHaulItems, ['عربية']);
  b.do('setSettings', { feedHaulItems: [] });
  assert.deepEqual(b.s.settings.feedHaulItems, []);
  assert.equal(JSON.stringify([...b.s.feed.lines]), was);
  for (const v of ['x', [''], ['a', 'a'], [1]]) assert.throws(() => b.do('setSettings', { feedHaulItems: v }), code('FIELD'), JSON.stringify(v));
});
