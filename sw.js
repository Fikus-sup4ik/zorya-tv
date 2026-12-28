/*
 * Зоря ТВ — offline cache for the web version (https://…/zorya-tv).
 * The site's own files are served from the device at once and refreshed in the background,
 * so a start does not wait for the network (on a TV that was several seconds). Updates are
 * picked up on the next start. Requests to other sites (TMDB, plugins, CUB) are not touched.
 */
var CACHE = 'zorya-web-v2';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;

  // Only the start page itself is the app. Every other address opened in the browser (/apk, /exe, /get,
  // the files) goes to the network: it used to get the app instead of the download.
  var root = new URL('./', self.registration.scope).pathname;
  if (req.mode === 'navigate' && url.pathname !== root && url.pathname !== root + 'index.html') return;
  if (/\.(apk|exe|ipa)$/i.test(url.pathname) || /\/version\.json$/.test(url.pathname)) return;

  // Page addresses carry Lampa's state in the query (?card=…); they are all the same page.
  var key = req.mode === 'navigate' ? new URL('./', self.registration.scope).href : req.url;

  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(key).then(function (hit) {
        var fresh = fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
          return res;
        });
        if (hit) {
          event.waitUntil(fresh.catch(function () {}));
          return hit;
        }
        return fresh;
      });
    })
  );
});
