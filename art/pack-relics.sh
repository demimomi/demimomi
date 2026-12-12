#!/bin/sh
# From the repository root, run blender -b -P art/relics.py then this script.
set -eu
mkdir -p assets/sol
for i in 0 1; do
 montage frames/"$i"-??.png -tile 8x8 -background none -geometry 112x112+0+0 -quality 87 "assets/sol/relic-$i.webp"
done
