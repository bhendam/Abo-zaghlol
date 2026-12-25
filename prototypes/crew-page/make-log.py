"""Turns a day folder's log.json into day-log.json, the object for the database doc day/log (second day: day-log2.json, doc day/log2).
Usage: python3 make-log.py [shots.json] [trader-day-2]   shots.json = {"<screenshot path as in log.json>": "<asset id>"}"""
import json, sys, pathlib
here = pathlib.Path(__file__).parent
ops = json.loads((here.parent / (sys.argv[2] if len(sys.argv) > 2 else 'trader-day') / 'log.json').read_text())
shots = json.loads(pathlib.Path(sys.argv[1]).read_text()) if len(sys.argv) > 1 else {}
SNAGS = {1, 3, 7, 13, 14}  # day two: records behind the problems in trader-day-2/hesitations.md; the other notes there are remarks
for o in ops:
    if len(sys.argv) > 2: o['snag'] = o['n'] in SNAGS
    if o.get('screenshot') in shots: o['image'] = shots[o['screenshot']]
    elif o.get('screenshot'): print('no asset yet:', o['screenshot'])
(here / ('day-log2.json' if len(sys.argv) > 2 else 'day-log.json')).write_text(json.dumps({'ops': ops}, ensure_ascii=False).replace('بكسات', 'بكش').replace('بكسة', 'بكشة'))
print(len(ops), 'operations')
