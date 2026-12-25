# Round 1 (360x640 and 390x844, light and dark, 115 clients)
Ranked by risk and time lost. Loading 3 buyers unpriced re-counted: 10 taps, matches.

## Fix before the owner sees it
1. **Search box runs away while typing.** Bakash «صادر», #pq sits BELOW its results. At 360x640 its top goes 437 -> 687 (off screen) on the first letter -> 545 -> 478 -> 272 with no match; a phone keyboard makes it worse. Fix: box above its results, as in «دورة جديدة»; same in buyers and every picker.
2. **Costs are confirmed without anyone confirming.** `autoC` sets ice and every car to 'y' on opening. Loading البحرية with رجب, open «مصاريف اليوم», touch nothing, save: the ledger got ice 85 plus trips for BOTH رجب and فتحي (فتحي is from an earlier loading), 6,275 on the farm. In «مصاريف», the text says «مابيتحسبش لحد ما تأكد» while «أكّد» is already lit and the total says 800. Fix: nothing pre-lit; keep «أكّد المقترح كله» as the one tap (10 becomes 11, old was 14). If you keep pre-lighting, limit it to this loading's driver and make the button say «احفظ وأكّد 6,275».
3. **The farm disappears while entering counts.** At 360 the farm header is at -164 after the first buyer and -332 after the fourth; driver and «بكش / الإجمالي» headings go too. Two unlabelled boxes, no farm in sight. Fix: while the pad is open, a one-line sticky strip «البحرية · رجب · 280 بكش», and a label inside each box.
4. **Search fails without ط.** «عية» or «ع*ية» finds nothing for عطية, then offers «عميل جديد», which invites a duplicate client. Fix: in `nrm`, drop ط and * from both sides. Show near names above «عميل جديد».

## Next
5. **Dashboard recent rows are broken.** The unit is beside the icon, the number floats elsewhere («85» / «بلاطة»), the name is pushed in and wraps. The same row in «العمليات» is right; reuse it.
6. **A half-typed form dies on reload.** Leaving and returning in the app keeps it; reload loses it. Phones kill background apps during a call. Fix: store S.fm with the db.
7. **«0» in an empty price** looks like a price of zero. Use «السعر» as the placeholder.
8. **«الإجمالي» means two things** on the loading: the price column and the sum row. Column: «المبلغ».
9. **Loading saved with no driver says nothing**, so no trip is ever suggested. Add «من غير سواق» to the saved message. No block.
10. **Duplicate warning is two lines and fires on ordinary 70s**, pushing the list up. One line: «فيه 70 للنورس النهارده. نفس الفاتورة؟»

## Small
11. «+» at 360 touches the farms' money figure at rest. Give the cards room or lift the button.
12. Last bakash tab is cut («تدو»). Shorten «فارغ لمبيع» to «فارغ» or tighten the gap.
13. «تعديل يتأكد» is unclear: «مصاريف اتعدّلت».
14. Remove-line × is 36 wide next to the amount. Make it 44.

No text under 4.5:1 on home, loading or bakash in either mode. Real phone not tested.
