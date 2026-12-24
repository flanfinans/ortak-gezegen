#!/bin/sh
# sh inceleme/telefon-cek.sh → dik ve yatık telefonda canlı maç; tek görüntü: .yerel-arac/inceleme/mac/t7.png
K=.yerel-arac/inceleme/mac; F=/opt/homebrew/bin/ffmpeg
node inceleme/mac-cek.mjs gir 390 844 2 | grep -v 404 | cut -c1-200; cp $K/g0.png $K/p0.png; cp $K/g1.png $K/p1.png; cp $K/g2.png $K/p2.png
AZ=1 node inceleme/mac-cek.mjs gir 844 390 2 | grep -v 404 | cut -c1-200; cp $K/g1.png $K/y1.png; cp $K/g2.png $K/y2.png
$F -loglevel error -y -i $K/p0.png -i $K/p1.png -i $K/p2.png -i $K/y1.png -i $K/y2.png -filter_complex "[0]scale=416:900[a];[1]scale=416:900[b];[2]scale=416:900[c];[3]scale=974:450[d];[4]scale=974:450[e];[d][e]vstack[f];[a][b][c][f]hstack=4" $K/t7.png
