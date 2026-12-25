#!/usr/bin/env bash
# يبني التلات صفحات: dashboard/index.html و reports/src/index.html و feed/built/index.html
set -euo pipefail
cd "$(dirname "$0")"; bash dashboard/build.sh; python3 reports/src/build.py
mkdir -p feed/built; OUT=feed/built PF=. python3 feed/src/build.py; ls -l dashboard/index.html reports/src/index.html feed/built/index.html
