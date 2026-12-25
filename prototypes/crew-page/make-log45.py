"""trader-day-4/log.json -> day-log4.json (doc day/log4), feed-trial/log.json -> day-log5.json (doc day/log5). Pictures: shots45.json = {"<file name in the list>": "<asset id>"}."""
import json, pathlib
here = pathlib.Path(__file__).parent; shots = json.loads((here / 'shots45.json').read_text()); plan = {p['n']: p for p in json.loads((here / 'plan3.json').read_text())['ops']}
d = json.loads((here.parent / 'trader-day-4' / 'log.json').read_text())
for o in d:
    for k in ('day', 'place', 'farm', 'via'): o.setdefault(k, plan.get(o['n'], {}).get(k))
    o['snag'] = bool(o.get('snag')); p = shots.get((o.pop('screenshot', '') or '').split('/')[-1])
    if p: o['image'] = p
NOTE4 = 'دي نفس عملياتك الـ86 على البرنامج المركّب، نسخة 0.1.0. التمن ملاحظات اللي طلعت منها اتصلّحت في 0.1.2 واتراجعت.'
json.dump({'name': 'سيناريو صاحب الشغل على البرنامج نفسه', 'note': NOTE4, 'ops': d}, open(here / 'day-log4.json', 'w'), ensure_ascii=False)

G, T = 'جنيه', 'طن'
B = { # figures that can be compared, taken from the record's own text: party, unit, before, after, expected
 2: [('مخازن النخيل', G, 15000, 171000, 171000)], 4: [('توريدات الواحة', G, 8000, 132800, 132800)], 5: [('أعلاف السنبلة', G, 0, 57000, 57000)],
 7: [('مخازن النخيل', G, 171000, 121000, 121000), ('توريدات الواحة', G, 132800, 32800, 32800), ('أعلاف السنبلة', G, 57000, 37000, 37000)],
 9: [('تكلفة التشغيلة', G, None, 168400, 168400), ('تكلفة الطن', G, None, 16038, 16038)], 11: [('الحاج منصور', G, 0, 49350, 49350)],
 12: [('الحاج عبد الحميد', G, 0, 64125, 64125), ('الحاج فوزي', G, 0, 36275, 36275), ('الحاج شعبان', G, 0, 67100, 67100), ('الحاج جابر', G, 0, 31700, 31700)],
 13: [('التوزيع', G, None, 245500, 245500), ('التوريد', G, None, 344000, 344000), ('الصافي', G, None, -98500, -98500), ('الموردين', G, None, 194800, 194800)],
 15: [('الباقي من طلب منصور', T, 2, .8, .8), ('علف البط في المخزن', T, 1.25, .05, .05)], 16: [('يتخصم من عبد الحميد', G, None, 9750, 9750)],
 17: [('فاتورة النخيل', G, 156000, 161000, 161000), ('تكلفة التشغيلة', G, 168400, 171400, 171400), ('تكلفة الطن', G, 16038, 16324, 16324)],
 18: [('التوزيع', G, 260350, 258400, 258400)], 19: [('التوزيع', G, 258400, 258400, 258400)], 21: [('الحاج منصور، دورة جديدة', G, 0, 19750, 19750)],
 23: [('الحاج عبد الحميد', G, 54375, 54375, 34375)], 24: [('دورة منصور المقفولة', G, None, 74250, 74250)], 25: [('عم رزق', G, None, 3600, 3600)],
 26: [('التوزيع', G, None, 277900, 277900), ('التوريد', G, None, 349000, 349000), ('الصافي', G, None, -71100, -71100)],
 27: [('المتبقي من علف السمك', T, None, 0, -.65)], 29: [('الباقي على عبد الحميد في الكشف', G, None, 54375, 34375)] }
STORE, BUYER = {9, 8, 27}, {11, 12, 14, 15, 16, 19, 20, 21, 23}; SNAG = {4, 6, 8, 10, 23, 27, 28, 29, 30}; WRONG = {23, 27, 28, 29}; out = []
for r in json.loads((here.parent / 'feed-trial' / 'log.json').read_text()):
    n = r['n']; rows = [dict(zip(('party', 'unit', 'before', 'after', 'expected'), b)) for b in B.get(n, [])]
    o = {'n': n, 'operation': r['op'], 'entered': r['entered'], 'balances': rows, 'match': False if n in WRONG else None, 'hesitation': '' if r['hesitation'] == '-' else r['hesitation'], 'snag': n in SNAG, 'place': 'store' if n in STORE else 'buyer' if n in BUYER else 'office', 'image': shots['f-' + r['shot']]}
    if not rows: o['entered'] = [r['entered'], 'ظهر قدامه: ' + r['after'], 'كان مستني: ' + r['expected']] # no figures to compare
    out.append(o)
NOTE5 = 'التجربة دي على نسخة 0.1.0 بأسامي متخيّلة. ملاحظاتها راحت لمصمّم العلف ودخلت تصليحاتها في 0.1.2، بس التجربة نفسها ماتعادتش بعدها. ولسه ناقص: العملية الملغية في العلف مش بتظهر في السجل.'
json.dump({'name': 'تجربة العلف', 'note': NOTE5, 'ops': out}, open(here / 'day-log5.json', 'w'), ensure_ascii=False)
print(len(d), len(out), 'without picture', [o['n'] for o in out if not o['image']])
