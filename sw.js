/* Bezel no longer uses a service worker. Browsers that opened the old web
   preview (v0.1/v0.2) still run its offline cache, which keeps serving the old
   files. This replacement deletes that cache, unregisters itself and reloads
   open Bezel pages so they get the current version. Keep this file. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k.indexOf('bezel-') === 0; }).map(function (k) { return caches.delete(k); }));
    await self.registration.unregister();
    var pages = await self.clients.matchAll({ type: 'window' });
    pages.forEach(function (page) { page.navigate(page.url); });
  })());
});
