"""Turns trader-day-3/plan.json (records with day, farm, via and the balances expected after each) into plan3.json for the database doc day/plan3."""
import json, pathlib
here = pathlib.Path(__file__).parent
KEEP = {}
def split(k):
    if k.startswith('المخزن'): return 'المخزن: ' + k[len('المخزن '):], 'بكش'
    party, unit = k.rsplit(' ', 1)
    return party, 'جنيه' if unit == 'ليه' else unit
def place(op):
    if 'صادر' in op or 'وارد' in op: return 'store'
    if op.startswith(('تحميل', 'مصاريف')): return 'farm'
    if op.startswith('تحصيل'): return 'buyer'
    return 'office'
ops = []
for r in json.loads((here.parent / 'trader-day-3' / 'plan.json').read_text())['records']:
    b = []
    for k, v in r['after'].items():
        party, unit = split(k)
        b.append({'party': party, 'unit': unit, 'before': KEEP.get(k, 0), 'expected': v}); KEEP[k] = v
    ops.append({'n': r['n'], 'day': r['day'], 'date': r['date'], 'place': place(r['operation']), 'farm': r['farm'], 'via': r['via'], 'operation': r['operation'], 'entered': r['entered'], 'balances': b})
(here / 'plan3.json').write_text(json.dumps({'name': 'سيناريو صاحب الشغل: مزرعتين في ٤ أيام', 'ops': ops}, ensure_ascii=False).replace('بكسات', 'بكش').replace('بكسة', 'بكشة'))
print(len(ops), sorted({(b['party'], b['unit']) for o in ops for b in o['balances']}))
