cd /tmp/w/film; w=$1; shift; mkdir -p fr1 logs; for s in "$@"; do ../bl/bin/python shots.py $s 2 6 > logs/$s.$w.log 2>&1; done; echo done $w
