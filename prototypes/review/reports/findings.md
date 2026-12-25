# Reports review, one round
Tested at 360x740 light and 390x844 dark, PDFs rendered. Added 75 days to m7 (long company name): 123 lines, 6 pages. All data invented.

## Must fix
1. **The buyer's statement does not add up when the opening balance is inside the period.** Every seeded opening is dated 10 or 11/12, so the default month hits it. m7, «الكل»: the PDF box shows 0 + 7,309,230 invoices − 6,220,000 paid, then «الباقي» 3,575,530. The missing 2,486,300 is the opening balance. The screen counts it as «فواتير» (9,795,530), and so does the table's total row, so screen and PDF disagree. Bakash is the same: «خدت» 5,986 includes the 412 opening. Fix: opening always goes in «رصيد قبل المدة» / «بايت» (SPEC: it counts before any movement of its day), or gets its own «رصيد بداية» line in the box, on screen and in the total row. Add a test: box lines sum to the balance for every party and period.
2. **An ordinary sale after «اتفقنا» on the same day is treated as tampering.** I recorded an agreement for yesterday, 245,400, then a 100,000 sale that evening. Today's statement opens at 345,400, hides the sale from its lines, and warns «حاجة قبل آخر مراجعة اتغيّرت». The next review starts from a figure nobody agreed. Fix: the checkpoint is a point in the ledger, not a date. Later-recorded sales go in the new statement's lines; the warning is only for edits, cancels, or entries dated before the agreement day.

## Slows the review with the buyer
3. **No movement is visible when a statement opens at 360x740.** Four action buttons, periods, search, chips, totals, then «راجع معاه» fill the screen. Fix: actions in one row; search and chips behind one filter icon; totals and bakash in one card.
4. **Statement is longer than it needs to be.** «فاتورة من شاكر البرلسي · القبلية» wraps on most lines while the money columns have empty space: 123 lines take 6 pages. Drop «فاتورة من» (the column already says invoice), widen «البيان», never start a line with «·».
5. **Small on a phone.** The buyer opens the PDF in WhatsApp: 10pt on A4 is about 6px at 360 wide. For the buyer's statement, try an A5-size page with the same type, and check it still prints on A4.
6. **«اتفقنا» accepts 0 of 123 ticked in one tap, right beside «واتساب».** Put the figure on it, «اتفقنا على 3,575,530», and when lines are unticked ask once. The undo is there but short.
7. **Minus signs in the buyer's running balance** (−240,000). The owner's rule is words: «ليك عندنا».

## Small
8. «المتأخرين» says «عند المبايع كله» 6,442,950, while «الأرصدة» and the delivery say 6,435,600. The gap is the 7,350 one buyer is owed. Label it «على اللي عليهم».
9. Delivery: a buyer with only a draft shows 0 under «المبلغ». Use «مسودة», as in the farm table.
10. «تم التسليم» touches the button edge at 360.

## Checked and right
Against my own sums from the ledger: m7 balance 3,575,530 and 2,196 bakash on screen and PDF; filter «البرلسي» 25 lines, 1,789 bakash, 2,376,360 on both; month commission 10,600; buyers' net 6,435,600. In the delivery PDF, sales, bakash, collections, buyers' bakash and store all add up. Page carry-over is right on the pages I looked at (1 and 2). Not tried: a real phone, sending through WhatsApp, or the drivers', ice and settlement sheets in detail.
Better than the old app: numbered lines, bakash beside money, carried balances between pages, drafts marked.
