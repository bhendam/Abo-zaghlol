#!/usr/bin/env bash
# التشغيل: ./test.sh ، أو أسماء اختبارات بس: ./test.sh t8.js test-ops.js
# يشغّل اختبارات النموذج والتقارير في متصفح. محتاج Node وPlaywright بالكروم بتاعه.
# مسارات الاختبارات مكتوبة على جهاز اللي كتبها، فبتتنقل لفولدر مؤقت وتتعدّل هناك بس.
set -uo pipefail
cd "$(dirname "$0")"; export LC_ALL=C.UTF-8; REPO=$(cd .. && pwd); W=$(mktemp -d)
./build.sh >/dev/null || exit 1
mkdir -p "$W/dash" "$W/pt" "$W/w"; cp dashboard/* "$W/dash/"; cp dashboard/*.js "$W/pt/"; cp -r reports/src "$W/w/rep"; cp reports/tests/*.*js "$W/w/"; rm "$W/w/t1.js" # t1 صور بس، مش اختبار
mkdir -p "$W/f/out" "$W/f/pdf"; cp -r feed "$W/f/"
# t8 وt11 وt12 وt14 والعلف بيقارنوا بالمحرك الحقيقي: من src/ لو اتدمج، وإلا من فرع PR 1
mkdir -p "$W/w/eng"; if [ -f "$REPO/src/derive.js" ]; then cp -r "$REPO/src" "$REPO/package.json" "$W/w/eng/"; else B=claude/project-thread-6oaotg; git -C "$REPO" fetch -q origin "$B" && git -C "$REPO" archive FETCH_HEAD src package.json | tar xf - -C "$W/w/eng" || { echo "مافيش محرك أقارن بيه."; exit 1; }; fi
cp -r "$W/w/eng/src" "$W/w/rep/engine"; echo '{"type":"module"}' >"$W/w/rep/engine/package.json"
sed -i "s#/tmp/ptest/#$W/pt/#g;s#/tmp/dash/#$W/dash/#g;s#/home/user/Abo-zaghlol/#$REPO/#g" "$W"/pt/*.js
sed -i "s#/tmp/w/#$W/w/#g;s#/mnt/project-files/merge-review/#$PWD/merge-review/#g" "$W"/w/*.*js
# t2 مكتوب فيه اسم امبارح بتاع يوم كتابته، فبيتبدّل بامبارح الحقيقي
Y=$(node -p "new Date(Date.now()-864e5).toLocaleDateString('ar-EG',{weekday:'long'})"); sed -i "s/includes('الأربعاء'),'yesterday'/includes('$Y'),'yesterday'/" "$W/w/t2.js"
sed -i "s#/tmp/f/#$W/f/#g" "$W"/f/feed/tests/*.*js
# العلف على النموذج، وعلى المحرك الحقيقي (engine.html محتاجة سيرفر صغير)
OUT="$W/f/out" PF="$PWD" ENG="$W/w/eng/src" python3 feed/src/build.py >/dev/null || exit 1
( cd "$W/f/out" && exec python3 -u -c 'import http.server as h; s=h.ThreadingHTTPServer(("127.0.0.1",0),h.SimpleHTTPRequestHandler); print(s.server_port,flush=True); s.serve_forever()' ) >"$W/port" 2>/dev/null & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT; for _ in $(seq 50); do [ -s "$W/port" ] && break; sleep .1; done; PORT=$(cat "$W/port")
ONLY=" $* "
run(){ # الاختبارات بتطبع أخطاءها ومابترجّعش كود فشل كل مرة، فبنقرا الكلام كمان
  local o c; o=$(cd "$1" && timeout 900 node "$2" 2>&1); c=$?
  if [ $c != 0 ] || grep -qE '^(BAD|FAIL)|bad [1-9]|✗|Error:' <<<"$o" || ! grep -qE "$3" <<<"$o"; then echo "فشل   $2${4:-}"; tail -c 2500 <<<"$o"; echo "$2" >>"$W/failed"; else echo "ناجح  $2${4:-}"; fi; }
par(){ [ "$ONLY" = "  " ] || [[ "$ONLY" == *" $2 "* ]] || return 0; while [ "$(jobs -rp | grep -vcx "$SRV")" -ge "${JOBS:-4}" ]; do wait -n; done; run "$@" & } # أربعة مع بعض عشان الوقت
par "$W/pt" test-taps.js '^.+ [0-9]+ [0-9]+ نزول' # أطول واحد
for f in "$W"/pt/test-*.js; do f=$(basename "$f"); [ "$f" = test-taps.js ] || par "$W/pt" "$f" '^(E[0-9A-Z]+|OV|AL) \[\]$'; done
for f in "$W"/w/t[0-9]*.*js; do par "$W/w" "$(basename "$f")" 'bad 0$'; done
F="$W/f/feed/tests"; export ENG="$W/w/eng/src/"
par "$F" book.test.mjs 'ناجحة$'; par "$F" engine.test.mjs 'ناجحة$'; par "$F" scale.js '^ok$'; par "$F" flow.js '✓'
PAGE="http://localhost:$PORT/engine.html" par "$F" flow.js '✓' ' على المحرك'
while [ "$(jobs -rp | grep -vcx "$SRV")" -gt 0 ]; do wait -n; done
[ ! -e "$W/failed" ] && { rm -rf "$W"; echo 'كله ناجح'; } || { echo "$(wc -l <"$W/failed") فشلوا. الصور في $W"; exit 1; }
