import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import config from '../scripts/configure-backend.cjs';

const { configureBackend } = config;
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const original = html.match(/^const SBURL='([^']+)',SBKEY='([^']+)';$/m);
assert.ok(original);
const encoded = x => Buffer.from(JSON.stringify(x)).toString('base64url');
const jwt = role => [encoded({ alg: 'HS256' }), encoded({ role }), 'fixture'].join('.');
const env = { NUO_BACKEND: 'local', NUO_LOCAL_SUPABASE_URL: 'http://127.0.0.1:54321', NUO_LOCAL_SUPABASE_ANON_KEY: jwt('anon') };

test('the default build is unchanged', () => assert.equal(configureBackend(html, {}), html));
test('an isolated build contains the loopback address and no live backend config', () => {
  const out = configureBackend(html, env);
  assert.ok(out.includes('const SBURL="http://127.0.0.1:54321",SBKEY='));
  assert.equal(out.includes(new URL(original[1]).hostname), false);
  assert.equal(out.includes(original[2]), false);
});
test('local mode refuses missing config, a nonlocal origin and duplicate backend declarations', () => {
  assert.throws(() => configureBackend(html, { NUO_BACKEND: 'local' }), /require/);
  assert.throws(() => configureBackend(html, { ...env, NUO_LOCAL_SUPABASE_URL: 'https://backend.example.test' }), /local Supabase origin/);
  assert.throws(() => configureBackend(html + '\n' + original[0], env), /exactly one/);
  assert.throws(() => configureBackend(html + '\n' + original[1], env), /still contains/);
});
test('the page cannot be built with a server key or reuse the default key', () => {
  assert.throws(() => configureBackend(html, { ...env, NUO_LOCAL_SUPABASE_ANON_KEY: jwt('service_role') }), /server key/);
  assert.throws(() => configureBackend(html, { ...env, NUO_LOCAL_SUPABASE_ANON_KEY: original[2] }), /default Nuo key/);
});
