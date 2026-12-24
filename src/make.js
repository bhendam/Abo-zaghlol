// صنع الحركة: رقمها وعمليتها وتاريخها. الخانة الفاضية كأنها ماتبعتتش، فبيعة سعرها فاضي بتبقى مسودة
export const filled = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
export function maker(ctx) {
  const opId = ctx.newId();
  return (type, fields) => {
    const r = { id: ctx.newId(), opId, type, date: ctx.today, createdAt: ctx.now };
    return Object.assign(r, filled(fields));
  };
}
