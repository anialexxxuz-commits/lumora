# Nuo security & reliability audit — 2026-12-13

## Confirmed findings
- **P0**: `drop_push` was a SECURITY DEFINER function callable by anonymous users and deleted by endpoint alone. This branch adds an authenticated owner check.
- **P1**: `save_push` could overwrite the owner of an existing endpoint. This branch blocks cross-account ownership changes.
- **P1**: The frontend `report` action only displays a success toast; no report is submitted. This branch reuses the existing `public.reports` queue read by `admin_reports()`. The UI only shows success after a successful write.
- **P1**: The app is mostly in one `index.html`; plan a staged extraction with tests before replacing the rendering architecture.
- **P1**: `fix.js` performs fragile string-based build transformations; add assertions and reproducible build checks.
- **P2**: Wallet top-ups and checkout are demo-only; never advertise them as real payment features.
- **P2**: PWA assets retain Lumora naming. Rename only after verifying all cache, icon and manifest paths.

## Manual deployment / verification
1. Back up the Supabase database before applying SQL.
2. Apply `supabase/migrations/20261213_push_security.sql` through a reviewed migration process.
3. Test as anonymous: `drop_push` must fail.
4. Test as user A: deleting user B's endpoint must not delete anything.
5. Test as user A: own endpoint can be removed; own endpoint can be saved/updated.
6. Test as user B: attempting to take over A's endpoint must fail.
7. Test sign-out/re-subscription flows on two devices; verify stale subscriptions can be removed by their original owner.
8. Check deployment logs and push delivery. Roll back via reviewed SQL if necessary.

No production database migration or deployment is performed by this PR.

## Verify the report flow
- Run `node --test tests/report-flow.test.mjs` for a network-free check of the actual report action.
- On an isolated backend with the existing moderation schema, submit one post report and one profile report from a test account. Confirm both appear in the moderator queue and can be closed. Confirm a rejected submission does not show success.
- Do not use the current Vercel previews for write tests. Their checked-in build points at the live Supabase project.

### Isolated browser build
With a running [local Supabase stack](https://supabase.com/docs/guides/local-development) and a schema-only setup populated with test accounts, build with:

```sh
NUO_BACKEND=local \
NUO_LOCAL_SUPABASE_URL=http://127.0.0.1:54321 \
NUO_LOCAL_SUPABASE_ANON_KEY="$LOCAL_SUPABASE_ANON_KEY" \
sh build.sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:4173` with a clean browser profile to avoid an old service worker. Confirm browser requests point to loopback before running write scenarios. A missing, partial or nonlocal configuration aborts the build when local mode is requested. The usual build remains unchanged and must not be used for tests that write. Run `node --test tests/*.test.mjs` for network-free checks.

### Post notification links
Post notifications include a `/?p=<uuid>` target. After sign-in, the web app opens the corresponding post or shows that the publication is unavailable. For a post outside the initial feed it uses the normal read API under the current account. Applying the Edge Function change in a release is separate from deploying the web app.
