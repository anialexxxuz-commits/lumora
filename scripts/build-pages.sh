#!/usr/bin/env sh
# Cloudflare Pages: publish only the public web application, never the entire repository.
set -eu
cd "$(dirname "$0")/.."
mkdir -p pages-dist
cp -R evolution assets pages-dist/
mkdir -p pages-dist/pwa
cp pwa/*.png pages-dist/pwa/
for file in supabase.min.js index.html manifest.webmanifest nuo-icon.svg sw.js; do
  test -s "$file"
  cp "$file" "pages-dist/$file"
done
cat > pages-dist/_headers <<'EOF'
/
  Cache-Control: no-cache
  Permissions-Policy: camera=(self), microphone=(self)
/index.html
  Cache-Control: no-cache
  Permissions-Policy: camera=(self), microphone=(self)
/manifest.webmanifest
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
EOF
printf '%s\n' 'Nuo Pages assets ready: pages-dist'
