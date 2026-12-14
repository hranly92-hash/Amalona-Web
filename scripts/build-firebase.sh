#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf -- dist
mkdir -p dist
cp index.html browser.js workspace-registry.js sw.js manifest.webmanifest icon-192.png icon-512.png dist/
mkdir -p dist/vendor
for f in fflate.js fflate-LICENSE.txt pdf.mjs pdf.worker.mjs pdfjs-dist-LICENSE.txt; do
  cp "vendor/$f" "dist/vendor/$f"
done
# Pin the reviewed synchronous AES implementation; bundle locally for offline use.
crypto_build=$(mktemp -d)
trap 'rm -rf -- "$crypto_build"' EXIT
npm install --prefix "$crypto_build" --no-save --package-lock=false --ignore-scripts @noble/ciphers@2.4.0 esbuild@0.28.2
printf '%s\n' "export { gcm } from '@noble/ciphers/aes.js';" > "$crypto_build/entry.mjs"
"$crypto_build/node_modules/.bin/esbuild" "$crypto_build/entry.mjs" --bundle --format=esm --platform=browser --target=es2022 --outfile=dist/vendor/local-crypto.js
cp "$crypto_build/node_modules/@noble/ciphers/LICENSE" dist/vendor/local-crypto-LICENSE.txt
echo "Amalona public application assets ready"
