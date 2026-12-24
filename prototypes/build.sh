#!/usr/bin/env bash
# يبني الصفحتين: dashboard/index.html و reports/src/index.html
set -euo pipefail
cd "$(dirname "$0")"; bash dashboard/build.sh; python3 reports/src/build.py; ls -l dashboard/index.html reports/src/index.html
