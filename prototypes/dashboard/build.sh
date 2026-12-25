cd "$(dirname "$0")"
{ cat <<'H'
<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دفتر السماكة: الشاشة الرئيسية</title>
<meta name="claude:search" content="Tappable phone dashboard in Egyptian Arabic, right to left, for a commission fish trader, on made-up data: money owed, crates held by each place, unfinished entries, every party with crates and balance side by side, and one-tap operations. Also: لوحة متابعة دفتر السماكة.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
H
cat font.css base.css set.css dash.css ops.css calm.css sale.css; echo '</style></head><body><div id="app"><div id="body"></div><div id="toast"></div></div><script>{'; sed 's/^const pad=n=>/const p2=n=>/;s/pad(d\./p2(d./g' core.js; cat flow.js parts.js form.js sale.js ui.js act.js settings.js lists.js cost.js stl.js arc.js more.js filter.js find.js first.js backup.js start.js; echo '}</script></body></html>'; } > index.html
