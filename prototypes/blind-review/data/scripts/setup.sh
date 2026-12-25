#!/bin/sh
# بيجهّز نفس البيئة. الريبو القديم اختياري (لملاحظة 1 بس). مابيرفعش حاجة.
# الاستعمال: sh setup.sh <مكان نسخة Abo-zaghlol> [مكان نسخة BIDO]
set -e
D=$(cd "$(dirname "$0")" && pwd)
[ -d /tmp/app ] || git -C "$1" worktree add --detach /tmp/app 1fcb543
[ -d /tmp/app012 ] || git -C "$1" worktree add --detach /tmp/app012 090a83a   # upd.mjs بس
mkdir -p /tmp/rev/web /tmp/rev/small
ln -sfn /tmp/app/docs /tmp/rev/web/Abo-zaghlol
[ -n "$2" ] && ln -sfn "$2" /tmp/rev/web/BIDO
cp "$D"/*.mjs /tmp/rev/
echo "cd /tmp/rev && PORT=8401 node t2.mjs   # رقم port مختلف لكل سكربت"
echo "quota4.mjs محتاج: mount -t tmpfs -o size=60m tmpfs /tmp/rev/small"
