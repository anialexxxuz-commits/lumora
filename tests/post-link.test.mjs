import test from 'node:test';
import assert from 'node:assert/strict';
import { postUrl } from '../supabase/functions/push/post-url.mjs';

test('post notifications include the linked publication ID', () => {
  const id = '744a9ef1-d54c-44c7-816f-d67b5cd51a3f';
  assert.equal(postUrl(id), '/?p=' + id);
});
test('notifications without a post open the app home', () => {
  assert.equal(postUrl(null), '/');
  assert.equal(postUrl(undefined), '/');
  assert.equal(postUrl('not-a-post-id'), '/');
});
