#!/bin/sh
# Paketlemeyi üç süreçte yürütür
cd "$(dirname "$0")/../.." || exit 1
for n in 0 1 2; do PARCA=$n/3 node --max-old-space-size=5000 scripts/istanbul/paketle.mjs & done; wait
