cd /tmp/w; export LC_ALL=C.UTF-8; python3 rep/build.py
run(){ timeout 170 node t$1.js > o$1.txt 2>&1; echo "$1 $(grep 'BAD\|bad\|FAIL\|ERR' o$1.txt|cut -c1-300|tr '\n' ';')"; }
for g in ${@:-"2 3 5 7" "4 6 8 9" 10}; do for i in $g; do run $i& done; wait; done 2>/dev/null
