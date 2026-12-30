# العلف: دليل الشاشات

القواعد في `SPEC.md` قسم «العلف». هنا أسامي الدوال بس. الشاشة مابتحسبش أي رقم.
الكمية **كيلو صحيح**، والفلوس **قروش صحيحة**، والسعر **للطن**. بند التوريد بس ممكن يبقى بوحدة تانية: `unit: 'kilo'` و`qty` بالجرام والسعر للكيلو، أو `unit: 'piece'` و`qty` بالعدد والسعر للواحدة. أرقام الربط (`billId` `line` `source` `saleId`) هي رقم أصل الحركة (`id` في القوايم تحت)، والتعديل والإلغاء بـ`recId` (آخر نسخة).

## القوايم (`setEntity` / `listOf`)
`feed_supplier` مورد (`maker: true` مصنّع كمان، `openingCash` رصيد بدايته) · `feed_type` نوع علف · `route` ومعاه `business: 'feed'` و`fare` (`isDefault` المقترحة) · `OFFICE` من `rules.js` هو «المكتب»: مورد ثابت مالوش سجل، واسمه تكتبه الشاشة.
الإعدادات: `feedOverPct` (٢) · `feedInSettle` يظهر خانة الخصم في التصفية (مقفول) · `feedItems` و`feedOfficeItems` اقتراحات أسامي البنود · `feedUnits` وحدات الأصناف `[{ name, unit: 'kilo'|'piece', grams؟ }]`، و`grams` الوزن التقريبي للواحدة، واللي مش في القايمة طن.

## العمليات (`ops.js`)
| العملية | الحقول (`؟` اختياري) |
|---|---|
| `feedBill` | `supplierId` `closed؟`. الرصيد بيتحسب من أول بند، والقفل علامة بس |
| `feedLine` | `supplierId` أو `billId` · `name` · `kg` مع `price` أو `amount`، أو `unit` و`qty` مع `price` أو `amount`، أو `amount` لوحده للخدمة · للعلف الجاهز `feedTypeId` و`salePrice؟` |
| `payFeedSupplier` · `openFeed` | `supplierId` `amount` |
| `feedBatch` | `feedTypeId` `makerId؟` `kg؟` اللي طلع `salePrice؟` `parts: [{ line, kg }]` أو `{ line, qty }` لبند ليه `unit`، أو `{ line, amount }` لخدمة، أو `{ line }` = الباقي كله · `extras؟: [{ name, amount }]` أو `{ name, kg, price }` بسعر الطن: تكلفة على التشغيلة بس |
| `feedSale` | `clientId` `farmId؟` (تحت: حساب كل مزرعة) `source` `kg` `price؟` من المصدر · `driverId؟` `routeId؟` `freight؟` من المشوار، أو لكذا سواق `trips؟: [{ driverId, routeId؟, freight؟, kg؟ }]` من غير الخانات دي. في `edit` ابعت القايمة كاملة، و`null` أو `[]` بيشيلهم |
| `feedSale` لخامة | `source` = `id` بند التوريد (بند بكمية من غير `feedTypeId`) · `kg`، أو `qty` لو البند ليه `unit` · `price` لازم، بوحدة البند. `unit` بتتكتب لوحدها، وفي `edit` ابعتها لو `source` اتغيّر. أكبر من الفاضل = `MATERIAL` و`max` |
| `feedReturn` | `saleId` `kg` `price؟`، و`qty` بدل `kg` لو التوزيعة بـ`qty`. من غيره، أو لو هو سعر التوزيعة، بيفضل ماشي معاها |
| `feedClear` | `source` `kg؟` كل الفاضل |
| `feedWaste` | `line` ومعاه `kg؟` أو `qty؟` بوحدة البند، ومن غيرهم كل الفاضل · `note؟` السبب. خامة مادخلتش تشغيلة: بتخرج من الفاضل بنصيبها من المبلغ، والتوريد والصافي وحساب المورد مابيتغيّروش. أكبر من الفاضل = `WASTE` و`max` |
| `feedOrder` | `clientId` `farmId؟` `feedTypeId` `kg` (الكمية كلها، مش الباقي) |
| `feedCollect` | `clientId` `farmId؟` `amount`، دفع علف مباشرة |
| `feedTrip` | `driverId` `routeId؟` `fare؟`، رحلة مكونات |
| `closeFeedCycle` | `clientId` `farmId؟` `amount` لازم يساوي الباقي |
| `feedDeduct` | `settlementId` `amount` `farmAccount؟` (من حساب علف المزرعة، ومن غيره من الشخصي). أو مع التصفية `settle({ …, feedDeduct, feedDeductFarm })` |
| `edit` · `cancel` · `undo` | نفس بتوع السمك. `null` بيمسح الخانة. إلغاء الفاتورة بيلغي بنودها، وإلغاء طلب وصل جزء منه بيشيل الباقي بس |

