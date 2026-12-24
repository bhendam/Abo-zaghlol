# دفتر السماكة ٢

برنامج تجارة أسماك بالعمولة: مزارع، مبايع، سواقين، تلج، وبكش. أوفلاين على الموبايل.

المواصفة والمراحل في `SPEC.md`، وقواعد الشغل في `CLAUDE.md`، والبرنامج القديم للرجوع إليه في `reference/`.

## المرحلة 1: المحرك (من غير شاشات)
- `src/ops.js` العمليات · `src/rules.js` قواعد القبول · `src/derive.js` كل الأرصدة · `src/trips.js` اقتراح الرحلات · `src/settle.js` اقتراح التصفية · `src/cycles.js` الدورات · `src/alerts.js` التنبيهات · `src/buyers.js` تقسيم رصيد المبيع · `src/report.js` ملخص الشهر وتقارير المدة · `src/papers.js` تسليم اليوم و«اتفقنا» من السجل · `src/feed.js` أرصدة العلف وصافيه، و`src/feed-ops.js` عملياته، و`src/feed-rules.js` قواعده (الدليل في `FEED.md`) · `src/run.js` حفظة فيها كذا عملية · `src/preview.js` المعاينة قبل الحفظ · `src/store.js` الحفظ · `src/chain.js` السلسلة · `src/backup.js` النسخة والاستيراد · `src/recover.js` رجوع السجل التالف.
- `npm test` اختبارات الحساب، و`npm run test:browser` الحفظ في متصفح (محتاج playwright)، و`npm run farm` مزرعة متخيّلة بالأرقام، و`npm run feed` مثال العلف.
