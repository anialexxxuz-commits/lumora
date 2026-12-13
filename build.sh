set -e
mkdir -p dist
cp index.html dist/index.html
node fix.js
LIB=@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js
curl -fsSL https://cdn.jsdelivr.net/npm/$LIB -o dist/supabase.min.js || curl -fsSL https://unpkg.com/$LIB -o dist/supabase.min.js
test $(wc -c < dist/supabase.min.js) -gt 50000
sed -i 's#https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js#/supabase.min.js#' dist/index.html
grep -c 'src="/supabase.min.js"' dist/index.html
cp pwa/* dist/
F=https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf
(python3 -m pip install -q --target /tmp/pyl Pillow && curl -fsSL $F/DejaVuSans-Bold.ttf -o /tmp/b.ttf && curl -fsSL $F/DejaVuSans.ttf -o /tmp/r.ttf && PYTHONPATH=/tmp/pyl python3 og.py pwa/icon-512.png /tmp/b.ttf /tmp/r.ttf dist/og.png) || echo 'og skipped'
sed -i '/<meta charset="utf-8">/r pwa-head.html' dist/index.html
sed -i 's#</body>#<script src="/pwa.js" defer></script><script src="/live.js" defer></script><script src="/chat-live.js" defer></script></body>#' dist/index.html
grep -c 'rel="manifest"' dist/index.html
grep -c '/pwa.js' dist/index.html
ls -la dist
