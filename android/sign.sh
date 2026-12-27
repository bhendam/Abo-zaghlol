#!/bin/bash
# توقيع التطبيق: sign.sh <ملف release غير موقّع> <مجلد المفتاح> <الناتج.apk>
# مجلد المفتاح فيه shader-key.p12 و password.txt، وعمره ما يدخل الريبو. من غيره أندرويد بيرفض أي تحديث فوق النسخة المتثبتة.
set -euo pipefail
in=$1 key=$2 out=$3
root=$(cd "$(dirname "$0")/.." && pwd) tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# اللي جوه الـAPK لازم يكون هو docs/ بالحرف، قبل ما يتوقّع
unzip -q "$in" 'assets/www/*' -d "$tmp/x"
diff -r -x sw.js -x manifest.json -x .nojekyll "$root/docs" "$tmp/x/assets/www"
zipalign -p -f 4 "$in" "$tmp/a.apk"
apksigner sign --ks "$key/shader-key.p12" --ks-type PKCS12 --ks-key-alias shader --ks-pass "file:$key/password.txt" --out "$out" "$tmp/a.apk"
rm -f "$out.idsig"
apksigner verify --print-certs "$out" | grep -i 'SHA-256 digest'
