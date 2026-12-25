#!/usr/bin/env bash
# ياخد آخر حالة من فولدر المشروع المشترك، يفتّش، يبني، ويختبر. مابيرفعش حاجة.
# التشغيل: ./save.sh [فولدر المشروع، والافتراضي /mnt/project-files]
set -euo pipefail
export LC_ALL=C.UTF-8 # من غيرها الأرقام العربي بتتقري غلط في التفتيش
cd "$(dirname "$0")"; SRC="${1:-/mnt/project-files}"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
pull(){ # من ملفات شخص تاني ممكن يكون بيعدّل دلوقتي: ننقل مرتين ونقارن
  for n in 1 2; do rm -rf "$T/$n"; mkdir -p "$T/$n"
    ( cd "$SRC/"; tar cf - --exclude='index.html' --exclude='engine-src' --exclude='*.pdf' --exclude='before-after' dashboard reports/README.md reports/src/*.py reports/src/*.js reports/src/*.css reports/src/base/*.js reports/src/base/*.css reports/tests \
      crew-page/*.js crew-page/plan*.json crew-page/*.py \
      $(find review -name '*.md') feed/src feed/tests brand \
      backend-review merge-review $(ls -d {trader-day*,feed-trial}/{*.md,log.json,plan.json} 2>/dev/null) ) | tar xf - -C "$T/$n"
    cp "$SRC/crew-page/index.html" "$T/$n/crew-page/"; [ $n = 1 ] && sleep 12; done; diff -r "$T/1" "$T/2" >/dev/null; }
pull || { echo 'الملفات بتتغيّر دلوقتي. استنى صاحبها يخلّص وشغّل تاني.'; exit 1; }
rm -f "$T"/1/reports/src/base/{test-*,lib2,oldshots}.js
# الصفحة المنشورة لازم تطلع من نفس المصدر اللي هنحفظه
bash "$T/1/dashboard/build.sh"; python3 "$T/1/reports/src/build.py"
mkdir "$T/feed"; OUT="$T/feed" PF="$T/1" python3 "$T/1/feed/src/build.py"
cmp "$T/1/dashboard/index.html" "$SRC/dashboard/index.html" || { echo 'صفحة البرنامج مش مبنية من آخر مصدر.'; exit 1; }
cmp "$T/1/reports/src/index.html" "$SRC/reports/src/index.html" || { echo 'صفحة التقارير مش مبنية من آخر مصدر.'; exit 1; }
for f in feed.js paper.js index.html; do cmp "$T/feed/$f" "$SRC/feed/built/$f" || { echo 'صفحة العلف مش مبنية من آخر مصدر.'; exit 1; }; done
# الريبو عام: أي إيميل أو تليفون أو مفتاح أو رقم حساب يوقف الحفظ. الأسامي لازم حد يقراها بنفسه.
python3 scan.py "$T/1" || { echo 'فيه حاجة شكلها حقيقي. الحفظ وقف.'; exit 1; }
for d in dashboard reports feed feed-trial brand crew-page backend-review merge-review $(cd "$T/1"; ls -d trader-day*); do rm -rf "./$d"; cp -r "$T/1/$d" "./$d"; done
mkdir -p review; ( cd "$T/1/review"; find . -name '*.md' ) | while read -r f; do mkdir -p "review/$(dirname "$f")"; cp "$T/1/review/$f" "review/$f"; done
sed -i "s/, the owner's broken key\*\*/ (a missing letter)**/;s/, the owner's broken key\././" review/round1/findings.md
sed -i -E 's#/mnt/project-files/(trader-day[-0-9]*)/#../\1/#g' trader-day*/*.json
./build.sh && ./test.sh
echo; echo 'اتنقل واتبنى واتختبر. راجع اللي اتغيّر قبل الرفع، وخصوصاً أي اسم أو رقم جديد:'; git status --short . | head -40
