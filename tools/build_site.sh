#!/bin/bash
# Puts the cloud version together. Usage: build_site.sh <folder of get_atlas.py> <output folder>
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); atlas=$1; out=$2
mkdir -p "$out"; cp "$here"/page/* "$here"/web/* "$out/"
sed -i '/src="data.js"/d' "$out/index.html"          # only the full version has the whole atlas in one file
for f in sound store app; do                          # a changed script gets a new address, so that a browser never mixes old and new files
  sed -i "s#src=\"$f.js\"#src=\"$f.js?h=$(sha1sum "$out/$f.js" | cut -c1-8)\"#" "$out/index.html"
done
python3 "$here/tools/build_data.py" --cloud "$atlas" "$out/data"
