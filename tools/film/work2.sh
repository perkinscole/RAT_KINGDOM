# work2.sh NAME SHOT...: every fourth frame of every shot first, then the ones between; copies frames to shared storage as they finish
cd /tmp/w/film; w=$1; shift; mkdir -p fr1 logs; B=/mnt/project-files/rat-kingdom-film-source/frames
save(){ for p in fr1/?????.jpg; do t=$B/${p#fr1/}; [ -f $t ] || cp $p $t; done; }
( while kill -0 $$ 2>/dev/null; do save; sleep 90; done ) &
for step in 4 2; do for s in "$@"; do ../bl/bin/python shots.py $s $step 6 >> logs/$s.$w.log 2>&1; done; done; save; echo done $w
