// بيانات العملاء زي ما هي متسجّلة، لملف Excel. المزرعة الرئيسية هي الافتراضية، والعميل اللي ليه مزرعة واحدة بتبقى باسمه
export function clientsTable(state) {
  const E = [...state.idx.entities.values()].filter(e => !e.deleted), off = e => e.archived ? ' (موقوفة)' : '';
  const L = E.filter(e => e.kind === 'client').sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(c => {
    const F = E.filter(e => e.kind === 'farm' && e.clientId === c.entityId), main = F.find(f => f.isDefault) || F[0];
    return [c.name, c.phone || '', main?.name || '', F.filter(f => f !== main).map(f => f.name + off(f)).join('، '), c.archived ? 'موقوف' : ''];
  });
  // «مزارع أخرى» و«الحالة» بيظهروا لو فيهم حاجة بس
  const n = L.some(r => r[4]) ? 5 : L.some(r => r[3]) ? 4 : 3;
  return { head: ['اسم العميل', 'رقم الهاتف', 'المزرعة الرئيسية', 'مزارع أخرى', 'الحالة'].slice(0, n), rows: L.map(r => r.slice(0, n)) };
}
