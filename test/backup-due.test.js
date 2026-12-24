// معاد النسخة التلقائية: كل ١٢ ساعة، في أول فرصة والبرنامج مفتوح.
import test from 'node:test';
import assert from 'node:assert/strict';
import { backupStatus, backupDue } from '../src/backup.js';

const L = [{ id: 'a' }, { id: 'b' }];
const due = (ledger, mark, now) => backupDue(backupStatus(ledger, mark), ledger.length, now);
const mark = (o = {}) => ({ lastId: 'a', via: 'drive', at: '2026-12-20T06:00:00.000Z', ...o });

test('كل ١٢ ساعة لو فيه جديد', () => {
  assert.equal(due([], null, '2026-12-20T06:00:00.000Z'), false, 'دفتر فاضي');
  assert.equal(due(L, null, '2026-12-20T06:00:00.000Z'), true, 'عمرها ما اترفعت');
  assert.equal(due(L, mark(), '2026-12-20T17:59:59.000Z'), false);
  assert.equal(due(L, mark(), '2026-12-20T18:00:00.000Z'), true);
  assert.equal(due(L, mark(), '2026-12-25T09:00:00.000Z'), true, 'كان مقفول أيام: أول ما يفتح');
  assert.equal(due(L, mark({ lastId: 'b' }), '2026-12-25T09:00:00.000Z'), false, 'مافيش جديد يترفع');
});

test('ساعة الموبايل رجعت لورا، أو آخر نسخة كانت مشاركة يدوية: يرفع', () => {
  assert.equal(due(L, mark(), '2026-12-19T06:00:00.000Z'), true);
  assert.equal(due(L, mark({ via: 'share', lastId: 'b' }), '2026-12-20T07:00:00.000Z'), true);
});
