set -e
mkdir -p dist
cp index.html dist/index.html
node fix.js
cp supabase.min.js nuo-icon.svg dist/
cp -R evolution assets dist/
mkdir -p dist/pwa
cp pwa/*.png dist/pwa/
test $(wc -c < dist/supabase.min.js) -gt 50000
grep -c 'src="/supabase.min.js"' dist/index.html
cp pwa/* dist/
cp sw.js manifest.webmanifest dist/
F=https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf
(python3 -m pip install -q --target /tmp/pyl Pillow && curl -fsSL $F/DejaVuSans-Bold.ttf -o /tmp/b.ttf && curl -fsSL $F/DejaVuSans.ttf -o /tmp/r.ttf && PYTHONPATH=/tmp/pyl python3 og.py pwa/icon-512.png /tmp/b.ttf /tmp/r.ttf dist/og.png) || echo 'og skipped'
sed -i 's#</body>#<script src="/pwa.js" defer></script></body>#' dist/index.html
grep -c 'rel="manifest"' dist/index.html
grep -c '/pwa.js' dist/index.html
ls -la dist
