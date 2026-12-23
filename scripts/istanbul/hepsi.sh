#!/bin/sh
# Bütün veri hattı: semtler ve zemin hazırsa şehir → paketler → kuşbakışı dokular. İlk değişken "zemin" ise araziyi de yeniden kurar.
cd "$(dirname "$0")/../.." || exit 1
[ "$1" = zemin ] && node --max-old-space-size=6000 scripts/istanbul/zemin.mjs
[ "$1" = paket ] || node --max-old-space-size=6000 scripts/istanbul/sehir.mjs || exit 1
sh scripts/istanbul/paketle-hepsi.sh
for n in 0 1 2 3; do PARCA=$n/4 node --max-old-space-size=4000 scripts/istanbul/hava.mjs & done; wait
node scripts/istanbul/hava-genel.mjs
