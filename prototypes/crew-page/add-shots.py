"""Adds uploaded screenshots to shots.json, then builds day-log2.json. Usage: python3 add-shots.py <file name in trader-day-2/shots> <asset id> ..."""
import json, sys, pathlib, subprocess
here = pathlib.Path(__file__).parent
f = here / 'shots.json'
s = json.loads(f.read_text())
a = sys.argv[1:]
for name, id in zip(a[::2], a[1::2]): s[f'/mnt/project-files/trader-day-2/shots/{name}'] = id
f.write_text(json.dumps(s, ensure_ascii=False))
subprocess.run([sys.executable, str(here / 'make-log.py'), str(f), 'trader-day-2'], check=True)