**توزيعة من كذا مصدر:** كذا `feedSale` في حفظة واحدة (`run([...])` أو `plan`)، والسواق والنقل على الأول بس.

**أكواد محتاجة رد:** `CONFIRM` ومعاها `amount` في قفل الدورة (اعرضه وابعته) · `CONFIRM` ومعاها `closedDelta` في تعديل جوه دورة مقفولة (ابعت `opts.acceptClosed` بنفس الرقم، ومعاه `note` السبب).
**أكواد رفض:** `USED` متاخد منه و`ids` مين · `PARTS` بند التشغيلة · `SOURCE` · `RETURN` · `DEDUCT` و`max` · `FEED_CLOSED` و`until` (ومعاه `closeId` لو لازم القفل يتلغي الأول، زي إلغاء تصفية سمك خصمها جوه المقفول) · `FEED_LATER` و`date` أقرب تاريخ يمشي مع خصم أو دفع بعده.

## القراءة
`state.feed` جاهز مع كل حفظة:
- `suppliers` الرصيد لكل مورد (موجب = ليه عندك) · `clients` `{ left }` الباقي من آخر قفل
- `lines` `{ id, recId, date, supplierId, billId, name, kg, qty, price, amount, feedTypeId, unit, left, leftAmount, batches, unpriced }`. `unit` و`left`: `kg` بند بالطن وفاضله كيلو · `kilo` جرام · `piece` عدد · `money` خدمة وفاضلها قروش
- `bills` `{ id, recId, date, supplierId, closed, lines, total, unpriced }`
- `sources` المخزن الافتراضي، الأقدم الأول `{ id, recId, kind: batch|ready, feedTypeId, makerId, supplierId, made, sold, returned, cleared, left, over, overPct, cost (بالبنود الحرة), extras: [{ …, total }], extraCost, perTon, leftCost, salePrice, incomplete, revenue, result, status: making|available|done }`
- في `lines` للخامة المباعة: `sold` و`returned` بوحدة `left`، و`revenue` تمن المبيع بعد المرتجع، و`soldCost` نصيبه من مبلغ البند. الخامة مابتدخلش `sources`
- `wastes` هالك الخامات `{ id, recId, date, line, name, supplierId, unit, kg, qty, amount قيمته, note }`، وفي `lines` خانة `wasted`، و`feedNet().waste` قيمته في المدة (للعلم، جوه `supply` أصلاً)
- `orders` المفتوح بس `{ id, recId, date, clientId, farmId؟, feedTypeId, kg, delivered, left }`

