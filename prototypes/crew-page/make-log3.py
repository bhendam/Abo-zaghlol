"""trader-day-3/log.json -> day-log3.json, the database doc day/log3. Screenshots: shots3.json = {"<path as in the log>": "<asset id>"}. Run again whenever records are added."""
import json, pathlib
here = pathlib.Path(__file__).parent
d = json.loads((here.parent / 'trader-day-3' / 'log.json').read_text()); ops = d if isinstance(d, list) else d.get('ops') or d.get('records')
f = here / 'shots3.json'; shots = json.loads(f.read_text()) if f.exists() else {}
plan = {p['n']: p for p in json.loads((here / 'plan3.json').read_text())['ops']}
for o in ops:
    for k in ('day', 'place', 'farm', 'via'): o.setdefault(k, plan.get(o.get('n'), {}).get(k))
    o['snag'] = bool(o.get('snag'))
    if o.get('screenshot') in shots: o['image'] = shots[o['screenshot']]
(here / 'day-log3.json').write_text(json.dumps({'name': 'سيناريو صاحب الشغل: مزرعتين في ٤ أيام', 'ops': ops}, ensure_ascii=False).replace('بكسات', 'بكش').replace('بكسة', 'بكشة'))
bad = [o['n'] for o in ops if o.get('match') is False or any(b.get('after') is not None and b.get('after') != b.get('expected') for b in o.get('balances', []))]
print(len(ops), 'records, last', ops[-1]['n'] if ops else None, 'day', ops[-1].get('day') if ops else None, '| not matching:', bad, '| snag:', [o['n'] for o in ops if o['snag']], '| missing picture:', sorted({o['screenshot'].split('/')[-1] for o in ops if o.get('screenshot') and not o.get('image')}))
