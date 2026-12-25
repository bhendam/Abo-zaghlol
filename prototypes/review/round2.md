# Round 2 (last)
Confirmed: search box fixed in place, ط and * ignored, near names, nothing lit in costs, untouched save records only the sale, sticky strip, labels, recent rows, one-line warning, tab row fits. No blocker.

Taps re-counted here: loading 3 buyers unpriced 10, two drafts 2 plus the pad, collection 4, ice 4, trip 4, settlement 4, bakash out without driver 4, in without driver 6.

Left, by weight:
1. «+» still covers a balance at 360 after scrolling back up (ice factories' figure, round2-plus-covers.png). The owner asked for this not to happen. Show it only while the page is at the top; «العمليات» is always in the bar.
2. Search looks only in the chosen kind. In «وارد» (buyers selected) «الدهشان», a farm client, finds nothing and offers «مبيع جديد»: a duplicate in the wrong list. Search both kinds, show the kind on each result.
3. A half-typed form survives reload only once something has been saved (start() needs a stored db). Store the db on first run.
4. Day total reads «-0» when nothing is confirmed.
