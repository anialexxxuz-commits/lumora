import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const origin = 'https://nuo.example.test';
const worker = readFileSync(new URL('../pwa/sw.js', import.meta.url), 'utf8');
const page = { status: 200, fixture: 'cached application shell' };

function harness(clients = []) {
  const handlers = new Map();
  const calls = [];
  const self = {
    location: { origin },
    addEventListener: (name, fn) => handlers.set(name, fn),
    skipWaiting: () => calls.push(['skipWaiting']),
    registration: { showNotification: (title, opts) => calls.push(['notification', title, opts.data.url]) },
    clients: {
      matchAll: async () => clients,
      openWindow: async target => calls.push(['open', target]),
    },
  };
  const caches = {
    open: async () => ({ addAll: async paths => calls.push(['precache', Array.from(paths)]) }),
    match: async path => path === '/' ? page : undefined,
  };
  runInNewContext(worker, { self, caches, URL, Response, fetch: async () => { throw Error('offline fixture'); } });
  async function run(name, fields = {}) {
    let pending;
    handlers.get(name)({
      ...fields,
      waitUntil: p => { pending = p; },
      respondWith: p => { pending = p; },
    });
    return pending;
  }
  return { calls, run };
}

test('install precaches the PWA startup script and offline navigation uses the shell', async () => {
  const h = harness();
  await h.run('install');
  assert.ok(h.calls.find(x => x[0] === 'precache')[1].includes('/pwa.js'));
  assert.equal(await h.run('fetch', { request: { method: 'GET', mode: 'navigate', url: origin + '/?p=sample' } }), page);
});

test('a normal notification keeps the post link and safely handles an absent payload', async () => {
  const h = harness();
  await h.run('push', { data: { json: () => ({ title: 'Nuo', url: '/?p=sample#post' }) } });
  await h.run('push', { data: { json: () => null } });
  assert.deepEqual(h.calls, [['notification', 'Nuo', origin + '/?p=sample#post'], ['notification', 'Nuo', origin + '/']]);
});

test('a notification click focuses the navigated app window', async () => {
  const actions = [];
  const h = harness([{
    url: origin,
    navigate: async target => {
      actions.push(['navigate', target]);
      return { focus: async () => actions.push(['focus']) };
    },
  }]);
  await h.run('notificationclick', { notification: { data: { url: '/?p=sample' }, close: () => actions.push(['close']) } });
  assert.deepEqual(actions, [['close'], ['navigate', origin + '/?p=sample'], ['focus']]);
  assert.deepEqual(h.calls, []);
});

test('a notification click opens a new tab when the previous window is gone', async () => {
  const h = harness([{ url: origin, navigate: async () => null }]);
  await h.run('notificationclick', { notification: { data: { url: '/?p=sample' }, close() {} } });
  assert.deepEqual(h.calls, [['open', origin + '/?p=sample']]);
});
