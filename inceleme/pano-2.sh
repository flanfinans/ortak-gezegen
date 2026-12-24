#!/bin/sh
# sh inceleme/pano-2.sh → teslim-2 görüntülerini tek panoda toplar: .yerel-arac/inceleme/t2.png
cd "$(dirname "$0")/../teslim-2" || exit 1
set --; for i in 01 02 03 04 05 06 07 08 09 10 11 12; do set -- "$@" -i "$(ls $i-*.png | head -1)"; done
F=""; for i in 0 1 2 3 4 5 6 7 8 9 10 11; do F="$F[$i]scale=860:538:force_original_aspect_ratio=decrease,pad=860:538:-1:-1[a$i];"; done
/opt/homebrew/bin/ffmpeg -loglevel error -y "$@" -filter_complex "$F[a0][a1][a2]hstack=3[x];[a3][a4][a5]hstack=3[y];[a6][a7][a8]hstack=3[z];[a9][a10][a11]hstack=3[w];[x][y][z][w]vstack=4" ../.yerel-arac/inceleme/t2.png
