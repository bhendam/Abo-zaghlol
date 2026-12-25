// خطأ متوقع برسالة للمستخدم. أي خطأ تاني يبقى عطل في الكود.
export class BookError extends Error {
  constructor(code, message, extra = {}) { super(message); this.code = code; Object.assign(this, extra); }
}
export const fail = (code, message, extra) => { throw new BookError(code, message, extra); };
