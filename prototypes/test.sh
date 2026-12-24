#!/usr/bin/env bash
# التشغيل: ./test.sh ، أو أسماء اختبارات بس: ./test.sh t8.js test-ops.js
# يشغّل اختبارات النموذج والتقارير في متصفح. محتاج Node وPlaywright بالكروم بتاعه.
# مسارات الاختبارات مكتوبة على جهاز اللي كتبها، فبتتنقل لفولدر مؤقت وتتعدّل هناك بس.
set -uo pipefail
cd "$(dirname "$0")"; export LC_ALL=C.UTF-8; REPO=$(cd .. && pwd); W=$(mktemp -d)
./build.sh >/dev/null || exit 1
mkdir -p "$W/dash" "$W/pt" "$W/w"; cp dashboard/* "$W/dash/"; cp dashboard/*.js "$W/pt/"; cp -r reports/src "$W/w/rep"; cp reports/tests/*.js "$W/w/"
# t8 بيقارن التقارير بالمحرك الحقيقي: من src/ لو اتدمج، وإلا من فرع PR 1
mkdir -p "$W/w/eng"; if [ -f "$REPO/src/derive.js" ]; then cp -r "$REPO/src" "$REPO/package.json" "$W/w/eng/"; else B=claude/project-thread-6oaotg; git -C "$REPO" fetch -q origin "$B" && git -C "$REPO" archive FETCH_HEAD src package.json | tar xf - -C "$W/w/eng"; fi
sed -i "s#/tmp/ptest/#$W/pt/#g;s#/tmp/dash/#$W/dash/#g;s#/home/user/Abo-zaghlol/#$REPO/#g" "$W"/pt/*.js
sed -i "s#/tmp/w/#$W/w/#g" "$W"/w/*.js
ONLY=" $* "
run(){ # الاختبارات بتطبع أخطاءها ومابترجّعش كود فشل كل مرة، فبنقرا الكلام كمان
  local o c; o=$(cd "$1" && timeout 900 node "$2" 2>&1); c=$?
  if [ $c != 0 ] || grep -qE '^(BAD|FAIL)|bad [1-9]|Error:' <<<"$o" || ! grep -qE "$3" <<<"$o"; then echo "فشل   $2"; tail -c 2500 <<<"$o"; echo "$2" >>"$W/failed"; else echo "ناجح  $2"; fi; }
par(){ [ "$ONLY" = "  " ] || [[ "$ONLY" == *" $2 "* ]] || return 0; while [ "$(jobs -rp | wc -l)" -ge "${JOBS:-4}" ]; do wait -n; done; run "$@" & } # أربعة مع بعض عشان الوقت
par "$W/pt" test-taps.js '^.+ [0-9]+ [0-9]+ نزول' # أطول واحد
for f in "$W"/pt/test-*.js; do f=$(basename "$f"); [ "$f" = test-taps.js ] || par "$W/pt" "$f" '^E[0-9A-Z]+ \[\]$'; done
for f in "$W"/w/t[0-9]*.js; do par "$W/w" "$(basename "$f")" 'bad 0'; done
wait
[ ! -e "$W/failed" ] && { rm -rf "$W"; echo 'كله ناجح'; } || { echo "$(wc -l <"$W/failed") فشلوا. الصور في $W"; exit 1; }
