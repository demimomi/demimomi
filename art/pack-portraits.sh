#!/bin/sh
# Natural Earth countries (public domain), from QGIS. Orthographic Pacific view.
set -eu
mkdir -p assets/sol
gdal_rasterize -l countries -burn 255 -init 0 -ot Byte -ts 3072 1536 -te -180 -90 180 90 "${WORLD_MAP:-/usr/share/qgis/resources/data/world_map.gpkg}" land.tif
gdalwarp -overwrite -t_srs '+proj=ortho +lat_0=25 +lon_0=135 +datum=WGS84' -te -6378137 -6378137 6378137 6378137 -ts 1000 1000 -r average land.tif coast.tif
gdal_translate -of PNG coast.tif coast.png
blender -b -P art/portraits.py
convert amber.png -resize 960x960 -quality 89 assets/sol/amber.webp
convert terra.png -resize 256x256 -quality 93 assets/sol/terra.webp
