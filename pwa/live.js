// Nuo live sync: reconcile Supabase data when Android browsers reconnect or resume.
// Uses the app's existing refresh() function; no new UI, subscriptions, or polling.
(function () {
  'use strict';
  var pending = false;
  var lastSync = 0;
  var MIN_INTERVAL = 5000;
  function authenticated() {
    return typeof MYID !== 'undefined' && !!MYID && typeof sb !== 'undefined' && !!sb;
  }
  async function sync() {
    if (pending || !navigator.onLine || document.visibilityState === 'hidden' || !authenticated()) return;
    if (Date.now() - lastSync < MIN_INTERVAL) return;
    if (typeof refresh !== 'function') return;
    pending = true;
    lastSync = Date.now();
    try { await refresh(); }
    catch (error) { console.warn('[Nuo] Reconnect sync failed', error); }
    finally { pending = false; }
  }
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') sync();
  });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) sync();
  });
  window.addEventListener('focus', sync);
})();
