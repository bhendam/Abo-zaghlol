# Engine notes for connecting the screens (from the engine thread, PR 1 at e92a061, 2026-12-24)
- Several operations at once: st.run([{op,input,opts},...],{formId}); an error carries `step`.
- Undo: st.lastOp, then st.run('undo',{opId}).
- Expense needs `category`; `note` optional. Setting lists: boxCounts, iceCounts, farmItems, companyItems, discountReasons, plus. General commission: num, den.
- «مافيش تلج النهارده»: `noIce` {farmId,date}.
- settleSuggestion returns before, paid, left; before + net - paid = left; negative left = «باقي عليه».
- Date after today raises FUTURE; ask, then acceptFuture:true. A settled sale's date stays inside its cycle.
- preview().similar warns about a repeated collection or payment.
- inspectImport(file): merge | nothing | replace. Replace: replaceBook(file,{accept:leaving}).
- Damaged ledger: alert kind 'damaged', first in know list. inspectRecover(file), then recover(file,{accept:lost.length+missing}).
- Show st.closed (open the app again) and error SPACE (storage full).
Not drawn in the prototype yet: future-date question, restore choices, damaged ledger, closed, storage full.
- «استبدال تالف»: st.run('swapBoxes',{date,damaged,intact,cost}), one record; edit/cancel by id act on all of it. If the two sides fall on different days: one `box` record per side with '#REPLACE' as the other party.
- «دفعت له قبل كده» counts from the first sale in the prototype and from the opening of the cycle in the engine; the balance left is the same, the engine's split wins.

## بعد تهدئة العمليات (24/12)
- التدوير: `swapBoxes` محتاج `damaged` بس؛ `intact` أي عدد أو فاضي أو صفر، ويتكمل بعدين بالتعديل. خروج نهائي: `box({from:'WH',to:'#RECYCLE',damaged})`. رجوع متأخر: `box({from:'#REPLACE',to:'WH',intact,date})`.
- وارد من كذا مبيع في حفظة واحدة = كذا سجل `box` بنفس رقم العملية، وكل واحد يتعدل ويتلغي لوحده.
- العمولة تتحسب مرة واحدة في التصفية. قبلها الشاشة تعرض «قبل العمولة» من غير تقدير. التأكيد مرتين أو تعديل فاتورة متصفّية مايعملش عمولة تانية (اختبار e19).
- «+ بند» في المصاريف بيضيف البند لقائمة البنود في الإعدادات.
