"""python3 add3.py <shot file name> <asset id> ...  adds pictures to shots3.json, then rebuilds day-log3.json"""
import json, sys, subprocess
s = json.load(open('shots3.json'))
for n, i in zip(sys.argv[1::2], sys.argv[2::2]): s['/mnt/project-files/trader-day-3/shots/' + n] = i
json.dump(s, open('shots3.json', 'w')); subprocess.run([sys.executable, 'make-log3.py'], check=True)
