// Nuo service worker: cache only the public app shell, never private/API responses.
const CACHE = 'nuo-shell-v4';
const SHELL = ['/', '/supabase.min.js', '/pwa.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
const SHELL_PATHS = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('lumora-shell-') || key.startsWith('nuo-shell-')).filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Only explicitly public, versioned shell assets may be cached.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match('/')) || Response.error()));
    return;
  }
  if (!SHELL_PATHS.has(url.pathname) || url.search || request.headers.has('authorization')) return;
  event.respondWith(
    fetch(request).then(response => {
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(url.pathname, copy)));
      }
      return response;
    }).catch(async () => (await caches.match(url.pathname)) || Response.error())
  );
});

self.addEventListener('push', event => {
  let data = {};
  try {
    const payload = event.data?.json();
    if (typeof payload === 'string') data = { body: payload };
    else if (payload && typeof payload === 'object' && !Array.isArray(payload)) data = payload;
  } catch (_) { data = { body: event.data?.text() || '' }; }
  const url = safeTarget(data.url);
  event.waitUntil(self.registration.showNotification(data.title || 'Nuo', {
    body: data.body || '', icon: '/icon-192.png', badge: '/icon-192.png',
    tag: data.tag || undefined, renotify: Boolean(data.tag), data: { url }
  }));
});

function safeTarget(value) {
  const origin = self.location.origin;
  const fallback = new URL('/', origin).href;
  if (typeof value !== 'string') return fallback;
  try {
    const url = new URL(value, origin);
    return url.origin === origin && /^https?:$/.test(url.protocol) && !url.username && !url.password
      ? url.href : fallback;
  } catch (_) { return fallback; }
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = safeTarget(event.notification.data?.url);
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin && 'navigate' in client) {
        try {
          const navigated = await client.navigate(target);
          if (navigated) return navigated.focus();
        } catch (_) { /* Try the next client or open a new window. */ }
      }
    }
    return self.clients.openWindow(target);
  }));
});
