import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(process.argv[2] ?? new URL('../index.html', import.meta.url), 'utf8');
const handler = html.match(/^ case 'report':\{[\s\S]*?^ \}/m)?.[0];
assert.ok(handler, 'The report action must exist');
const run = new Function('t', 'MYID', 'sb', 'q', 'toast', 'fail', 'closeSh',
  "switch ('report') {\n" + handler + "\n}");
const user = 'fbb57aa9-e300-4d47-ba06-ec7280812235';
const post = '744a9ef1-d54c-44c7-816f-d67b5cd51a3f';
const profile = '336b7fa9-7f8f-447b-b31e-020fe5103821';
const tick = () => new Promise(setImmediate);
function click(dataset, account, result) {
  const events = [];
  let table;
  run({ dataset }, account,
    { from(name) { table = name; return { insert(payload) { events.push(['insert', table, payload]); return result; } }; } },
    async promise => { const { error } = await promise; if (error) throw error; },
    message => events.push(['toast', message]),
    (_, message) => events.push(['error', message]),
    () => events.push(['close']));
  return events;
}
const accepted = () => Promise.resolve({ error: null });
test('post report enters the existing queue and waits for a successful write', async () => {
  let acknowledge;
  const pending = new Promise(resolve => { acknowledge = resolve; });
  const events = click({ id: post }, user, pending);
  assert.deepEqual(events, [['close'], ['insert', 'reports', { post_id: post, reason: 'other' }]]);
  acknowledge({ error: null });
  await tick();
  assert.deepEqual(events.at(-1), ['toast', 'Жалоба отправлена модераторам']);
});
test('profile report uses the existing target_user field', async () => {
  const events = click({ u: profile }, user, accepted());
  await tick();
  assert.deepEqual(events[1], ['insert', 'reports', { target_user: profile, reason: 'other' }]);
  assert.deepEqual(events.at(-1), ['toast', 'Жалоба отправлена модераторам']);
});
test('signed-out and missing targets never write', () => {
  assert.deepEqual(click({ id: post }, null, accepted()), [['close'], ['toast', 'Войдите в аккаунт, чтобы отправить жалобу']]);
  assert.deepEqual(click({ u: 'placeholder' }, user, accepted()), [['close'], ['toast', 'Не удалось найти объект жалобы']]);
});
test('a rejected write never shows success', async () => {
  const events = click({ id: post }, user, Promise.resolve({ error: new Error('fixture failure') }));
  await tick();
  assert.deepEqual(events.at(-1), ['error', 'Не удалось отправить жалобу']);
  assert.equal(events.some(([kind]) => kind === 'toast'), false);
});