**رحلات التوزيعة** (الأجرة بتستنى التأكيد، والعميل بيتحسب عليه النقل على طول):
- `tripsOf(rec)` و`freightOf(rec)` من `feed-rules.js`: نفس الشكل للقديم والجديد. الجديد دايماً `trips`، حتى لو سواق واحد، فماتقراش `rec.freight` ولا `rec.driverId`. سطور `feedClient` فيها `trips` و`freight` المجموع.
- `feedTrips(state, { driverId, clientId, saleId, status, from, to })` ← `[{ status, id, saleId, date, clientId, driverId, routeId, freight, kg, was؟ }]`. `status`: `pending` مستنية · `confirmed` · `dismissed` مافيش رحلة · `changed` اتأكدت والتوزيعة أجرتها أو يومها اتغيّر، و`was: { freight, date }` اللي اتأكد عليه · `removed` اتأكدت ومابقتش في التوزيعة أو التوزيعة اتلغت · `counted` توزيعة قديمة محسوبة من غير تأكيد. `id` حركة التأكيد أو «مافيش رحلة»، و`cancel` عليها بيرجّعها مستنية.
- `confirmFeedTrip({ saleId, driverId, freight؟ })` · `dismissFeedTrip` بنفس المدخل. `freight` بيختار أنهي نقلة لو السواق ليه اتنين، ومابيغيّرش الأجرة. مش مستنية = `NO_SUGGESTION`.
- `fixFeedTrip({ id })` لـ`changed` و`removed`: الرحلة تبقى زي التوزيعة، أو تتلغي.
- `feedAlerts().confirm`: `feed_trip` المستنية، و`feed_trip_changed` ومعاها `removed` و`was`.
- في كشف السواق نوع السطر `feed_sale_trip`، و`weekStatement` بيرجّع معاه `clientId` و`kg`. القديم لسه `feed_sale`.

`feed.js`:
- `feedNet(state, { from, to })` ← `{ sales, returns, distribution, supply, office, net, freight, stock: { feed, materials, making, incomplete } }`. **`stock` يتعرض جنب الصافي في نفس المكان**: من غيره شهر الشراء بيبان خسارة
- `feedNet().materials` الخامات المباعة بعد المرتجع، للعلم: جوه `distribution` أصلاً. وفي `feedClient().totals` و`cycles`: `kg` علف بس، و`materials` و`materialGrams` للخامات (جوه `amount`)، وفي السطر `material` اسمها و`unit` و`qty`
- `feedBatchWeight(state, parts, { batchId؟ })` ← `{ kg, missing }` الوزن المقترح للتشغيلة، و`missing` بنود بالوحدة من غير وزن تقريبي. `batchId` لو بتتعدّل
- `feedOrderTotals(state)` المطلوب لكل نوع
- `feedSupplies(state, { supplierId, billId, text, free, from, to })` سجل التوريد، و`free` اللي لسه ينفع يدخل تشغيلة
- `feedSupplier(state, id, { from, to })` كشف المورد أو `OFFICE`. رصيد البداية أول سطر في الكشف الكامل ومن غير تاريخ، ومع `from` بيبقى جوه `opening` من غير سطر. ماترتّبش السطور بالتاريخ من جديد
- `feedAccounts(state, clientId)` ← حسابات العميل `[{ id, farmId, left, used }]`: الشخصي الأول (`farmId: null`) وبعده مزارعه. و`state.feed.accounts` بنفس الـid، و`state.feed.clients` مجموعهم
- `feedClient(state, id, { from, to })` ← `{ rows, totals, cycles, left }`. `taken` هو «أخد» بعد كل سطر. سطور الخصم والدفع والقفل مبلغها في `info` ومابيتجمعش
- `feedAtSettlement(state, { farmId, date } أو { settlementId })` ← `{ previous, fresh, total, deducted, left, accounts }`. `accounts` اتنين دايماً: المزرعة اللي بتتصفّى، وبعدها الشخصي، كل واحد بنفس الأرقام، واللي بره مجموعهم. نفسها في `settleSuggestion().feed`
- `feedAlerts(state)` ← `know` (`feed_over` `feed_line_over`) و`confirm` (`feed_trip` `feed_trip_changed` `feed_unpriced`). **التجاهل**، هنا وفي `alerts()`: كل تنبيه ليه تجاهل معاه `key` و`print`، ابعتهم زي ما هم لـ`ignoreAlert({ key, print })`. المتجاهَل بيتنقل من `items` و`count` لـ`know.ignored`، و`showAlert({ key })` بيرجّعه

المعاينة قبل الحفظ: `preview().feed` ← `{ clients, suppliers, sources, materials }`. `npm run feed` بيطبع مثال المواصفة خطوة بخطوة.
