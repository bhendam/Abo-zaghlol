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
| `feedSale` | `clientId` `source` `kg` `price؟` من المصدر · `driverId؟` `routeId؟` `freight؟` من المشوار، أو لكذا سواق `trips؟: [{ driverId, routeId؟, freight؟, kg؟ }]` من غير الخانات دي. في `edit` ابعت القايمة كاملة، و`null` أو `[]` بيشيلهم |
| `feedReturn` | `saleId` `kg` `price؟`. من غيره، أو لو هو سعر التوزيعة، بيفضل ماشي معاها |
| `feedClear` | `source` `kg؟` كل الفاضل |
| `feedOrder` | `clientId` `feedTypeId` `kg` (الكمية كلها، مش الباقي) |
| `feedCollect` | `clientId` `amount`، دفع علف مباشرة |
| `feedTrip` | `driverId` `routeId؟` `fare؟`، رحلة مكونات |
| `closeFeedCycle` | `clientId` `amount` لازم يساوي الباقي |
| `feedDeduct` | `settlementId` `amount`. أو `settle({ …, feedDeduct })` مع التصفية |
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
- `orders` المفتوح بس `{ id, recId, date, clientId, feedTypeId, kg, delivered, left }`

**رحلات التوزيعة:** `tripsOf(rec)` و`freightOf(rec)` من `feed-rules.js` بيقروا القديم بسواق واحد والجديد بنفس الشكل. ماتقراش `rec.freight` ولا `rec.driverId` على طول. سطور `feedClient` فيها `trips` و`freight` المجموع. وفي `weekStatement` و`partiesReport` سطر التوزيعة فيه `trips` بتاعة السواق ده بس، و`count` بيعدّ الرحلات، و`kg` بيبقى `undefined` لو وزنه مااتكتبش ومعاه غيره.

`feed.js`:
- `feedNet(state, { from, to })` ← `{ sales, returns, distribution, supply, office, net, freight, stock: { feed, materials, making, incomplete } }`. **`stock` يتعرض جنب الصافي في نفس المكان**: من غيره شهر الشراء بيبان خسارة
- `feedBatchWeight(state, parts, { batchId؟ })` ← `{ kg, missing }` الوزن المقترح للتشغيلة، و`missing` بنود بالوحدة من غير وزن تقريبي. `batchId` لو بتتعدّل
- `feedOrderTotals(state)` المطلوب لكل نوع
- `feedSupplies(state, { supplierId, billId, text, free, from, to })` سجل التوريد، و`free` اللي لسه ينفع يدخل تشغيلة
- `feedSupplier(state, id, { from, to })` كشف المورد أو `OFFICE`. رصيد البداية أول سطر في الكشف الكامل ومن غير تاريخ، ومع `from` بيبقى جوه `opening` من غير سطر. ماترتّبش السطور بالتاريخ من جديد
- `feedClient(state, clientId, { from, to })` ← `{ rows, totals, cycles, left }`. `taken` هو «أخد» بعد كل سطر. سطور الخصم والدفع والقفل مبلغها في `info` ومابيتجمعش
- `feedAtSettlement(state, { farmId, date } أو { settlementId })` ← `{ previous, fresh, total, deducted, left }`. نفسها في `settleSuggestion().feed`
- `feedAlerts(state)` ← `know` (`feed_over` `feed_line_over` `feed_trip_line`) و`confirm` (`feed_unpriced`)

المعاينة قبل الحفظ: `preview().feed` ← `{ clients, suppliers, sources }`. `npm run feed` بيطبع مثال المواصفة خطوة بخطوة.
