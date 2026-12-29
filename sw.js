/*
 * Зоря ТВ — offline cache for the web version (https://…/zorya-tv).
 *
 * The start page is asked from the site first, so a release shows from the first opening. The saved copy opens
 * when the site gives no page within WAIT ms (no network, an error, somebody else's page).
 * The app's files carry the version in the address (?v=neo-…): the saved ones are given at once.
 * A new version replaces the saved one only when all its files are on the device, so the copy for
 * a start without the network is always a whole one. Requests to other sites (TMDB, plugins, CUB) are not touched.
 */
var CACHE = 'zorya-web-v2';
var WAIT = 2500;

var live = '';     // the version on the site, from its last answer
var loading = {};  // files on their way from the site: the page and the saving of a new version share them

function quiet() {}

function address(path) {
  return new URL(path, self.registration.scope).href;
}

function pageVersion(text) {
  var m = /neo-[0-9a-f]{10}/.exec(text);
  return m ? m[0] : '';
}

function fileVersion(url) {
  var m = /[?&]v=(neo-[0-9a-f]{10})(?:[&#]|$)/.exec(url);
  return m ? m[1] : '';
}

// Storage that is full or switched off must not stop the start: without it everything comes from the site.
function storage() {
  return caches.open(CACHE).catch(function () { return null; });
}

function find(cache, url) {
  return cache ? cache.match(url).catch(quiet) : Promise.resolve();
}

// The start page as the site has it now
function sitePage() {
  live = '';
  return fetch(address('./'), { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (!res.ok || res.type !== 'basic' || res.redirected) throw new Error('start page: ' + res.status);
    return res.clone().text().then(function (text) {
      var version = pageVersion(text);
      if (!version) throw new Error('not the start page');
      live = version;
      return { res: res, text: text, version: version };
    });
  });
}

// Every file index.html asks for with the version mark
function appFiles(page) {
  var names = ['app.min.js'], link = /href="([^"?]+)\?v=neo-[0-9a-f]{10}"/g, m;
  while ((m = link.exec(page.text))) names.push(m[1]);
  m = /var files = \[([^\]]*)\]/.exec(page.text);
  if (m) m[1].replace(/'([^']+)'/g, function (all, name) { names.push(name); });
  return names.map(function (name) { return address(name + '?v=' + page.version); });
}

// Is it the file itself: not an error and not a page given in its place (a Wi-Fi sign-in, for example)
function isFile(res, url) {
  if (!res.ok || res.type !== 'basic') return false;
  return !/text\/html/i.test(res.headers.get('content-type') || '') || /(\.html?|\/)$/i.test(new URL(url).pathname);
}

// One download for one address, however many ask for it. A file is kept only under the version the site has now.
function download(cache, url) {
  var job = loading[url], version = fileVersion(url);
  if (job) return job;
  job = loading[url] = { res: fetch(url, { credentials: 'same-origin' }) };
  job.saved = job.res.then(function (res) {
    if (!cache || !isFile(res, url) || (version && version !== live)) throw new Error('not kept: ' + url);
    return cache.put(url, res.clone());
  });
  var done = function () { delete loading[url]; };
  job.saved.then(done, done);
  return job;
}

function keep(cache, page) {
  return find(cache, address('./')).then(function (saved) { return saved ? saved.text() : ''; }).then(function (old) {
    if (old === page.text) return;
    return Promise.all(appFiles(page).map(function (url) {
      return find(cache, url).then(function (saved) { return saved || download(cache, url).saved; });
    })).then(function () {
      return cache.put(address('./'), page.res.clone());
    }).then(function () {
      return cache.keys();
    }).then(function (list) {
      // the previous version stays until the next release: its page may still be open
      var before = pageVersion(old);
      return Promise.all(list.map(function (req) {
        var version = fileVersion(req.url);
        return version && version !== page.version && version !== before ? cache.delete(req) : null;
      }));
    });
  });
}

function openPage(event) {
  var cache = storage(), site = sitePage();
  event.waitUntil(Promise.all([cache, site]).then(function (r) { return r[0] && keep(r[0], r[1]); }).catch(quiet));
  event.respondWith(cache.then(function (c) { return find(c, address('./')); }).then(function (saved) {
    var fresh = site.then(function (page) { return page.res.clone(); });
    if (!saved) return fresh.catch(function () { return fetch(event.request); });
    return new Promise(function (answer) {
      var copy = function () { answer(saved); };
      setTimeout(copy, WAIT);
      fresh.then(answer, copy);
    });
  }));
}

function openFile(event) {
  var url = event.request.url, version = fileVersion(url), finish;
  event.waitUntil(new Promise(function (done) { finish = done; }));
  event.respondWith(storage().then(function (cache) {
    return find(cache, url).then(function (saved) {
      // the site has no files of another version any more: it would answer with the present ones
      if (saved && version && version !== live) {
        finish();
        return saved;
      }
      var job = download(cache, url);
      finish(job.saved.catch(quiet));
      return saved || job.res.then(function (res) { return res.clone(); });
    });
  }).catch(function () {
    finish();
    return fetch(event.request);
  }));
}

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).catch(quiet).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || req.headers.get('range')) return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var root = new URL('./', self.registration.scope).pathname;
  if (url.pathname.indexOf(root) !== 0) return;

  if (req.mode === 'navigate') {
    // Only the start page itself is the app. Every other address opened in the browser (/apk, /exe, /get,
    // the files) goes to the network: it used to get the app instead of the download.
    // Page addresses carry Lampa's state in the query (?card=…); they are all the same page.
    if (url.pathname === root || url.pathname === root + 'index.html') openPage(event);
    return;
  }
  if (/\.(apk|exe|ipa)$/i.test(url.pathname) || /\/version\.json$/.test(url.pathname)) return;
  openFile(event);
});
