#!/bin/sh
# sh inceleme/pano.sh cikti.png a.png b.png c.png d.png → 2x2 pano (960 geniş kareler)
c="$1"; /opt/homebrew/bin/ffmpeg -loglevel error -y -i "$2" -i "$3" -i "$4" -i "$5" -filter_complex "[0]scale=960:-2[a];[1]scale=960:-2[b];[2]scale=960:-2[c];[3]scale=960:-2[d];[a][b]hstack[x];[c][d]hstack[y];[x][y]vstack" "$c"
