#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf -- dist
mkdir -p dist
cp index.html browser.js sw.js manifest.webmanifest icon-192.png icon-512.png dist/
mkdir -p dist/vendor
for f in fflate.js fflate-LICENSE.txt pdf.mjs pdf.worker.mjs pdfjs-dist-LICENSE.txt; do
  cp "vendor/$f" "dist/vendor/$f"
done
echo "Amalona public application assets ready"
