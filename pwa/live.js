// Nuo live sync: recover after Android connectivity and foreground transitions.
// No layout changes. Reuses the app's existing Supabase refresh() and toast().
(function () {
  'use strict';
  var pending = false;
  var lastSync = 0;
  var timer = null;
  var wasOffline = !navigator.onLine;
  var MIN_INTERVAL = 5000;

  function authenticated() {
    return typeof MYID !== 'undefined' && !!MYID &&
      typeof sb !== 'undefined' && !!sb;
  }

  function notify(message) {
    try {
      if (typeof toast === 'function') toast(message);
    } catch (_) {}
  }

  async function sync() {
    timer = null;
    if (pending || !navigator.onLine || document.visibilityState === 'hidden' || !authenticated()) return;
    if (typeof refresh !== 'function') return;
    var remaining = MIN_INTERVAL - (Date.now() - lastSync);
    if (remaining > 0) {
      schedule(remaining);
      return;
    }
    pending = true;
    lastSync = Date.now();
    try { await refresh(); }
    catch (error) { console.warn('[Nuo] Reconnect sync failed', error); }
    finally { pending = false; }
  }

  function schedule(delay) {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(sync, delay || 0);
  }

  window.addEventListener('offline', function () {
    if (wasOffline) return;
    wasOffline = true;
    if (timer !== null) { clearTimeout(timer); timer = null; }
    notify('Нет интернета. Данные обновятся после подключения.');
  });

  window.addEventListener('online', function () {
    if (wasOffline) notify('Соединение восстановлено. Обновляем данные…');
    wasOffline = false;
    schedule(0);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') schedule(0);
  });

  window.addEventListener('pageshow', function (event) {
    if (event.persisted) schedule(0);
  });
  window.addEventListener('focus', function () { schedule(0); });
})();
