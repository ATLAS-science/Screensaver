#!/bin/bash
# Puts the cloud version together. Usage: build_site.sh <Atlas_Science folder> <output folder>
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); atlas=$1; out=$2
mkdir -p "$out"; cp "$here"/page/* "$here"/web/* "$out/"
sed -i '/src="data.js"/d' "$out/index.html"          # only the full version has the whole atlas in one file
python3 "$here/tools/build_data.py" --cloud "$atlas" "$out/data"
