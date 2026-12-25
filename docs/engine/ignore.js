// «تجاهل» لتنبيهات العلم: التنبيه بيختفي طول ما حالته زي ما اتجاهلت، وأي تغيّر فيها بيرجّعه.
import { fail } from './errors.js';
import { maker } from './make.js';

// حالة كل تنبيه: الأرقام اللي لو اتغيّرت يبقى خبر جديد. الأيام مش منها لأنها بتزيد لوحدها. اللي مش هنا مالوش تجاهل
const STATE = {
  negative_cash: a => [a.amount], late_payment: a => [a.amount, a.since], negative_boxes: a => [a.intact, a.damaged], idle_boxes: a => [a.intact, a.since],
  unpaid_settlement: a => [a.amount], old_cycle: a => [a.since], driver_damage: a => [a.count], feed_over: a => [a.over], feed_line_over: a => [a.over],
};
// قايمة العلم من غير المتجاهَل، ومعاها ignored. key و print بيتبعتوا زي ما هم لـ ignoreAlert
export function knowList(state, all) {
  const items = [], ignored = [];
  for (const a of all) {
    const x = STATE[a.kind] ? { ...a, key: `${a.kind}:${a.id}`, print: STATE[a.kind](a).join('|') } : a;
    (x.key && state.idx.ignored.get(x.key) === x.print ? ignored : items).push(x);
  }
  return { count: items.length, items, ignored };
}
export function ignoreAlert(state, { key, print }, ctx) {
  const at = String(key).indexOf(':');
  if (at < 0 || !Object.hasOwn(STATE, key.slice(0, at)) || !print) fail('FIELD', 'التنبيه ده مالوش تجاهل');
  return [maker(ctx)('alert_ignore', { key, print })];
}
export function showAlert(state, { key }, ctx) {
  if (!state.idx.ignored.has(key)) fail('EMPTY', 'التنبيه ده ظاهر');
  return [maker(ctx)('alert_ignore', { key })];
}
