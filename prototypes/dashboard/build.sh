cd "$(dirname "$0")"
{ cat <<'H'
<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دفتر السماكة: الشاشة الرئيسية</title>
<meta name="claude:search" content="Tappable phone dashboard in Egyptian Arabic, right to left, for a commission fish trader, on made-up data: money owed, crates held by each place, unfinished entries, every party with crates and balance side by side, and one-tap operations. Also: لوحة متابعة دفتر السماكة.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet"><style>
H
cat base.css set.css dash.css ops.css; echo '</style></head><body><div id="app"><div id="body"></div><div id="toast"></div></div><script>{'; sed 's/^const pad=n=>/const p2=n=>/;s/pad(d\./p2(d./g' core.js; cat flow.js parts.js form.js ui.js act.js settings.js lists.js cost.js stl.js more.js filter.js backup.js start.js; echo '}</script></body></html>'; } > index.html
