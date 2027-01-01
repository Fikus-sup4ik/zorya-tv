/*
 * LAMPA NEO — built-in extension for the original Lampa interface.
 * Adds a "LAMPA NEO" section to Settings and features absent from stock Lampa:
 *   background modes, accent colours, menu icon styles, "Новинка"/"Скоро" badges,
 *   coloured ratings, focus zoom, glass panels, "ends at" time, random movie,
 *   sleep timer.
 * Uses only Lampa's public plugin API (window.Lampa), so Lampa updates and other plugins keep working.
 */
(function () {
  'use strict';

  var DAY = 86400000;

  /* ------------------------------------------------------------ settings survive a sudden stop */

  // The web engine writes localStorage to the disk late: after big writes (plugins' caches) even half a minute
  // later. If the app is ended or the TV switched off before that, everything set meanwhile was lost: plugins,
  // the sign-in, a restored backup. IndexedDB is written at once, so every small value is noted there as well,
  // with a running number. On the start, numbers newer than localStorage's own mean that it lost them:
  // they are put back and the page starts over, once.
  (function keepSettings() {
    var SEQ = 'neo_keep_seq', LIMIT = 200000;
    var ls, idb, proto = window.Storage && window.Storage.prototype;
    try { ls = window.localStorage; idb = window.indexedDB; } catch (e) {}
    if (!ls || !idb || !proto) return;
    var set0 = proto.setItem, remove0 = proto.removeItem, clear0 = proto.clear;
    var start = Number(ls.getItem(SEQ)) || 0, seq = start;
    var changed = {}, wipe = false, base = null, timer = 0;

    function flush() {
      clearTimeout(timer);
      timer = 0;
      if (!base) return;
      var put = changed, all = wipe;
      changed = {};
      wipe = false;
      if (!all && !Object.keys(put).length) return;
      try {
        var store = base.transaction('v', 'readwrite').objectStore('v');
        if (all) store.clear();
        Object.keys(put).forEach(function (k) { store.put(put[k], k); });
      } catch (e) {}
    }
    function note(key, value) {
      key = String(key);
      if (key === SEQ || key === 'testsize' || /(^|_)cache(_|$)|^lumio_content_v/i.test(key)) return;
      if (value !== null && value.length > LIMIT) return;
      seq++;
      try { set0.call(ls, SEQ, String(seq)); } catch (e) {}
      changed[key] = { n: seq, v: value };
      if (base && !timer) timer = setTimeout(flush, 30);
    }
    proto.setItem = function (key, value) {
      set0.apply(this, arguments);
      if (this === ls) note(key, String(value));
    };
    proto.removeItem = function (key) {
      var had = this === ls && ls.getItem(key) !== null;
      remove0.apply(this, arguments);
      if (had) note(key, null);
    };
    proto.clear = function () {
      clear0.apply(this, arguments);
      if (this !== ls) return;
      changed = {};
      wipe = true;
      seq++;
      try { set0.call(ls, SEQ, String(seq)); } catch (e) {}
      flush();
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);

    var rq;
    try { rq = idb.open('zorya_keep', 1); } catch (e) { return; }
    rq.onupgradeneeded = function () { rq.result.createObjectStore('v'); };
    rq.onsuccess = function () {
      var db = rq.result, lost = [], top = start;
      var cur = db.transaction('v').objectStore('v').openCursor();
      cur.onsuccess = function () {
        var c = cur.result;
        if (c) {
          if (c.value.n > start) lost.push([c.key, c.value.v]);
          if (c.value.n > top) top = c.value.n;
          return c['continue']();
        }
        var again = false;
        try { again = !!sessionStorage.getItem('neo_keep_back'); } catch (e) { again = true; }
        if (lost.length && !again && !wipe) {
          lost.forEach(function (a) {
            try { if (a[1] === null) remove0.call(ls, a[0]); else set0.call(ls, a[0], a[1]); } catch (e) {}
          });
          // the mark comes first: with a full storage the number may not fit, and without the mark
          // the page would start over again and again
          var marked = false;
          try { set0.call(sessionStorage, 'neo_keep_back', '1'); marked = true; } catch (e) {}
          try { set0.call(ls, SEQ, String(top)); } catch (e) {}
          console.log('Zorya', 'settings put back after a sudden stop:', lost.length);
          if (marked) return location.reload();
        }
        // what was set while the database was opening gets numbers after everything known
        if (top > start) {
          Object.keys(changed).forEach(function (k) { changed[k].n += top - start; });
          seq += top - start;
          try { set0.call(ls, SEQ, String(seq)); } catch (e) {}
        }
        base = db;
        flush();
      };
    };
  })();

  // the list of plugins switched off by builds 2026122801–06 is gone: all of them run again
  try {
    localStorage.removeItem('neo_plugins_off');
    localStorage.removeItem('neo_plugin_health');
  } catch (e) {}

  var ACCENTS = {
    violet: ['#8b7cff', '#36d6c5', 'Фиолетовый'],
    teal: ['#2ec4b6', '#7cc8ff', 'Бирюзовый'],
    blue: ['#4c8dff', '#7ce0ff', 'Синий'],
    red: ['#ff4d6d', '#ff9f43', 'Красный'],
    orange: ['#ff9f1c', '#ffd166', 'Оранжевый'],
    green: ['#22c55e', '#a3e635', 'Зелёный'],
    pink: ['#ff5fa2', '#b07cff', 'Розовый'],
    gold: ['#f5c451', '#ff8a5b', 'Золотой']
  };

  var ICON_RANDOM = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="16" cy="8" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="8" cy="16" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/></svg>';
  var ICON_NEO = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2z" fill="currentColor"/><path d="M19 15l1 2.2 2.2 1-2.2 1L19 21.4l-1-2.2-2.2-1 2.2-1L19 15z" fill="currentColor"/></svg>';



  /* ------------------------------------------------------------ without CUB extras */

  // LAMPA NEO keeps the CUB account (sign-in, sync of bookmarks and history) and drops the rest of
  // CUB: the CUB extension store (replaced by LAMPA NEO's own, see hookStore), «Лента», «Персоны», «Подписки», «Релизы», «Аниме», CUB «Спорт»,
  // reactions, discussions, AI search and friends. These are Lampa's own switches; they must be
  // set before app.min.js reads them, and this file loads first.
  (function withoutCub() {
    var s = window.lampa_settings = window.lampa_settings || {};
    s.feed = false;
    s.services = false;
    var off = s.disable_features = s.disable_features || {};
    ['persons', 'subscribe', 'reactions', 'discuss', 'ai', 'friends'].forEach(function (k) { off[k] = true; });
  })();

  // BLUE BUTTON comes with LAMPA NEO: added once to the user's plugins on the first start.
  // If the user removes it later, it stays removed.
  (function seedPlugins() {
    var SEED = [{ url: 'https://fikus-sup4ik.github.io/sinia_knopka.io/blue_button', status: 1, name: 'BLUE BUTTON', author: '@fikus-sup4ik' }];
    try {
      if (localStorage.getItem('neo_seeded_v1')) return;
      var list = JSON.parse(localStorage.getItem('plugins') || '[]');
      if (!Array.isArray(list)) list = [];
      SEED.forEach(function (p) {
        var have = list.some(function (a) { return (typeof a === 'string' ? a : a && a.url) === p.url; });
        if (!have) list.push(p);
      });
      localStorage.setItem('plugins', JSON.stringify(list));
      localStorage.setItem('neo_seeded_v1', '1');
    } catch (e) {}
  })();

  // The plugin store in «Расширения» is LAMPA NEO's own catalog (neo/store.json), not CUB's.
  // Lampa asks its CUB source for the store; this answers with the local catalog.
  var storeIndex = {};

  function indexStore(data) {
    (data && data.results || []).forEach(function (cat) {
      (cat.results || []).forEach(function (it) { if (it && it.name) storeIndex[it.name] = it; });
    });
  }

  function hookStore() {
    var cub = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.cub;
    if (!cub || cub.__neoStore) return;
    cub.__neoStore = true;
    cub.extensions = function (call) {
      var x = new XMLHttpRequest();
      var done = false;
      var finish = function (data) { if (!done) { done = true; call(data); } };
      x.open('GET', './neo/store.json', true);
      x.onload = function () {
        var data;
        try { data = JSON.parse(x.responseText); } catch (e) { data = { results: [] }; }
        indexStore(data);
        finish(data);
      };
      x.onerror = function () { finish({ results: [] }); };
      x.send();
    };
  }

  // Menu items that only open CUB catalogs (Lampa has no switch for them).
  var CUB_MENU = ['relise', 'anime', 'feed', 'myperson', 'subscribes'];

  function dropCubMenu(root) {
    if (!root) return;
    var el = root.jquery ? root[0] : root;
    if (!el || !el.querySelectorAll) return;
    CUB_MENU.forEach(function (a) {
      var items = el.querySelectorAll('.menu__item[data-action="' + a + '"]');
      for (var i = 0; i < items.length; i++) items[i].parentNode.removeChild(items[i]);
    });
  }

  function cubOff(name) {
    var s = window.lampa_settings || {};
    return !!(s.disable_features && s.disable_features[name]);
  }

  /* ------------------------------------------------------------ remote OK = one action */

  // Android WebView turns the remote's OK (Enter) into an extra native click on whatever element
  // holds DOM focus (often a plugin logo or a hidden menu item). Lampa already acts on the Enter
  // key itself, so that second, keyboard-generated click is swallowed. Real mouse/touch clicks
  // are preceded by pointer events and pass through untouched.
  (function guardKeyboardClicks() {
    var lastEnter = 0;
    var lastPointer = 0;
    window.addEventListener('keydown', function (e) {
      if (e.keyCode === 13 || e.keyCode === 23) lastEnter = Date.now();
    }, true);
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (t) {
      window.addEventListener(t, function () { lastPointer = Date.now(); }, true);
    });
    window.addEventListener('click', function (e) {
      var now = Date.now();
      var tag = e.target && e.target.tagName;
      if (now - lastEnter < 700 && now - lastPointer > 700 && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
  })();

  /* ------------------------------------------------------------ turbo: early hooks */

  // Runs before app.min.js: Lampa pulls some optional modules from the CUB server on start.
  // In turbo mode (default) Shots and the Engineer debug module are not loaded at all.
  var BLOCKED = [/\/plugin\/shots\b/, /\/plugin\/engineer\b/];

  function turboOn() {
    var v = localStorage.getItem('neo_turbo');
    return v === null || v === 'true';
  }

  /* ------------------------------------------------------------ startup: work after the first screen */

  // Lampa starts the player libraries (hls.js, dash.js, qrcode) and two CUB service plugins while
  // it builds the first screen; they are needed only for playback. The patched app.min.js hands
  // them to neoDefer, which runs them once the first screen has its cards (at most 4 s later).
  (function deferQueue() {
    var queue = [];
    var done = false;
    function flush() {
      if (done) return;
      done = true;
      queue.splice(0).forEach(function (f) {
        try { f(); } catch (e) { console.error('NEO', 'deferred start failed', e); }
      });
    }
    window.neoDefer = function (f) {
      if (done) return f();
      queue.push(f);
      if (queue.length > 1) return;
      var started = Date.now();
      (function wait() {
        var shown = document.querySelector('.activity--active .card, .activity--active .empty');
        if (shown) setTimeout(flush, 400);
        else if (Date.now() - started > 4000) flush();
        else setTimeout(wait, 100);
      })();
    };
  })();

  // Plugin scripts are fetched only after Lampa's start-up checks. Their addresses from the
  // previous start are known, so the download starts with the page; Lampa then inserts the very
  // same <script> and the browser uses the response it already has (nothing runs twice).
  var PRELOAD_KEY = 'neo_boot_scripts';
  var bootScripts = [];

  (function preloadPlugins() {
    var list;
    try { list = JSON.parse(localStorage.getItem(PRELOAD_KEY) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list) || !turboOn()) return;
    list.slice(0, 12).forEach(function (src) {
      if (typeof src !== 'string' || !/^https?:\/\//.test(src)) return;
      var link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'script';
      link.href = src;
      document.head.appendChild(link);
    });
  })();

  function rememberBootScript(src) {
    if (window.appready || !/^https?:\/\//.test(src) || src.indexOf(location.origin + '/') === 0) return;
    if (bootScripts.indexOf(src) < 0) bootScripts.push(src);
  }

  function saveBootScripts() {
    try { localStorage.setItem(PRELOAD_KEY, JSON.stringify(bootScripts.slice(0, 12))); } catch (e) {}
  }

  function blockScript(node) {
    // only scripts loaded by an address: the saved copy of a plugin (app.min.js, neo_run) carries its code
    // inside and has no «src» attribute, it goes into the page untouched
    if (!node || node.tagName !== 'SCRIPT' || !node.getAttribute('src') || !turboOn()) return false;
    // Lampa adds "reset=<random>" to every plugin URL, so plugins are downloaded again on each
    // start. Without it the WebView's HTTP cache serves them instantly (and revalidates them).
    if (/[?&]reset=0\.\d+/.test(node.src)) {
      node.src = node.src.replace(/([?&])reset=0\.\d+&?/, '$1').replace(/[?&]$/, '');
    }
    for (var i = 0; i < BLOCKED.length; i++) {
      if (BLOCKED[i].test(node.src)) {
        // Report success so Lampa's loader continues as if the module were present.
        setTimeout(function () { if (node.onload) node.onload({ type: 'load', target: node }); }, 0);
        return true;
      }
    }
    rememberBootScript(node.src);
    return false;
  }

  (function hookScripts() {
    var append = Node.prototype.appendChild;
    var insert = Node.prototype.insertBefore;
    // an error in here must never keep a script out of the page
    function blocked(node) {
      try { return blockScript(node); } catch (e) { console.error('NEO', 'script hook', e); return false; }
    }
    Node.prototype.appendChild = function (child) {
      return blocked(child) ? child : append.call(this, child);
    };
    Node.prototype.insertBefore = function (child, ref) {
      return blocked(child) ? child : insert.call(this, child, ref);
    };
  })();

  /* ------------------------------------------------------------ early database open */

  // On a TV the first open of Lampa's IndexedDB cache costs ~0.3 s (the storage backend starts).
  // It is opened here, while the 2.6 MB of Lampa's code is still loading and compiling, so that
  // Lampa's own open later finds it ready. Same name and version as Lampa's Cache; nothing is
  // created here: a database that would need an upgrade is left to Lampa.
  (function warmDatabase() {
    try {
      var req = window.indexedDB && window.indexedDB.open('lampa_cache', 7);
      if (!req) return;
      req.onupgradeneeded = function (e) { try { e.target.transaction.abort(); } catch (x) {} };
      req.onsuccess = function (e) {
        var db = e.target.result;
        // Keep it open until Lampa has opened its own connection, then let it go.
        setTimeout(function () { try { db.close(); } catch (x) {} }, 15000);
      };
      req.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); };
    } catch (e) {}
  })();

  /* ------------------------------------------------------------ images through the Rust cache */

  // Lampa builds TMDB image URLs as "t/p/<size>/<file>". In LAMPA NEO they are served by the
  // native shell (disk cache + retries), which is much faster and survives flaky links.
  var IMG_RE = /^t\/p\/(w\d+|h\d+|original)\/+([A-Za-z0-9_\-]+\.(?:jpg|jpeg|png|webp|svg))$/;

  var ANDROID = /Android/i.test(navigator.userAgent);
  // iPhone / iPad (iPadOS reports itself as a Mac with touch). WKWebView serves the shell's
  // schemes as "neoimg://", not "http://neoimg.localhost", so images go direct there.
  var IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var failedImages = {};

  function hookImages() {
    var tmdb = Lampa.TMDB;
    if (!tmdb || tmdb.__neo) return;
    var original = tmdb.image;
    var broken = tmdb.broken;
    // Lampa reports every image that failed to load; remember it so the retry goes through the cache.
    tmdb.broken = function (src) {
      if (typeof src === 'string') failedImages[src.split('?')[0]] = true;
      return broken ? broken.apply(this, arguments) : undefined;
    };
    tmdb.image = function (url) {
      var direct = original.apply(this, arguments);
      var m = typeof url === 'string' && url.match(IMG_RE);
      if (!m || IOS || !window.__TAURI_INTERNALS__ || !on('neo_img_cache')) return direct;
      // Windows: always through the disk cache (fast WebView2 scheme handler).
      // Android: the WebView's own network stack is quicker, so the cache only rescues failed images.
      if (ANDROID && !failedImages[String(direct).split('?')[0]]) return direct;
      return 'http://neoimg.localhost/' + m[1] + '/' + m[2];
    };
    tmdb.__neo = true;
  }


  function field(name) {
    return Lampa.Storage.field(name);
  }

  function on(name) {
    var v = Lampa.Storage.get(name, true);
    return v === true || v === 'true';
  }

  /* ------------------------------------------------------------ appearance */

  function applyLook() {
    var body = document.body;
    var bg = field('neo_background') || 'dark';
    var icons = field('neo_icons') || 'neon';
    var accent = ACCENTS[field('neo_accent')] || ACCENTS.violet;

    body.className = body.className.replace(/\bneo-(bg|icons)--\S+/g, '').trim();
    body.classList.add('neo-bg--' + bg, 'neo-icons--' + icons);
    body.classList.toggle('neo-zoom', Lampa.Storage.get('neo_zoom', false) === true || Lampa.Storage.get('neo_zoom', false) === 'true');
    body.classList.toggle('neo-glass', on('neo_glass'));
    body.classList.toggle('neo-rating', on('neo_rating_colors'));
    body.classList.toggle('neo-labels', on('neo_full_labels'));
    body.classList.toggle('neo-turbo', on('neo_turbo'));

    var root = document.documentElement.style;
    root.setProperty('--neo-violet', accent[0]);
    root.setProperty('--neo-teal', accent[1]);
    root.setProperty('--neo-gloss', 'linear-gradient(135deg, ' + lighten(accent[0]) + ' 0%, ' + accent[0] + ' 45%, ' + accent[1] + ' 100%)');
    root.setProperty('--neo-accent-rgb', hexRgb(accent[0]));

    redecorateAll();
  }

  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(', ');
  }

  function lighten(hex) {
    var c = hexRgb(hex).split(', ').map(function (v) {
      return Math.round(+v + (255 - v) * 0.3);
    });
    return 'rgb(' + c.join(',') + ')';
  }

  /* ------------------------------------------------------------ cards */

  function releaseDate(data) {
    var d = data && (data.release_date || data.first_air_date);
    if (!d || !/^\d{4}-\d{2}-\d{2}/.test(d)) return null;
    return new Date(d.slice(0, 10) + 'T00:00:00');
  }

  /** 'new' (released within N days), 'soon' (not yet released) or ''. */
  function freshness(data) {
    var date = releaseDate(data);
    if (!date) return '';
    var age = Date.now() - date.getTime();
    if (age < 0) return 'soon';
    return age <= (parseInt(field('neo_new_days'), 10) || 45) * DAY ? 'new' : '';
  }

  function badgeHtml(kind) {
    return kind === 'soon' ? 'Скоро' : 'Новинка';
  }

  function decorateCard(card) {
    var view = card.querySelector('.card__view');
    if (!view) return;

    var old = view.querySelector('.neo-badge');
    var kind = on('neo_new_badge') ? freshness(card.card_data) : '';
    if (old && (!kind || old.getAttribute('data-kind') !== kind)) {
      old.remove();
      old = null;
    }
    if (kind && !old) {
      var b = document.createElement('div');
      b.className = 'neo-badge neo-badge--' + kind;
      b.setAttribute('data-kind', kind);
      b.textContent = badgeHtml(kind);
      view.appendChild(b);
    }

    var vote = card.querySelector('.card__vote');
    if (vote) rateClass(vote, parseFloat(vote.textContent));
  }

  function rateClass(el, value) {
    el.classList.remove('neo-rate--high', 'neo-rate--mid', 'neo-rate--low');
    if (isNaN(value) || value <= 0) return;
    el.classList.add(value >= 7.5 ? 'neo-rate--high' : value >= 6 ? 'neo-rate--mid' : 'neo-rate--low');
  }

  // Cards are decorated in small batches: the observer callback only raises a flag, and a
  // throttled pass walks the live collection skipping cards already handled. Interface plugins
  // that rebuild the DOM constantly (sliders, heroes) then cost next to nothing.
  var cards = null;
  var dirty = false;

  function decoratePass() {
    dirty = false;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.__neo === undefined && c.card_data !== undefined) {
        c.__neo = true;
        decorateCard(c);
      }
    }
  }

  function watchCards() {
    cards = document.getElementsByClassName('card');
    new MutationObserver(function () {
      if (dirty) return;
      dirty = true;
      setTimeout(decoratePass, 250);
    }).observe(document.body, { childList: true, subtree: true });
  }

  function redecorateAll() {
    if (!cards) return;
    for (var i = 0; i < cards.length; i++) decorateCard(cards[i]);
  }

  /* ------------------------------------------------------------ full card */

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  // A mistake here must never stop the film card (or the plugins that listen after Зоря).
  function onFull(e) {
    try { onFullSafe(e); } catch (err) { console.error('Зоря ТВ', 'card', err); }
  }

  function onFullSafe(e) {
    if (e.type !== 'complite' || !e.data || !e.data.movie) return;
    var movie = e.data.movie;
    var body = e.body && e.body[0] ? e.body[0] : null;
    if (!body) return;

    var head = body.querySelector('.full-start-new__head') || body.querySelector('.full-start__head');
    var kind = on('neo_new_badge') ? freshness(movie) : '';
    if (head && kind && !head.querySelector('.neo-full-badge')) {
      var badge = document.createElement('span');
      badge.className = 'neo-full-badge neo-badge--' + kind;
      badge.textContent = badgeHtml(kind);
      head.insertBefore(badge, head.firstChild);
    }

    addCardDownloadButton(body, movie);
    addResumeButton(body, movie);

    var rate = body.querySelector('.rate--tmdb > div');
    if (rate && on('neo_rating_colors')) rateClass(rate.parentNode, parseFloat(rate.textContent));

    if (on('neo_end_time') && movie.runtime && !movie.number_of_seasons) {
      var details = body.querySelector('.full-start-new__details') || body.querySelector('.full-start__details');
      if (details && !details.querySelector('.neo-endtime')) {
        var end = new Date(Date.now() + movie.runtime * 60000);
        var span = document.createElement('span');
        span.className = 'neo-endtime';
        span.textContent = 'Закончится в ' + pad(end.getHours()) + ':' + pad(end.getMinutes());
        details.appendChild(span);
      }
    }
  }

  /* ------------------------------------------------------------ «Продолжить»: straight to the player, last source */
  // When something starts playing, Зоря remembers the card, the playlist from the source and the episode.
  // On the card a «Продолжить» button then opens the player at once (next episode if this one is finished).
  // If the old link no longer answers, it opens the same source again (the button pressed last time).
  var RESUME_KEY = 'neo_resume';
  var RESUME_MAX = 40;

  function resumeAll() {
    var o = Lampa.Storage.get(RESUME_KEY, '{}');
    return o && typeof o === 'object' ? o : {};
  }

  function resumeSave(all) {
    var ids = Object.keys(all);
    if (ids.length > RESUME_MAX) {
      ids.sort(function (a, b) { return (all[a].t || 0) - (all[b].t || 0); });
      ids.slice(0, ids.length - RESUME_MAX).forEach(function (id) { delete all[id]; });
    }
    Lampa.Storage.set(RESUME_KEY, all);
  }

  function plainItem(i) {
    var o = { url: i.url, title: String(i.title || '').replace(/<[^>]*>/g, '').slice(0, 120) };
    if (i.timeline && i.timeline.hash) o.hash = i.timeline.hash;
    if (i.quality && typeof i.quality === 'object') {
      var q = {}, any = false;
      Object.keys(i.quality).forEach(function (k) { if (typeof i.quality[k] === 'string') { q[k] = i.quality[k]; any = true; } });
      if (any) o.quality = q;
    }
    if (Array.isArray(i.subtitles)) o.subtitles = i.subtitles.filter(function (s) { return s && typeof s.url === 'string'; }).slice(0, 20);
    if (i.season) o.season = i.season;
    if (i.episode) o.episode = i.episode;
    return o;
  }

  function rememberPlay(data) {
    try {
      if (!data || data.iptv || data.youtube || data.continue_play || typeof data.url !== 'string') return;
      var act = Lampa.Activity.active() || {};
      var card = data.card || act.movie || act.card;
      if (!card || !card.id) return;
      var list = [];
      try { list = Lampa.PlayerPlaylist.get() || []; } catch (e) {}
      var items = list.filter(function (i) { return i && typeof i.url === 'string'; }).slice(0, 300).map(plainItem);
      var idx = -1;
      items.forEach(function (x, n) { if (x.url === data.url) idx = n; });
      if (idx < 0) { items = [plainItem(data)]; idx = 0; } // playlist of another title
      var all = resumeAll();
      var old = all[card.id] || {};
      all[card.id] = { t: Date.now(), items: items, idx: idx, btn: old.btn || '', name: card.name || card.title || '' };
      resumeSave(all);
    } catch (e) { console.error('Зоря ТВ', 'resume', e); }
  }

  function rememberSourceButton(cardId, btn) {
    var cls = (btn.className || '').split(/\s+/).filter(function (c) {
      return c && c !== 'selector' && c !== 'focus' && c !== 'full-start__button' && c !== 'hide' && c !== 'neo-resume';
    });
    if (!cls.length || cls.indexOf('button--book') >= 0 || cls.indexOf('button--options') >= 0 ||
      cls.indexOf('button--subscribe') >= 0 || cls.indexOf('view--trailer') >= 0 || cls.indexOf('button--reaction') >= 0) return;
    var all = resumeAll();
    var rec = all[cardId] || { t: 0, items: [], idx: 0 };
    rec.btn = '.' + cls.join('.');
    all[cardId] = rec;
    resumeSave(all);
  }

  function resumePick(rec) {
    var i = Math.min(rec.idx || 0, rec.items.length - 1);
    var it = rec.items[i];
    if (it && it.hash && rec.items[i + 1]) {
      var v = Lampa.Timeline.view(it.hash);
      if (v && v.percent >= 90) i++;
    }
    return i;
  }

  function probeUrl(url, done) {
    var finished = false;
    var finish = function (ok) { if (!finished) { finished = true; done(ok); } };
    setTimeout(function () { finish(true); }, 3500); // slow answer: let the player try
    if (!/^https?:\/\//i.test(url) || !window.fetch) return finish(true);
    fetch(url, { method: 'GET', headers: { Range: 'bytes=0-0' }, cache: 'no-store' }).then(function (r) {
      finish(r.ok || r.status === 206);
    }).catch(function () {
      // no CORS on this host: only check that it answers at all
      fetch(url, { mode: 'no-cors', cache: 'no-store' }).then(function () { finish(true); }).catch(function () { finish(false); });
    });
  }

  function resumeFallback(body, rec) {
    var b = rec.btn ? body.querySelector(rec.btn) : null;
    if (!b) b = body.querySelector('.button--play');
    if (b) $(b).trigger('hover:enter');
  }

  function resumePlay(body, card, rec) {
    var i = resumePick(rec);
    var it = rec.items[i];
    if (!it) return resumeFallback(body, rec);
    Lampa.Loading.start(function () { Lampa.Loading.stop(); });
    probeUrl(it.url, function (ok) {
      Lampa.Loading.stop();
      if (!ok) {
        Lampa.Noty.show('Старая ссылка не отвечает — открываю источник');
        return resumeFallback(body, rec);
      }
      var list = rec.items.map(function (x) {
        var o = { url: x.url, title: x.title, card: card };
        if (x.quality) o.quality = x.quality;
        if (x.subtitles) o.subtitles = x.subtitles;
        if (x.season) o.season = x.season;
        if (x.episode) o.episode = x.episode;
        if (x.hash) o.timeline = Lampa.Timeline.view(x.hash);
        return o;
      });
      Lampa.Player.play(list[i]);
      Lampa.Player.playlist(list);
    });
  }

  function addResumeButton(body, movie) {
    if (!movie || !movie.id) return;
    var buttons = body.querySelector('.full-start-new__buttons') || body.querySelector('.full-start__buttons');
    if (!buttons) return;
    if (!buttons.__neoResumeWatch) {
      buttons.__neoResumeWatch = true;
      $(buttons).on('hover:enter', '.full-start__button', function () { rememberSourceButton(movie.id, this); });
    }
    var rec = resumeAll()[movie.id];
    if (!rec || !rec.items || !rec.items.length || buttons.querySelector('.neo-resume')) return;
    var i = resumePick(rec);
    var it = rec.items[i] || {};
    var label = it.season && it.episode ? 'S' + it.season + ' E' + it.episode : (rec.items.length > 1 ? it.title : '');
    var btn = document.createElement('div');
    btn.className = 'full-start__button selector neo-resume';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg><span></span>';
    btn.querySelector('span').textContent = 'Продолжить' + (label ? ' · ' + label : '');
    $(btn).on('hover:enter', function () { resumePlay(body, movie, resumeAll()[movie.id] || rec); });
    buttons.insertBefore(btn, buttons.firstChild);
  }

  function watchPlayerForResume() {
    if (!Lampa.Player || !Lampa.Player.listener) return;
    // sources set the playlist right after play(): read it a moment later
    var later = function (data) { setTimeout(function () { rememberPlay(data); }, 400); };
    Lampa.Player.listener.follow('start', later);
    Lampa.Player.listener.follow('external', later);
  }

  /* ------------------------------------------------------------ random movie */

  function openRandom() {
    var lang = Lampa.Storage.get('language', 'ru');
    var page = 1 + Math.floor(Math.random() * 25);
    var url = Lampa.TMDB.api('discover/movie?api_key=' + Lampa.TMDB.key() + '&language=' + lang +
      '&sort_by=popularity.desc&vote_count.gte=400&vote_average.gte=6.5&page=' + page);
    Lampa.Noty.show('Ищу фильм на вечер…');
    var network = new Lampa.Reguest();
    network.silent(url, function (json) {
      var list = (json && json.results || []).filter(function (m) { return m.poster_path; });
      if (!list.length) return Lampa.Noty.show('Не удалось подобрать фильм, попробуйте ещё раз');
      var movie = list[Math.floor(Math.random() * list.length)];
      Lampa.Activity.push({
        url: '',
        component: 'full',
        id: movie.id,
        method: 'movie',
        card: movie,
        source: 'tmdb'
      });
    }, function () {
      Lampa.Noty.show('Нет связи с TMDB, попробуйте позже');
    });
  }

  function addMenuItem() {
    var existing = document.querySelector('.menu__item[data-action="neo_random"]');
    if (!on('neo_random')) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    var list = document.querySelector('.menu .menu__list');
    if (!list) return;
    var item = $('<li class="menu__item selector" data-action="neo_random"><div class="menu__ico">' + ICON_RANDOM +
      '</div><div class="menu__text">Случайный фильм</div></li>');
    item.on('hover:enter', openRandom);
    $(list).append(item);
  }

  /* ------------------------------------------------------------ support the author */

  var SUPPORT_URL = 'https://send.monobank.ua/7svuxTzQsS';
  var ICON_HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';

  function openSupport() {
    var back = Lampa.Controller.enabled().name;
    var html = $('<div class="neo-support">' +
      '<div class="neo-support__by">При підтримці andrprod</div>' +
      '<img class="neo-support__qr" src="neo/support_qr.png" alt="QR">' +
      '<div class="neo-support__text">Наведіть камеру телефона на QR-код, щоб підтримати автора Зоря ТВ</div>' +
      '<div class="neo-support__url">' + SUPPORT_URL.replace('https://', '') + '</div>' +
      '<div class="simple-button selector neo-support__close">Закрити</div>' +
      '</div>');
    var close = function () { Lampa.Modal.close(); Lampa.Controller.toggle(back === 'modal' ? 'content' : back); };
    html.find('.neo-support__close').on('hover:enter', close);
    Lampa.Modal.open({ title: 'Підтримати автора', html: html, size: 'small', onBack: close });
  }

  function addSupportMenu() {
    if (document.querySelector('.menu__item[data-action="neo_support"]')) return;
    var settings = [].slice.call(document.querySelectorAll('.menu .menu__item[data-action="settings"]')).filter(function (el) { return el.offsetParent !== null; })[0]
      || document.querySelector('.menu .menu__item[data-action="settings"]');
    if (!settings) return;
    var item = $('<li class="menu__item selector" data-action="neo_support"><div class="menu__ico">' + ICON_HEART +
      '</div><div class="menu__text">Підтримати автора</div></li>');
    item.on('hover:enter', openSupport);
    $(settings).after(item);
  }

  /* ------------------------------------------------------------ sleep timer */

  var sleepTimer = null;

  /* ------------------------------------------------------------ external players */

  // Settings → Зоря ТВ → «Плеер»: the film plays in Lampa's own player or in a player installed
  // on the device (Just Player, Just+, DDD Player, VLC…). The list comes from Android itself.
  function installedPlayers() {
    if (!NN || !NN.playersList) return [];
    try { return JSON.parse(NN.playersList()) || []; } catch (e) { return []; }
  }

  // Only in the Android app (the site has no NeoNative): Lampa's own player, Just+, DDD,
  // or «Плеер Android» — Android asks which installed player to open each time.
  var PLAYER_PKGS = { 'com.justplus.player': 'Just+', 'com.brouken.player': 'Just Player', 'top.rootu.dddplayer': 'DDD Player' };

  // Just+ and DDD Player carried inside the Зоря APK (assets/players): installed with one tap.
  function bundledPlayers() {
    if (!NN || !NN.playersBundled) return [];
    try { return JSON.parse(NN.playersBundled()) || []; } catch (e) { return []; }
  }

  function playerInstalled(pkg) {
    return installedPlayers().some(function (p) { return p.pkg === pkg; });
  }

  // Opens Android's installer for a player inside Зоря. Returns false when this build does not carry it.
  function installPlayer(pkg) {
    if (!NN || !NN.playerInstall || bundledPlayers().indexOf(pkg) < 0) return false;
    var name = PLAYER_PKGS[pkg] || pkg;
    var r = NN.playerInstall(pkg);
    if (r === 'permission') Lampa.Noty.show('Разрешите Зоря ТВ устанавливать приложения — потом ' + name + ' установится сам');
    else if (r === 'ok') Lampa.Noty.show(name + ' уже в Зоре — нажмите «Установить»');
    return r === 'ok' || r === 'permission';
  }

  function playerChoices() {
    var have = {};
    installedPlayers().forEach(function (p) { have[p.pkg] = true; });
    var inside = bundledPlayers();
    var v = { inner: 'Встроенный (Lampa)' };
    // DDD Player built into Зоря ТВ itself: plays straight away, nothing to install
    var built = NN && NN.playersBuiltin ? NN.playersBuiltin() : '';
    if (built.indexOf('builtin.ddd') >= 0) v['builtin.ddd'] = 'DDD Player (встроен в Зорю)';
    // Just Player built in as well (open-source Just; Just+ itself is closed and installs from Зоря)
    if (built.indexOf('builtin.just') >= 0) v['builtin.just'] = 'Just Player (встроен в Зорю)';
    Object.keys(PLAYER_PKGS).forEach(function (pkg) {
      // the DDD app itself is offered only when it is installed: the built-in one covers the rest
      if (pkg === 'top.rootu.dddplayer' && v['builtin.ddd'] && !have[pkg]) return;
      if (pkg === 'com.brouken.player' && v['builtin.just'] && !have[pkg]) return;
      v[pkg] = PLAYER_PKGS[pkg] + (have[pkg] ? '' : inside.indexOf(pkg) >= 0 ? ' (установить из Зори)' : ' (не установлен)');
    });
    v['android.chooser'] = 'Плеер Android (выбрать самому)';
    var cur = Lampa.Storage.get('neo_player', 'inner');
    // a build without the built-in Just: keep such a choice on a built-in player
    if (cur === 'builtin.just' && !v['builtin.just'] && v['builtin.ddd']) { cur = 'builtin.ddd'; Lampa.Storage.set('neo_player', cur); }
    if (cur && !v[cur]) Lampa.Storage.set('neo_player', 'inner'); // a player that is no longer in the list
    return v;
  }

  // Torrents have a player of their own (Lampa's «player_torrent» lists only players of its own
  // Android app, which are not here): «Как для фильмов» follows «Тип плеера».
  function torrentPlayerChoices() {
    var v = { same: 'Как для фильмов' };
    var base = playerChoices();
    Object.keys(base).forEach(function (k) { v[k] = base[k]; });
    var cur = Lampa.Storage.get('neo_player_torrent', 'same');
    if (cur && !v[cur]) Lampa.Storage.set('neo_player_torrent', 'same');
    return v;
  }

  /* ---- films and episodes in other players (DDD and Just inside Зоря, MX, VLC…)
     The player gets the whole run of episodes, so it goes on to the next one by itself. A source
     that gives its links one at a time (the link is a function) cannot be handed over whole: there
     the player comes back at the end of an episode and Зоря opens the next one. On return the
     episodes that were watched and the place where it stopped are written down. */
  var extNow = null;   // what the player was given: {id, pkg, list, from, urls, at, began, data}
  var extQueue = null; // the list an episode started by extNext belongs to
  var extCount = 0;

  function extToPlay(u) {
    try { if (Lampa.Torserver && Lampa.Torserver.toPlayUrl) return Lampa.Torserver.toPlayUrl(u); } catch (e) {}
    return u;
  }

  // The link of an episode as the player can open it, or '' (not known yet, or not a plain video).
  function extUrl(item) {
    var u = item && item.url;
    if (typeof u !== 'string') return '';
    // the quality chosen in the settings, as Lampa does when it starts an episode itself
    if (item.quality && typeof item.quality === 'object' && Object.keys(item.quality).length > 1) {
      try { u = Lampa.Player.getUrlQuality(item.quality, false) || u; } catch (e) {}
    }
    if (!/^https?:\/\//i.test(u) || /(youtube\.com|youtu\.be)\//i.test(u)) return '';
    return extToPlay(u);
  }

  function extTitle(item) { return String(item && item.title || '').replace(/<[^>]*>/g, '').trim(); }

  function extFind(list, data) {
    var i, u = extUrl(data);
    for (i = 0; i < list.length; i++) if (list[i] === data) return i;
    for (i = 0; i < list.length; i++) if (list[i] && u && (list[i].url === data.url || extUrl(list[i]) === u)) return i;
    for (i = 0; i < list.length; i++) if (list[i] && data.episode && list[i].episode == data.episode && list[i].season == data.season) return i;
    return -1;
  }

  // Where to start: what is almost over starts anew (at its end the player would close at once).
  function extPosition(data) {
    var t = data.timeline;
    if (!t || !(t.time > 0) || t.percent >= 90 || Lampa.Storage.field('player_timecode') === 'again') return 0;
    return Math.round(t.time * 1000);
  }

  function extOpen(pkg, data, list) {
    var at = Array.isArray(list) ? extFind(list, data) : -1;
    if (at < 0) { list = [data]; at = 0; }
    var urls = [extToPlay(data.url)], names = [extTitle(data)], from = at, size = urls[0].length, i, u;
    if (Lampa.Storage.field('playlist_next')) {
      // Android passes at most about half a megabyte between programs: a long list is cut
      for (i = at + 1; i < list.length && i - at <= 80; i++) {
        u = extUrl(list[i]);
        if (!u || (size += u.length + 60) > 90000) break;
        urls.push(u); names.push(extTitle(list[i]));
      }
      for (i = at - 1; i >= 0 && at - i <= 30; i--) {
        u = extUrl(list[i]);
        if (!u || (size += u.length + 60) > 110000) break;
        urls.unshift(u); names.unshift(extTitle(list[i])); from = i;
      }
    }
    extNow = { id: 'p' + (++extCount) + '.' + Date.now(), pkg: pkg, list: list, from: from, at: at, urls: urls, began: Date.now(), data: data };
    var ok = false;
    try {
      if (NN.playExternal2) ok = NN.playExternal2(pkg, JSON.stringify({ id: extNow.id, url: urls[at - from], title: names[at - from], position: extPosition(data), urls: urls, names: names }));
      else ok = NN.playExternal(pkg, urls[at - from], names[at - from], extPosition(data));
    } catch (e) {}
    if (!ok) extFailed(extNow);
  }

  // The player did not open: this video plays in Lampa's own player.
  function extFailed(s) {
    extNow = null;
    Lampa.Noty.show('Не удалось открыть ' + (s.pkg === 'builtin.just' ? 'Just Player' : s.pkg === 'builtin.ddd' ? 'DDD' : 'выбранный плеер') + ' — играет встроенный');
    s.data.launch_player = 'inner';
    Lampa.Player.play(s.data);
    if (s.list.length > 1) Lampa.Player.playlist(s.list);
  }

  function extMark(item, time, duration, done) {
    var t = item && item.timeline;
    if (!t) return;
    var d = Math.round(duration || t.duration || 0);
    if (!done && (!d || !(time > 0))) return;
    t.duration = d;
    t.time = done ? d : Math.min(d, Math.round(time));
    t.percent = done ? 100 : Math.min(100, Math.round(t.time / d * 100));
    try {
      if (typeof t.handler === 'function') t.handler(t.percent, t.time, t.duration);
      else if (t.hash) Lampa.Timeline.update(t);
    } catch (e) {}
    // TorrServer keeps the place as well (when that is switched on in its settings)
    try { if (item.torrent_hash && typeof item.viewed === 'function') item.viewed(t.time); } catch (e) {}
  }

  function extNext(list, i) {
    var item = list[i], waiting = false, timer = null;
    var go = function () {
      if (typeof item.url !== 'string' || !item.url) return; // no link: the source has said so itself
      item.continue_play = true;
      extQueue = list;
      try { Lampa.Player.play(item); } finally { extQueue = null; }
      Lampa.Player.playlist(list);
      try { if (typeof item.callback === 'function') item.callback(); } catch (e) {}
    };
    if (!item) return;
    if (typeof item.url !== 'function') return go();
    var stop = function () { if (!waiting) return false; waiting = false; clearTimeout(timer); Lampa.Loading.stop(); return true; };
    waiting = true;
    Lampa.Loading.start(stop, 'Следующая серия…'); // «Назад» cancels
    timer = setTimeout(function () { if (stop()) Lampa.Noty.show('Источник не ответил: следующая серия не открылась'); }, 30000);
    try { item.url(function () { if (stop()) go(); }); } catch (e) { stop(); }
  }

  // Called by the Android side when the player was closed: {id, url, position, duration (ms), end}.
  window.neoPlayerResult = function (raw) {
    var r, s = extNow, i;
    try { r = JSON.parse(raw); } catch (e) { return; }
    if (!s || !r || r.id !== s.id) return; // the page was started over meanwhile
    if (r.end === 'error') return extFailed(s);
    extNow = null;
    var pos = (r.position || 0) / 1000, dur = (r.duration || 0) / 1000;
    var done = r.end === 'completion' || (!r.end && dur > 60 && pos >= dur - 10);
    // over at once: the link did not play, going on would only run through the whole list
    if (done && Date.now() - s.began < 5000) return;
    if (!done && !(pos > 0)) return;
    var n = r.url ? s.urls.indexOf(r.url) : -1;
    if (n < 0) {
      // said that it was over: a player that goes through the list ends by itself after the last one
      if (r.end === 'completion') n = s.urls.length - 1;
      else if (!r.url || s.urls.length === 1) n = s.at - s.from; // no list there (VLC): what it was started with
      else return;
    }
    var now = s.from + n;
    for (i = s.at; i < now; i++) extMark(i === s.at ? s.data : s.list[i], 0, 0, true);
    for (i = s.at + 1; i <= now; i++) { try { if (typeof s.list[i].callback === 'function') s.list[i].callback(); } catch (e) {} }
    extMark(now === s.at ? s.data : s.list[now], pos, dur, done);
    if (done && Lampa.Storage.field('playlist_next') && now + 1 < s.list.length) extNext(s.list, now + 1);
  };

  window.neoExternalPlayer = function (data, need) {
    var pkg = Lampa.Storage.get('neo_player', 'inner');
    if (need === 'torrent') {
      var tp = Lampa.Storage.get('neo_player_torrent', 'same');
      if (tp && tp !== 'same') pkg = tp;
    }
    if (!pkg || pkg === 'inner' || !NN || !NN.playExternal || !data || typeof data.url !== 'string') return false;
    // DDD and Just built into Зоря are always there
    if (pkg !== 'builtin.ddd' && pkg !== 'builtin.just') {
      // The chosen player is not on this device (or none at all for «Плеер Android»): play in Lampa's own player.
      var have = installedPlayers();
      if (pkg === 'android.chooser' ? !have.length : !have.some(function (p) { return p.pkg === pkg; })) {
        // Just+ / DDD inside Зоря: offer the install, this film plays in Lampa's own player meanwhile
        if (!installPlayer(pkg)) Lampa.Noty.show('Выбранного плеера нет на устройстве — играет встроенный');
        return false;
      }
    }
    var list = data.playlist && data.playlist.length ? data.playlist : extQueue;
    // many sources give the episode list right after play(): open the player a moment later
    setTimeout(function () {
      if (!list) { try { list = Lampa.PlayerPlaylist.get(); } catch (e) {} }
      extOpen(pkg, data, list);
    }, 0);
    return true;
  };

  function armSleep() {
    clearTimeout(sleepTimer);
    sleepTimer = null;
    var minutes = parseInt(field('neo_sleep'), 10) || 0;
    if (!minutes) return;
    sleepTimer = setTimeout(function () {
      document.querySelectorAll('video').forEach(function (v) {
        try { v.pause(); } catch (e) {}
      });
      try { if (Lampa.Player.opened()) Lampa.Player.close(); } catch (e) {}
      Lampa.Noty.show('Таймер сна: воспроизведение остановлено');
      Lampa.Storage.set('neo_sleep', '0');
    }, minutes * 60000);
    Lampa.Noty.show('Таймер сна: остановлю через ' + minutes + ' мин');
  }



  /* ------------------------------------------------------------ Neo Exit */

  // Lampa can close itself only on TV platforms it knows (Tizen, webOS, its own Android app...).
  // In LAMPA NEO the native shell does it: Android finishes the activity, desktop exits the process.
  window.neoNativeExit = function () {
    try {
      if (window.NeoNative && typeof window.NeoNative.exit === 'function') { window.NeoNative.exit(); return true; }
      // iOS apps are not closed by themselves: the system does it.
      if (window.__TAURI_INTERNALS__ && !IOS) {
        // Desktop: the shell exits on this request (see lib.rs, "/__neo/exit").
        var x = new XMLHttpRequest();
        x.open('GET', 'http://neoimg.localhost/__neo/exit', true);
        x.send();
        return true;
      }
    } catch (e) {}
    return false;
  };

  var exitOpen = false;

  // «Остаться» / «Выйти». Returns true when the dialog is shown.
  window.neoExitAsk = function () {
    if (!window.Lampa || !Lampa.Select || exitOpen) return !!exitOpen;
    var back = Lampa.Controller.enabled().name;
    exitOpen = true;
    Lampa.Select.show({
      title: 'Выйти из Зоря ТВ?',
      items: [{ title: 'Остаться' }, { title: 'Выйти', neo_exit: true }],
      onSelect: function (a) {
        exitOpen = false;
        Lampa.Controller.toggle(back);
        if (a.neo_exit) window.neoNativeExit();
      },
      onBack: function () {
        exitOpen = false;
        Lampa.Controller.toggle(back);
      }
    });
    return true;
  };

  // A launch from the TV's icon while Зоря is still in memory (after «Выйти» or the Home button)
  // is a real start, not a return to where it was left: every window and screen is closed, the
  // start page is built anew and its lists are requested again, behind the same splash as a
  // first start. Only Android's WebView start and the reading of the scripts are skipped.
  window.zoryaFreshStart = function () {
    if (!window.Lampa || !Lampa.Activity || !Lampa.Activity.all) return false;
    try { if (Lampa.Player && Lampa.Player.opened && Lampa.Player.opened()) Lampa.Player.close(); } catch (e) {}
    try { if (Lampa.Select && Lampa.Select.close) Lampa.Select.close(); } catch (e) {}
    try { if (Lampa.Modal && Lampa.Modal.close) Lampa.Modal.close(); } catch (e) {}
    exitOpen = false;
    document.body.classList.remove('settings--open', 'selectbox--open');
    var tpl = window.__neoBootTpl;
    var boot = null;
    if (tpl && !document.getElementById('neo-boot')) {
      boot = tpl.cloneNode(true);
      document.body.appendChild(boot);
    }
    var list = Lampa.Activity.all();
    list.slice().forEach(function (item) {
      try {
        if (item.activity) item.activity.destroy();
        Lampa.Listener.send('activity', { component: item.component, type: 'destroy', object: item });
      } catch (e) {}
    });
    list.length = 0;
    Lampa.Activity.last();
    if (!boot) return true;
    var started = Date.now();
    var timer = setInterval(function () {
      var act = document.querySelector('.activity--active');
      var done = act && !/activity--load/.test(act.className) && act.querySelector('.card, .full-start, .empty');
      if (done || Date.now() - started > 8000) {
        clearInterval(timer);
        boot.classList.add('nb-hide');
        setTimeout(function () { if (boot.parentNode) boot.parentNode.removeChild(boot); }, 450);
      }
    }, 60);
    return true;
  };

  // Lampa's own exit question (shown on back at its first screen) gets the same two clear buttons.
  function hookExitDialog() {
    var select = Lampa.Select;
    if (!select || select.__neoExit) return;
    var show = select.show;
    select.show = function (params) {
      try {
        if (params && params.title === Lampa.Lang.translate('title_out') && params.items && params.items.length === 2) {
          var out = params.items.filter(function (i) { return i.out; })[0];
          var stay = params.items.filter(function (i) { return !i.out; })[0];
          if (out && stay) {
            out.title = 'Выйти';
            stay.title = 'Остаться';
            params.items = [stay, out];
            // On Android LAMPA NEO closes itself through the app (NeoNative); elsewhere Lampa's own
            // exit runs as before.
            var pick = params.onSelect;
            params.onSelect = function (a) {
              if (a && a.out && window.NeoNative && typeof window.NeoNative.exit === 'function') {
                // Select.close() also runs onBack, which gives the remote back to the screen.
                try {
                  if (select.opened && select.opened()) select.close();
                  else if (params.onBack) params.onBack();
                } catch (e) {}
                window.neoNativeExit();
                return;
              }
              return pick.apply(this, arguments);
            };
          }
        }
      } catch (e) {}
      return show.apply(this, arguments);
    };
    select.__neoExit = true;
  }

  /* ------------------------------------------------------------ quick NEO menu (head button) */

  var CHOICES = {
    neo_icons: ['Стиль иконок', { neon: 'Неон', color: 'Цветные плитки', gradient: 'Градиент', mono: 'Минимал', original: 'Как в Lampa' }],
    neo_accent: ['Цвет акцента', null],
    neo_background: ['Фон', { dark: 'Тёмный Зоря', black: 'Чёрный (AMOLED)', original: 'Как в Lampa' }]
  };

  function choiceValues(name) {
    if (name !== 'neo_accent') return CHOICES[name][1];
    var v = {};
    Object.keys(ACCENTS).forEach(function (k) { v[k] = ACCENTS[k][2]; });
    return v;
  }

  function openQuick(back) {
    var items = Object.keys(CHOICES).map(function (name) {
      return { title: CHOICES[name][0], subtitle: choiceValues(name)[field(name)] || '', neo: name };
    });
    items.push({ title: 'Все настройки Зоря ТВ', neo: 'settings' });
    items.push({ title: 'Выйти из приложения', neo: 'exit' });
    Lampa.Select.show({
      title: 'Зоря ТВ',
      items: items,
      onSelect: function (a) {
        if (a.neo === 'exit') {
          if (!window.neoNativeExit()) Lampa.Controller.toggle(back);
          return;
        }
        if (a.neo === 'settings') {
          Lampa.Controller.toggle('settings');
          setTimeout(function () { Lampa.Settings.create('neo'); }, 50);
          return;
        }
        var values = choiceValues(a.neo);
        Lampa.Select.show({
          title: CHOICES[a.neo][0],
          items: Object.keys(values).map(function (k) {
            return { title: values[k], value: k, selected: String(field(a.neo)) === k };
          }),
          onSelect: function (b) {
            Lampa.Storage.set(a.neo, b.value);
            applyLook();
            openQuick(back);
          },
          onBack: function () { openQuick(back); }
        });
      },
      onBack: function () { Lampa.Controller.toggle(back); }
    });
  }

  function addHeadButton() {
    if (document.querySelector('.neo-head-btn')) return;
    var actions = document.querySelector('.head .head__actions');
    if (!actions) return;
    var btn = $('<div class="head__action selector neo-head-btn">' + ICON_NEO + '</div>');
    btn.on('hover:enter', function () {
      openQuick(Lampa.Controller.enabled().name);
    });
    $(actions).prepend(btn);
  }

  /* ------------------------------------------------------------ turbo settings */

  function applyTurbo() {
    var turbo = on('neo_turbo');
    document.body.classList.toggle('neo-turbo', turbo);
    if (turbo && !Lampa.Storage.get('neo_turbo_applied', false)) {
      // The blurred canvas background is the heaviest part of Lampa's rendering on TV boxes.
      Lampa.Storage.set('background', false);
      Lampa.Storage.set('neo_turbo_applied', true);
    }
    if (!turbo && Lampa.Storage.get('neo_turbo_applied', false)) {
      Lampa.Storage.set('background', true);
      Lampa.Storage.set('neo_turbo_applied', false);
    }
  }

  /* ------------------------------------------------------------ smart recommendations */

  // «Для вас» on the main screen: TMDB recommendations for what the user watched and liked
  // lately. A film suggested by several of them ranks higher, fresher history weighs more,
  // and anything already watched, bookmarked or thrown out is never suggested.
  var RECS_KEY = 'neo_recs_v1';
  var RECS_LIFE = 6 * 3600 * 1000;

  function favList(type) {
    try { return Lampa.Favorite.get({ type: type }) || []; } catch (e) { return []; }
  }

  function mediaOf(card) {
    if (card.media_type === 'tv' || card.method === 'tv' || card.first_air_date || card.number_of_seasons) return 'tv';
    if (card.media_type === 'movie' || card.release_date) return 'movie';
    return card.name && !card.title ? 'tv' : 'movie';
  }

  function recSeeds() {
    var seeds = [];
    var seen = {};
    var put = function (card, weight) {
      if (!card || !card.id || card.source && card.source !== 'tmdb') return;
      var key = mediaOf(card) + card.id;
      if (seen[key]) return;
      seen[key] = true;
      seeds.push({ id: card.id, media: mediaOf(card), weight: weight });
    };
    favList('like').slice(0, 4).forEach(function (c) { put(c, 3); });
    favList('history').slice(0, 8).forEach(function (c, i) { put(c, 2.5 - i * 0.2); });
    favList('book').slice(0, 3).forEach(function (c) { put(c, 1.5); });
    return seeds.slice(0, 10);
  }

  function recExcluded() {
    var out = {};
    ['history', 'viewed', 'thrown', 'book', 'like', 'wath', 'look', 'scheduled', 'continued'].forEach(function (t) {
      favList(t).forEach(function (c) { if (c && c.id) out[mediaOf(c) + c.id] = true; });
    });
    return out;
  }

  function buildRecs(seeds, done) {
    var tmdb = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb;
    if (!tmdb || !tmdb.get || !seeds.length) return done([]);
    var score = {};
    var cards = {};
    var left = seeds.length;
    var finish = function () {
      if (--left) return;
      var ex = recExcluded();
      var list = Object.keys(score).filter(function (k) { return !ex[k]; }).sort(function (a, b) { return score[b] - score[a]; });
      done(list.slice(0, 24).map(function (k) { return cards[k]; }));
    };
    seeds.forEach(function (seed) {
      tmdb.get(seed.media + '/' + seed.id + '/recommendations', {}, function (json) {
        (json && json.results || []).forEach(function (item, pos) {
          if (!item || !item.id || item.adult) return;
          if ((item.vote_count || 0) < 30) return;
          item.media_type = item.media_type || seed.media;
          var key = mediaOf(item) + item.id;
          cards[key] = item;
          score[key] = (score[key] || 0) + seed.weight * (1 - pos / 40) + (item.vote_average || 0) / 20;
        });
        finish();
      }, finish, { life: 60 * 24 * 2 });
    });
  }

  function addRecommendations() {
    if (!Lampa.ContentRows || !Lampa.ContentRows.add) return;
    Lampa.ContentRows.add({
      name: 'neo_for_you',
      title: 'Для вас',
      index: 2,
      screen: ['main'],
      call: function () {
        if (!on('neo_recs')) return;
        var seeds = recSeeds();
        if (!seeds.length) return;
        var sig = seeds.map(function (s) { return s.media + s.id; }).join(',');
        return function (call) {
          var saved = Lampa.Storage.get(RECS_KEY, '{}') || {};
          var ex = recExcluded();
          var show = function (results) {
            results = (results || []).filter(function (c) { return c && !ex[mediaOf(c) + c.id]; });
            if (results.length < 5) return call();
            call({ title: 'Для вас', results: results.slice(0, 20), source: 'tmdb' });
          };
          if (saved.sig === sig && Date.now() - saved.time < RECS_LIFE && saved.results) return show(saved.results);
          buildRecs(seeds, function (results) {
            if (results.length) Lampa.Storage.set(RECS_KEY, { sig: sig, time: Date.now(), results: results });
            show(results);
          });
        };
      }
    });
  }

  /* ------------------------------------------------------------ downloads (offline viewing) */

  // Android only (NeoNative): films and episodes are saved to the device to watch without
  // internet, during power cuts too. Started from the player («Скачать»), from a torrent file
  // (long press) or for a whole torrent; listed in «Загрузки» in the menu.
  // The Android bridge can appear a moment after this script runs: looked up again when used.
  var NN = window.NeoNative;
  var canDownload = false;

  /* ------------------------------------------------------------ voice input (Android) */

  // Android's WebView has no speech recognition (no webkitSpeechRecognition), so Lampa's keyboard
  // showed no microphone and the search stayed silent on TV boxes. In the Android app the same
  // API is given to Lampa, backed by Android itself (NeoNative.voiceStart: Google's voice screen,
  // or Android's recognition service). Lampa's own keyboard code stays as it is.
  (function voiceBridge() {
    // Android only; the bridge itself is looked up when the microphone is pressed (it may come a moment later)
    if (!/Android/i.test(navigator.userAgent)) return;
    // Inside the Зоря app the bridge always replaces the browser's own recognition: some Android
    // WebViews have a webkitSpeechRecognition that exists but never answers (nothing happened on
    // the microphone). Elsewhere (the site in Chrome) the browser's own one is kept when it is there.
    var inApp = !!(window.NeoNative || window.__TAURI_INTERNALS__ || location.hostname === 'tauri.localhost' ||
      /; wv\)/.test(navigator.userAgent));
    if (!inApp && (window.SpeechRecognition || window.webkitSpeechRecognition)) return;
    var active = null, stopTimer = null;
    function noty(t) { try { if (window.Lampa && Lampa.Noty) Lampa.Noty.show(t); } catch (e) {} }
    function mode() { try { return Lampa.Storage.get('neo_voice', 'auto') === 'offline' ? 'offline' : 'auto'; } catch (e) { return 'auto'; } }
    function lang() { try { return String(Lampa.Storage.get('language', 'ru') || 'ru'); } catch (e) { return 'ru'; } }
    // tells Android the settings, also for the microphone button on the remote
    window.neoVoiceConfig = function () {
      var n = window.NeoNative;
      try { if (n && n.voiceConfig) n.voiceConfig(mode(), lang()); } catch (e) {}
    };
    function Rec() { this.lang = ''; this.continuous = false; this.record = false; this._l = {}; }
    Rec.prototype.addEventListener = function (t, f) { (this._l[t] = this._l[t] || []).push(f); };
    Rec.prototype.removeEventListener = function (t, f) { this._l[t] = (this._l[t] || []).filter(function (g) { return g !== f; }); };
    Rec.prototype._emit = function (t, e) {
      e = e || {};
      (this._l[t] || []).slice().forEach(function (f) { try { f(e); } catch (x) {} });
      if (typeof this['on' + t] === 'function') { try { this['on' + t](e); } catch (x) {} }
    };
    Rec.prototype.start = function () {
      var n = window.NeoNative;
      var r = 'none';
      try {
        if (n && n.voiceStart2) r = String(n.voiceStart2(String(this.lang || lang()), mode()));
        else if (n && n.voiceStart) r = String(n.voiceStart(String(this.lang || '')));
      } catch (e) { r = 'none'; }
      if (r !== 'ok') { noty('Голосовой ввод здесь недоступен. Наберите название с клавиатуры'); return; }
      if (active && active !== this) active._emit('end');
      active = this;
      this._emit('start');
    };
    // pressed again while listening: Android stops and gives back what it heard
    Rec.prototype.stop = function () {
      if (active !== this) return;
      var n = window.NeoNative, self = this;
      try { if (n && n.voiceStop) n.voiceStop(); } catch (e) {}
      clearTimeout(stopTimer);
      stopTimer = setTimeout(function () { if (active === self) { active = null; self._emit('end'); } }, 4000);
    };
    Rec.prototype.abort = Rec.prototype.stop;

    var MESSAGES = {
      'unavailable': 'Голосовой поиск Google на этом устройстве не отвечает. Включите «Голосовой ввод: встроенный» в настройках Зоря ТВ',
      'no-speech': 'Не удалось разобрать речь — попробуйте ещё раз, ближе к микрофону',
      'silent-mic': 'Микрофон молчит: Android не передаёт звук. На пульте зажмите кнопку микрофона и говорите, пока она нажата, или подключите другой микрофон',
      'no-mic': 'Не удалось включить микрофон: его нет или он занят другим приложением',
      'download-failed': 'Не удалось скачать голосовой модуль. Проверьте интернет и попробуйте ещё раз',
      'no-space': 'Не хватает места для голосового модуля (нужно около 300 МБ)',
      'error': 'Голосовой ввод не сработал — попробуйте ещё раз'
    };
    function explain(err) { if (err && err !== 'cancel' && err !== 'not-allowed') noty(MESSAGES[err] || MESSAGES.error); }

    // Android → page: progress of Зоря's own recognition
    window.neoVoiceEvent = function (name, value) {
      if (name === 'download') noty('Загружаю голосовой модуль (один раз): ' + (value | 0) + '%');
      else if (name === 'prepare') noty('Готовлю распознавание речи…');
      else if (name === 'listen') noty('Говорите…');
    };
    // Android → page: the words heard (or null with the reason)
    window.neoVoiceResult = function (text, err) {
      var r = active;
      active = null;
      clearTimeout(stopTimer);
      if (r) {
        if (text) r._emit('result', { resultIndex: 0, results: [[{ transcript: String(text), confidence: 1 }]] });
        else if (err && err !== 'cancel') r._emit('error', { error: err === 'not-allowed' ? 'not-allowed' : 'no-speech' });
        r._emit('end');
      } else if (text) window.neoVoiceKeyResult(text, '');
      if (!text) explain(err);
    };
    // the microphone button on the remote: what was said is searched
    window.neoVoiceKeyResult = function (text, err) {
      if (!text) { explain(err); return; }
      try {
        if (document.body.classList.contains('search--open') && Lampa.Controller.enabled().name === 'search') Lampa.Controller.back();
        Lampa.Search.open({ input: String(text) });
      } catch (e) {}
    };
    ['SpeechRecognition', 'webkitSpeechRecognition'].forEach(function (k) {
      try { Object.defineProperty(window, k, { value: Rec, writable: true, configurable: true }); } catch (e) { try { window[k] = Rec; } catch (e2) {} }
    });
  })();

  // Downloads: the Android app's bridge, or on the computer (Windows) the app's small server on
  // 127.0.0.1 (window.__neoDlBase), which answers like the bridge. Phones, tablets and computers
  // only: on TVs and TV boxes there are no downloads.
  var DL = null;
  var isTv = null;
  function desktopDl() {
    var base = window.__neoDlBase;
    if (!base || !/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+\/$/.test(base)) return null;
    if (desktopDl.obj) return desktopDl.obj;
    function req(method, path, body) {
      try {
        var x = new XMLHttpRequest();
        x.open(method, base + path, false);
        if (body) x.setRequestHeader('Content-Type', 'text/plain');
        x.send(body || null);
        return x.status === 200 ? x.responseText : '';
      } catch (e) { return ''; }
    }
    var q = function (id) { return '?id=' + encodeURIComponent(id); };
    desktopDl.obj = {
      dlAdd: function (json) { return req('POST', 'add', json); },
      dlList: function () { return req('GET', 'list') || '[]'; },
      dlRemove: function (id) { req('GET', 'remove' + q(id)); },
      dlPause: function (id) { req('GET', 'pause' + q(id)); },
      dlResume: function (id) { req('GET', 'resume' + q(id)); },
      dlFree: function () { return req('GET', 'free') || '0'; },
      dlOpen: function (id) { return req('GET', 'open' + q(id)) === '1'; },
      dlPlayUrl: function (id) {
        var d = null;
        try { d = JSON.parse(req('GET', 'list') || '[]').filter(function (x) { return x.id === id; })[0]; } catch (e) {}
        return d ? base + 'file/' + id + '.' + (d.ext || 'mp4') : '';
      }
    };
    return desktopDl.obj;
  }

  function refreshNN() {
    NN = window.NeoNative;
    DL = NN && NN.dlAdd ? NN : desktopDl();
    if (isTv === null && NN) { try { isTv = NN.isTv ? !!NN.isTv() : null; } catch (e) {} }
    var want = Lampa.Storage.get('neo_downloads', true);
    canDownload = !!DL && isTv !== true && want !== false && want !== 'false';
    return canDownload;
  }
  var ICON_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>';

  function gb(bytes) {
    if (!bytes || bytes < 0) return '0 МБ';
    return bytes > 1073741824 ? (bytes / 1073741824).toFixed(1).replace('.', ',') + ' ГБ' : Math.round(bytes / 1048576) + ' МБ';
  }

  function dlItems() {
    try { return JSON.parse(DL.dlList()) || []; } catch (e) { return []; }
  }

  function cleanCard(card) {
    if (!card || !card.id) return {};
    var out = {};
    ['id', 'title', 'name', 'original_title', 'original_name', 'poster_path', 'backdrop_path', 'release_date', 'first_air_date', 'vote_average', 'source'].forEach(function (k) {
      if (card[k] !== undefined) out[k] = card[k];
    });
    return out;
  }

  function startDownload(url, title, subtitle, card) {
    if (!canDownload) return Lampa.Noty.show('Загрузка доступна в приложении Зоря ТВ на телефоне, планшете и компьютере');
    if (!url || !/^https?:/i.test(url)) return Lampa.Noty.show('Это видео нельзя скачать: нет прямой ссылки');
    if (/\.m3u8(\?|$)|\/hls\/|\.mpd(\?|$)/i.test(url)) return Lampa.Noty.show('Это потоковое видео (HLS), его нельзя сохранить файлом. Выберите другой источник, MP4 или торрент');
    url = url.replace('&preload', '&play');
    var id = DL.dlAdd(JSON.stringify({ url: url, title: title || 'Видео', subtitle: subtitle || '', card: cleanCard(card) }));
    if (!id) return Lampa.Noty.show('Не удалось начать загрузку');
    Lampa.Noty.show('Ваша Зоря завантажує «' + (title || 'видео') + '». Смотрите в «Загрузках», даже без интернета');
  }

  function statusText(d) {
    var have = d.local || d.done || 0;
    var pct = d.size ? Math.min(100, Math.floor(have * 100 / d.size)) : 0;
    if (d.status === 'done') return 'Готово · ' + gb(d.size || have);
    if (d.status === 'paused') return 'Пауза · ' + pct + '% из ' + gb(d.size);
    if (d.status === 'error') return 'Ошибка: ' + (d.error || 'нет связи') + ' · ' + pct + '%';
    if (d.status === 'queued') return 'В очереди' + (have ? ' · ' + pct + '%' : '');
    return 'Загружается · ' + pct + '% из ' + (d.size ? gb(d.size) : '…');
  }

  function playDownload(d) {
    var url = DL.dlPlayUrl(d.id);
    if (!url) return Lampa.Noty.show('Файл не найден');
    Lampa.Player.play({ url: url, title: d.title + (d.subtitle ? ' · ' + d.subtitle : ''), card: d.card && d.card.id ? d.card : undefined });
    Lampa.Player.playlist([{ url: url, title: d.title }]);
  }

  // Where «Назад» returns: remembered once, when the list is opened from the menu or a page —
  // reopening it from its own submenu must not remember the closed list itself (that froze the remote).
  var dlBack = 'content';
  function openDownloads(fromSelf) {
    var now = Lampa.Controller.enabled().name;
    if (fromSelf !== true && now !== 'select') dlBack = now;
    var back = dlBack;
    var list = dlItems().sort(function (a, b) { return (b.added || 0) - (a.added || 0); });
    var free = parseInt(DL.dlFree(), 10);
    var items = list.map(function (d) {
      return { title: d.title + (d.subtitle ? ' · ' + d.subtitle : ''), subtitle: statusText(d), d: d };
    });
    if (!items.length) items.push({ title: 'Пока ничего не скачано', subtitle: 'В плеере нажмите ⤓ «Скачать» или долгим нажатием на файл торрента — «Скачать»', empty: true });
    Lampa.Select.show({
      title: 'Загрузки' + (free > 0 ? ' · свободно ' + gb(free) : ''),
      items: items,
      onBack: function () { Lampa.Controller.toggle(back); },
      onSelect: function (a) {
        if (a.empty) return Lampa.Controller.toggle(back);
        downloadActions(a.d, back);
      }
    });
  }

  function downloadActions(d, back) {
    var acts = [];
    var have = d.local || 0;
    if (d.status === 'done' || have > 20 * 1048576) acts.push({ title: d.status === 'done' ? 'Смотреть' : 'Смотреть скачанную часть', play: true });
    if (d.status === 'done') acts.push({ title: 'Открыть в другом плеере', ext: true });
    if (d.status === 'running' || d.status === 'queued') acts.push({ title: 'Пауза', pause: true });
    if (d.status === 'paused' || d.status === 'error') acts.push({ title: 'Продолжить загрузку', resume: true });
    acts.push({ title: 'Удалить с устройства', remove: true });
    Lampa.Select.show({
      title: d.title,
      items: acts,
      onBack: function () { openDownloads(true); },
      onSelect: function (a) {
        if (a.play) { Lampa.Controller.toggle(back); return playDownload(d); }
        if (a.ext) { DL.dlOpen(d.id); return Lampa.Controller.toggle(back); }
        if (a.pause) DL.dlPause(d.id);
        if (a.resume) DL.dlResume(d.id);
        if (a.remove) DL.dlRemove(d.id);
        setTimeout(function () { openDownloads(true); }, 200);
      }
    });
  }

  function addDownloadsMenu() {
    refreshNN();
    if (!canDownload) return;
    addLongPressDownload();
    var shown = function (el) { return el && el.offsetParent !== null; };
    // plugins can keep hidden copies of the menu: the item goes into the one on screen
    var lists = [].slice.call(document.querySelectorAll('.menu .menu__list')).filter(shown);
    var list = lists[0];
    if (!list) return;
    var menu = list.closest('.menu') || list.parentNode;
    if (menu.querySelector('.menu__item[data-action="neo_downloads"]')) return;
    var item = $('<li class="menu__item selector" data-action="neo_downloads"><div class="menu__ico">' + ICON_DL +
      '</div><div class="menu__text">Загрузки</div></li>');
    item.on('hover:enter', function () { openDownloads(); });
    var after = menu.querySelector('.menu__item[data-action="history"]') || menu.querySelector('.menu__item[data-action="favorite"]');
    if (after) $(after).after(item); else $(list).append(item);
  }

  var playing = null;

  function watchPlayerForDownloads() {
    refreshNN();
    if (!canDownload || !Lampa.Player || !Lampa.Player.listener) return;
    Lampa.Player.listener.follow('start', function (data) {
      playing = data || null;
      if (playing && !playing.card) {
        try { var act = Lampa.Activity.active(); if (act && act.card) playing.card = act.card; if (act && act.movie) playing.card = act.movie; } catch (e) {}
      }
      setTimeout(addPlayerButton, 0);
    });
    Lampa.Player.listener.follow('destroy', function () { playing = null; });
  }

  // a file that can be saved: a direct http(s) link, not a stream (HLS/DASH), not a file already here
  function canSave(url) {
    return /^https?:/i.test(url || '') && !/\.m3u8(\?|$)|\/hls\/|\.mpd(\?|$)/i.test(url) && !/^http:\/\/127\.0\.0\.1:/.test(url);
  }

  function addPlayerButton() {
    var have = document.querySelector('.player-panel__neo-dl');
    if (have) { have.classList.toggle('hide', !(playing && canSave(playing.url))); return; }
    if (!playing || !canSave(playing.url)) return;
    var box = document.querySelector('.player-panel__right.player-panel__tv-visible .player-panel__settings');
    if (!box) return;
    var btn = $('<div class="player-panel__neo-dl button selector">' + ICON_DL + '<div class="tooltip">Скачать</div></div>');
    btn.on('hover:enter', function () {
      if (!playing || /^http:\/\/127\.0\.0\.1:/.test(playing.url || '')) return Lampa.Noty.show('Это видео уже на устройстве');
      var card = playing.card || {};
      startDownload(playing.url, card.title || card.name || playing.title, card.id ? playing.title : '', card);
    });
    $(box).before(btn);
  }

  function watchTorrentsForDownloads() {
    Lampa.Listener.follow('torrent_file', function (e) {
      if (e.type !== 'onlong' || !e.menu || !refreshNN()) return;
      var movie = e.params && e.params.movie || {};
      var name = movie.title || movie.name || '';
      e.menu.push({
        title: 'Скачать для просмотра без интернета',
        onSelect: function () {
          startDownload(e.element.url, name || e.element.title, name ? e.element.title : '', movie);
          Lampa.Controller.toggle('content');
        }
      });
      if (e.items && e.items.length > 1) e.menu.push({
        title: 'Скачать все файлы (' + e.items.length + ')',
        onSelect: function () {
          e.items.forEach(function (el) {
            if (el && el.url) startDownload(el.url, name || el.title, name ? el.title : '', movie);
          });
          Lampa.Noty.show('Добавлено в загрузки: ' + e.items.length);
          Lampa.Controller.toggle('content');
        }
      });
    });
    // torrent list: what matters at a glance — Ukrainian audio, 4K, HDR, too few seeders
    Lampa.Listener.follow('torrent', function (e) {
      if (e.type !== 'render' || !e.item || !e.element) return;
      var t = (e.element.Title || e.element.title || '').toString();
      var tags = [];
      if (/(\bukr\b|\bua\b|укр|україн|украин)/i.test(t)) tags.push(['ua', 'UA озвучка']);
      if (/(2160p|\b4k\b|uhd)/i.test(t)) tags.push(['k4', '4K']);
      if (/(dolby ?vision|\bdv\b|\bhdr10?\+?\b|\bhdr\b)/i.test(t)) tags.push(['hdr', 'HDR']);
      if (dlArmed() && DL) {
        var size = parseFloat(e.element.Size || e.element.size || 0);
        var free = parseInt(DL.dlFree(), 10);
        if (size > 0 && free > 0 && size > free - 200 * 1048576) tags.push(['slow', 'Не поместится: ' + gb(size)]);
        else if (size > 0 && size <= 6 * 1073741824 && /1080p/i.test(t)) tags.push(['fit', 'Компактный: ' + gb(size)]);
      }
      var seeds = parseInt(e.element.Seeders || e.element.seeders || 0, 10);
      if (seeds > 0 && seeds < 3) tags.push(['slow', 'Мало сидов']);
      if (!tags.length) return;
      var box = $('<div class="neo-tbadges"></div>');
      tags.forEach(function (x) { box.append('<span class="neo-tbadge neo-tbadge--' + x[0] + '">' + x[1] + '</span>'); });
      var title = $(e.item).find('.torrent-item__title');
      if (title.length) title.after(box); else $(e.item).prepend(box);
    });
  }

  /* ------------------------------------------------------------ «Скачать» in the film card */

  // The card's «Скачать» opens the same choice of sources as «Смотреть»; whatever the user then
  // starts (a torrent file, an online source) is saved to the device instead of being played.
  var dlMode = null; // { card, until }

  function dlArmed() {
    if (dlMode && Date.now() > dlMode.until) dlMode = null;
    return dlMode;
  }

  function pickCompact(data) {
    // a quality list from an online source: 1080p (or the best below it) instead of 4K
    var q = data && data.quality;
    if (!q || typeof q !== 'object') return data.url;
    var keys = Object.keys(q).filter(function (k) { return typeof q[k] === 'string' && q[k]; });
    var num = function (k) { return parseInt(k, 10) || 0; };
    var under = keys.filter(function (k) { return num(k) && num(k) <= 1080; }).sort(function (a, b) { return num(b) - num(a); });
    return under.length ? q[under[0]] : data.url;
  }

  function hookPlayerForDownloads() {
    var P = Lampa.Player;
    if (!P || P.__neoDl) return;
    P.__neoDl = true;
    var play = P.play;
    P.play = function (data) {
      var m = dlArmed();
      if (m && data && data.url) {
        dlMode = null;
        var card = m.card || {};
        var name = card.title || card.name || data.title;
        startDownload(pickCompact(data), name, name !== data.title ? (data.title || '') : '', card);
        try { Lampa.Controller.toggle('content'); } catch (e) {}
        return;
      }
      return play.apply(this, arguments);
    };
  }

  // Long press on any poster: «Скачать» opens the card and starts the same source chooser.
  var dlPending = null;
  function addLongPressDownload() {
    if (!refreshNN() || addLongPressDownload.done || !Lampa.Manifest) return;
    addLongPressDownload.done = true;
    Lampa.Manifest.plugins = {
      type: 'video',
      name: 'Скачать',
      subtitle: 'Сохранить на устройство и смотреть без интернета',
      onContextMenu: function () { return { name: 'Скачать', description: '' }; },
      onContextLauch: function (data) {
        if (!data || !data.id) return;
        dlPending = { id: data.id, until: Date.now() + 60000 };
        Lampa.Router.call('full', data);
      }
    };
  }

  // «Скачать» offers only what can really be saved as a file: the torrent's files (through
  // TorrServer). Online sources are left out — most of them stream (HLS) and cannot be saved.
  function torrServerUrl() {
    var one = Lampa.Storage.get('torrserver_url', ''), two = Lampa.Storage.get('torrserver_url_two', '');
    return Lampa.Storage.field('torrserver_use_link') == 'two' ? two || one : one || two;
  }

  // Зоря's own torrent client (torrent.rs): no TorrServer needed for downloads
  function torrBase() {
    var b = window.__neoTorrBase;
    return b && /^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\/$/.test(b) ? b : '';
  }

  var VIDEO_EXT = /\.(mkv|mp4|avi|m4v|mov|ts|m2ts|webm|wmv|flv|mpg|mpeg)$/i;

  // In download mode a torrent picked in the list goes to Зоря's own client instead of TorrServer:
  // it lists the torrent's video files, the chosen one is added to the downloads.
  function hookTorrentForDownloads() {
    var T = Lampa.Torrent;
    if (!T || T.__neoDl) return;
    T.__neoDl = true;
    var start = T.start;
    T.start = function (element, movie) {
      var m = dlArmed();
      if (!m || !torrBase() || !element) return start.apply(this, arguments);
      var link = element.MagnetUri || element.magnet || element.Link || element.link || '';
      if (!/^(magnet:|https?:)/i.test(link)) { Lampa.Noty.show('У этого торрента нет ссылки для скачивания'); return; }
      Lampa.Noty.show('Зоря получает список файлов торрента…');
      var x = new XMLHttpRequest();
      x.open('GET', torrBase() + 'files?link=' + encodeURIComponent(link), true);
      x.timeout = 100000;
      x.onload = function () {
        var files = [];
        try { files = JSON.parse(x.responseText); } catch (e) {}
        files = (files || []).filter(function (f) { return VIDEO_EXT.test(f.name || ''); });
        if (x.status !== 200 || !files.length) return Lampa.Noty.show(x.status === 200 ? 'В этом торренте нет видеофайлов' : 'Торрент не отвечает: нет раздающих. Попробуйте другой');
        chooseTorrentFiles(link, files, m.card || movie || {});
      };
      x.onerror = x.ontimeout = function () { Lampa.Noty.show('Торрент не отвечает: нет раздающих. Попробуйте другой'); };
      x.send(null);
    };
  }

  function chooseTorrentFiles(link, files, card) {
    var name = card.title || card.name || '';
    var url = function (f) {
      var leaf = (f.name || 'video').split('/').pop();
      return torrBase() + 'stream/' + f.i + '/' + encodeURIComponent(leaf) + '?link=' + encodeURIComponent(link);
    };
    var add = function (f) { startDownload(url(f), name || f.name, name ? f.name.split('/').pop() : '', card); };
    var done = function () { dlMode = null; try { Lampa.Controller.toggle('content'); } catch (e) {} };
    files.sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true }); });
    if (files.length === 1) { add(files[0]); return done(); }
    var enabled = Lampa.Controller.enabled().name;
    var items = files.map(function (f) { return { title: f.name.split('/').pop(), subtitle: gb(f.size), f: f }; });
    items.unshift({ title: 'Скачать все (' + files.length + ')', subtitle: gb(files.reduce(function (s, f) { return s + (f.size || 0); }, 0)), all: true });
    Lampa.Select.show({
      title: 'Какой файл скачать',
      items: items,
      onSelect: function (a) {
        if (a.all) { files.forEach(add); Lampa.Noty.show('Добавлено в загрузки: ' + files.length); }
        else add(a.f);
        done();
      },
      onBack: function () { Lampa.Controller.toggle(enabled); }
    });
  }

  function downloadFromTorrents(body) {
    hookTorrentForDownloads();
    if (!torrServerUrl() && !torrBase()) {
      dlMode = null;
      return Lampa.Noty.show('Для скачивания нужен TorrServer: укажите его адрес в Настройки → TorrServer');
    }
    var btn = $(body).find('.view--torrent').first();
    if (!btn.length || !Lampa.Storage.field('parser_use')) {
      dlMode = null;
      return Lampa.Noty.show('Включите поиск торрентов: Настройки → Парсер');
    }
    // left the torrents without picking a file: «Смотреть» plays again instead of saving
    if (!downloadFromTorrents.watch) {
      downloadFromTorrents.watch = true;
      Lampa.Listener.follow('activity', function (e) { if (e.type === 'destroy' && e.component === 'torrents') dlMode = null; });
    }
    btn.trigger('hover:enter', [{}]);
  }

  function addCardDownloadButton(body, movie) {
    if (!refreshNN() || !body || body.querySelector('.button--neo-dl')) return;
    var row = body.querySelector('.full-start-new__buttons');
    var play = body.querySelector('.button--play');
    if (!row || !play) return;
    var btn = $('<div class="full-start__button selector button--neo-dl">' + ICON_DL + '<span>Скачать</span></div>');
    btn.on('hover:enter', function () {
      hookPlayerForDownloads();
      dlMode = { card: movie, until: Date.now() + 15 * 60 * 1000 };
      var free = parseInt(DL.dlFree(), 10);
      Lampa.Noty.show('Выберите торрент и файл — Зоря скачает его, а не включит. Свободно ' + gb(free) + ': берите 1080p на 2–6 ГБ, а не 4K');
      downloadFromTorrents(body);
    });
    $(play).after(btn);
    if (dlPending && dlPending.id == movie.id && Date.now() < dlPending.until) {
      dlPending = null;
      setTimeout(function () { btn.trigger('hover:enter'); }, 300);
    }
  }

  /* ------------------------------------------------------------ auto-update (Android, Windows) */

  // This build of the app (neo.js is carried inside each APK and exe). When publishing, raise it
  // and put the same number in version.json on the site (docs/HANDOFF.md, «Как публиковать»).
  var ZORYA_BUILD = 2027010101;
  var UPDATE_URL = 'https://fikus-sup4ik.github.io/zorya-tv/version.json';

  // The app's updater: the Android bridge, or the computer app's server (desktopDl base)
  function updater() {
    if (NN && NN.updateStart) return { kind: 'apk', start: function (u, h) { return NN.updateStart(u, h); },
      status: function () { return NN.updateStatus(); }, install: function () { return NN.updateInstall(); } };
    var base = window.__neoDlBase;
    if (!base || !desktopDl()) return null;
    function get(path) {
      try { var x = new XMLHttpRequest(); x.open('GET', base + path, false); x.send(null); return x.status === 200 ? x.responseText : ''; } catch (e) { return ''; }
    }
    return { kind: 'exe', start: function (u, h) { return get('update-start?url=' + encodeURIComponent(u) + '&sha=' + encodeURIComponent(h)) === '1'; },
      status: function () { return get('update-status'); }, install: function () { return get('update-install'); } };
  }

  // Asked on every start and every hour: the answer is a few hundred bytes. (Once it was asked at most
  // every 6 hours, and a new version published in between was not offered on later starts.)
  var UPDATE_URLS = [UPDATE_URL, 'https://zorya-tv.pages.dev/version.json'];
  var updBusy = false;    // a check or a download is going on
  var updManual = false;  // somebody pressed the button and waits for an answer
  var updDeclined = 0;    // the build put off with «Скасувати», not offered again until the next start
  var updRetries = 0;
  var updLine = null;     // the button's description in the settings, shows what is going on

  function T(uk, ru) { return Lampa.Storage.get('language', 'ru') === 'uk' ? uk : ru; }

  function updSay(text, quiet) {
    if (updLine) updLine.text(text);
    if (updManual && !quiet) Lampa.Noty.show(text);
  }

  function getVersion(n, done) {
    if (n >= UPDATE_URLS.length) return done(null);
    var x = new XMLHttpRequest();
    var over = false;
    var next = function () { if (!over) { over = true; getVersion(n + 1, done); } };
    x.open('GET', UPDATE_URLS[n] + '?t=' + Date.now(), true);
    x.timeout = 12000;
    x.onload = function () {
      var v = null;
      try { v = JSON.parse(x.responseText); } catch (e) {}
      if (x.status !== 200 || !v || !v.build) return next();
      if (!over) { over = true; done(v); }
    };
    x.onerror = x.ontimeout = next;
    x.send(null);
  }

  function checkUpdate(manual) {
    var up = updater();
    if (manual) updManual = true;
    else if (!up || !on('neo_autoupdate')) return;
    if (updBusy) return;
    updBusy = true;
    updSay(T('Перевіряю оновлення…', 'Проверяю обновления…'));
    getVersion(0, function (v) {
      updBusy = false;
      if (!v) { updSay(T('Немає зв’язку із сервером оновлень. Перевірте інтернет', 'Нет связи с сервером обновлений. Проверьте интернет')); updManual = false; return; }
      if (!(v.build > ZORYA_BUILD)) { updSay(T('У вас остання версія Зорі: ', 'У вас последняя версия Зори: ') + ZORYA_BUILD); updManual = false; return; }
      var f = up && v[up.kind];
      if (!up) {
        updSay(window.__TAURI_INTERNALS__ ? T('Є нова версія ', 'Есть новая версия ') + v.build + T('. На цьому пристрої її треба встановити вручну', '. На этом устройстве её нужно установить вручную')
          : T('Є нова версія ', 'Есть новая версия ') + v.build + T('. Закрийте й відкрийте Зорю: вона оновиться сама', '. Закройте и откройте Зорю: она обновится сама'));
        updManual = false;
        return;
      }
      if (!manual && v.build === updDeclined) return;
      if (!f || !f.url || !f.sha256 || !up.start(f.url, f.sha256)) { updSay(T('Не вдалося почати завантаження', 'Не удалось начать загрузку')); updManual = false; return; }
      updBusy = true;
      var found = T('Є нова версія ', 'Есть новая версия ') + v.build + T(', завантажую…', ', загружаю…');
      updSay(found, true);
      if (updRetries === 0 || updManual) Lampa.Noty.show(found);
      waitUpdate(up, v, 0);
    });
  }

  function waitUpdate(up, v, shown) {
    var st = {};
    try { st = JSON.parse(up.status() || '{}'); } catch (e) {}
    if (st.state === 'loading') {
      var pct = st.pct || 0;
      updSay(T('Завантажую нову версію: ', 'Загружаю новую версию: ') + pct + '%', !(pct >= shown + 25));
      if (pct >= shown + 25) shown = pct;
      return setTimeout(function () { waitUpdate(up, v, shown); }, 1500);
    }
    updBusy = false;
    if (st.state === 'ready') {
      updSay(T('Нова версія завантажена', 'Новая версия загружена'), true);
      updManual = false;
      updRetries = 0;
      return offerUpdate(up, v);
    }
    updSay(T('Оновлення не завантажилось: ', 'Обновление не загрузилось: ') + (st.error || T('помилка', 'ошибка')));
    updManual = false;
    // the connection broke: tried again by itself, a few times
    if (updRetries < 3) { updRetries++; setTimeout(function () { checkUpdate(false); }, 120000 * updRetries); }
  }

  // Settings → Зоря ТВ, the first line
  // next to the version: how many plugins run, and which do not and why
  function pluginLine() {
    var state = window.__neoPlugins || {};
    var all = (Lampa.Plugins.awaits() || []).filter(function (u) { return !/modification\.js/.test(u); });
    var off = offPlugins().length;
    if (!all.length && !off) return '';
    var name = function (u) { return String(u).split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop(); };
    var good = 0, net = [], bad = [], wait = 0;
    all.forEach(function (u) {
      if (state[u] === 'ok') good++;
      else if (state[u] === 'net') net.push(name(u));
      else if (state[u]) bad.push(name(u) + ' (' + state[u].replace(/^Uncaught /, '').slice(0, 60) + ')');
      else wait++;
    });
    var cut = function (list) { return list.slice(0, 4).join(', ') + (list.length > 4 ? '…' : ''); };
    return '. ' + T('Плагіни: запущено ', 'Плагины: запущено ') + good + T(' із ', ' из ') + all.length +
      (off ? T(', вимкнено: ', ', выключено: ') + off : '') +
      (wait ? T(', ще запускаються: ', ', ещё запускаются: ') + wait : '') +
      (net.length ? T(', не завантажились: ', ', не загрузились: ') + cut(net) : '') +
      (bad.length ? T(', помилка в: ', ', ошибка в: ') + cut(bad) : '');
  }

  function addUpdateCheck() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addParam) return;
    Lampa.SettingsApi.addParam({
      component: 'neo',
      prepend: true,
      param: { name: 'neo_update_check', type: 'static' },
      field: { name: T('Перевірити оновлення', 'Проверить обновления'), description: T('Ваша версія: ', 'Ваша версия: ') + ZORYA_BUILD },
      onRender: function (item) {
        updLine = item.find('.settings-param__descr');
        updLine.text(T('Ваша версія: ', 'Ваша версия: ') + ZORYA_BUILD + pluginLine());
        item.on('hover:enter', function () { checkUpdate(true); });
      }
    });
  }

  // The update window: a falling star, «ОНОВЛЕННЯ / ЗОРЯ ТВ», «Установити» on the left, «Скасувати» on
  // the right. Shown once the download is ready; never in the middle of a film or of typing.
  // The star is the one on the app's icon: four rays, a ring, two small sparks, the same colours.
  var UPDATE_ART =
    '<svg class="neo-upd__sky" viewBox="0 0 760 240" fill="none" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="nu-tail" x1="20" y1="226" x2="610" y2="106" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5fe0d2" stop-opacity="0"/><stop offset=".35" stop-color="#5fe0d2" stop-opacity=".45"/><stop offset=".7" stop-color="#c7b8ff" stop-opacity=".8"/><stop offset="1" stop-color="#fff1d6"/></linearGradient>' +
        '<linearGradient id="nu-star" x1="620" y1="22" x2="620" y2="188" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#fff1d6"/><stop offset=".75" stop-color="#c7b8ff"/><stop offset="1" stop-color="#5fe0d2"/></linearGradient>' +
      '</defs>' +
      '<g class="neo-upd__fly">' +
        '<path d="M20 226L604 84L616 126Z" fill="url(#nu-tail)"/>' +
        '<g stroke-width="5" stroke-linecap="round" opacity=".8">' +
          '<path d="M150 126L318 85" stroke="#c7b8ff"/><path d="M356 68L500 33" stroke="#fff1d6"/><path d="M330 212L500 171" stroke="#5fe0d2"/>' +
        '</g>' +
        '<circle cx="620" cy="105" r="63" stroke="url(#nu-star)" stroke-width="6" opacity=".55"/>' +
        '<path d="M620 23Q630 95 694 105Q630 115 620 187Q610 115 546 105Q610 95 620 23Z" fill="url(#nu-star)"/>' +
        '<path d="M686 19Q689 35 705 38Q689 41 686 57Q683 41 667 38Q683 35 686 19Z" fill="#fff8ea"/>' +
        '<path d="M556 160Q558 170 568 172Q558 174 556 184Q554 174 544 172Q554 170 556 160Z" fill="#7fd6dc"/>' +
      '</g>' +
    '</svg>';
  var UPDATE_TV =
    '<svg class="neo-upd__tv" viewBox="0 0 92 84" fill="none" role="img" aria-label="ТВ">' +
      '<path d="M32 4L46 21L60 4" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="4" y="21" width="84" height="58" rx="12" stroke="currentColor" stroke-width="6"/>' +
      '<path d="M19 38H43M31 38V63M53 38V63M53 38H64C73 38 73 50 64 50H53M64 50C75 50 75 63 64 63H53" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  function typing() {
    return /(^| )(search--open|keyboard-input--visible|player--viewing|selectbox--open)( |$)/.test(document.body.className) || !!document.querySelector('.neo-upd');
  }

  function offerUpdate(up, v) {
    if (document.querySelector('.neo-upd')) return;
    var film = false;
    try { film = Lampa.Player.opened && Lampa.Player.opened(); } catch (e) {}
    if (film || typing()) return setTimeout(function () { offerUpdate(up, v); }, 60000);
    var back = Lampa.Controller.enabled().name;
    var box = $('<div class="neo-upd"><div class="neo-upd__center">' + UPDATE_ART +
      '<div class="neo-upd__title">ОНОВЛЕННЯ</div>' +
      '<div class="neo-upd__brand"><span>ЗОРЯ</span>' + UPDATE_TV + '</div>' +
      '<div class="neo-upd__notes"></div></div>' +
      '<div class="neo-upd__foot"><div class="neo-upd__button neo-upd__button--main selector">Установити</div>' +
      '<div class="neo-upd__button selector">Скасувати</div></div></div>');
    var note = box.find('.neo-upd__notes').text(v.notes || '');
    var buttons = box.find('.neo-upd__button');
    var chosen = 0;

    // a screen that finishes loading under the window takes the remote for itself: it is taken back
    var hold = setInterval(function () {
      var now = Lampa.Controller.enabled().name;
      if (now === 'neo_update') return;
      if (now) back = now;
      Lampa.Controller.toggle('neo_update');
    }, 250);

    function close() {
      clearInterval(hold);
      box.remove();
      updDeclined = v.build; // offered again on the next start, or by the button
      Lampa.Controller.toggle(back);
    }
    buttons.eq(0).on('hover:enter', function () {
      var r = up.install();
      if (r === 'permission') note.text('Дозвольте Зорі встановлювати програми: встановлення почнеться саме.');
      else if (r === 'ok') note.text(up.kind === 'apk' ? 'Підтвердьте встановлення у вікні Android.' : 'Зоря закриється на кілька секунд і відкриється знову.');
      else note.text('Не вдалося запустити встановлення. Спробуйте ще раз.');
    });
    buttons.eq(1).on('hover:enter', close);

    Lampa.Controller.add('neo_update', {
      toggle: function () {
        Lampa.Controller.collectionSet(box);
        Lampa.Controller.collectionFocus(buttons[chosen], box);
      },
      left: function () { chosen = 0; Lampa.Controller.collectionFocus(buttons[0], box); },
      right: function () { chosen = 1; Lampa.Controller.collectionFocus(buttons[1], box); },
      up: function () {},
      down: function () {},
      back: close
    });
    $('body').append(box);
    Lampa.Controller.toggle('neo_update');
  }
  window.__neoOfferUpdate = offerUpdate;

  // CUB ended this device's sign-in (app.min.js, logoff): without a word it looked as if everything was deleted
  function tellSignedOut() {
    if (!localStorage.getItem('neo_signed_out')) return;
    localStorage.removeItem('neo_signed_out');
    if (Lampa.Account && Lampa.Account.Permit && Lampa.Account.Permit.token) return;
    var uk = Lampa.Storage.get('language', 'ru') === 'uk';
    Lampa.Noty.show(uk ? 'CUB вийшов з акаунта на цьому пристрої. Плагіни й закладки не видалені: увійдіть знову в Налаштування → Синхронізація' : 'CUB вышел из аккаунта на этом устройстве. Плагины и закладки не удалены: войдите снова в Настройки → Синхронизация', { time: 15000 });
  }

  /* ------------------------------------------------------------ plugins left switched off */

  // Builds 2026122801–06 had «Отключить неработающие»: it wrote status 0 into the person's own list, also for
  // plugins whose site only did not answer at that moment. Build 07 removed the button but not what it had
  // written: the plugins stayed in «Расширения» and never ran. Nothing tells them from the ones switched off
  // on purpose, so it is asked, once; those switched off by hand (app.min.js, Extension) are not asked about.
  var OFF_MINE = 'neo_plugins_off_mine';

  function offMine() {
    try { var a = JSON.parse(localStorage.getItem(OFF_MINE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function setOffMine(list) { try { localStorage.setItem(OFF_MINE, JSON.stringify(list)); } catch (e) {} }

  window.__neoPluginToggled = function (url, status) {
    var list = offMine().filter(function (u) { return u !== url; });
    if (!Number(status)) list.push(url);
    setOffMine(list);
  };

  function offPlugins() {
    return (Lampa.Plugins.get() || []).filter(function (p) { return p && p.url && !Number(p.status); });
  }

  function turnPluginsOn() {
    offPlugins().forEach(function (p) { p.status = 1; });
    Lampa.Plugins.save();
    setOffMine([]);
    Lampa.Noty.show(T('Плагіни увімкнено, Зоря перезапускається…', 'Плагины включены, Зоря перезапускается…'));
    setTimeout(function () { location.reload(); }, 1200);
  }

  function showOffPlugins(list) {
    var back = Lampa.Controller.enabled().name;
    var names = list.map(function (p) { return p.name || String(p.url).replace(/^https?:\/\//i, '').split(/[?#]/)[0]; });
    // a screen that finishes loading under the window takes the remote for itself: it is taken back
    var hold = setInterval(function () {
      var now = Lampa.Controller.enabled().name;
      if (now === 'select' || !/selectbox--open/.test(document.body.className)) return;
      if (now) back = now;
      Lampa.Controller.toggle('select');
    }, 250);
    var close = function () { clearInterval(hold); Lampa.Controller.toggle(back); };
    Lampa.Select.show({
      title: T('Вимкнено плагінів: ', 'Выключено плагинов: ') + list.length,
      items: [
        { title: T('Увімкнути всі', 'Включить все'), subtitle: names.slice(0, 6).join(', ') + (names.length > 6 ? '…' : ''), on: true },
        { title: T('Залишити вимкненими', 'Оставить выключенными'), subtitle: T('Їх можна увімкнути в «Розширення»', 'Их можно включить в «Расширения»') }
      ],
      onSelect: function (a) {
        close();
        if (a.on) turnPluginsOn();
        else setOffMine(offPlugins().map(function (p) { return p.url; }));
      },
      onBack: close
    });
  }

  function askOffPlugins() {
    var t0 = Date.now();
    var timer = setInterval(function () {
      var mine = offMine();
      var list = offPlugins().filter(function (p) { return mine.indexOf(p.url) < 0; });
      if (!list.length || Date.now() - t0 > 600000) return clearInterval(timer);
      var name = Lampa.Controller.enabled().name;
      if (typing() || !name || /^(settings|select|modal|player|keyboard|search|neo_update)/.test(name)) return;
      if (!document.querySelector('.card') && Date.now() - t0 < 15000) return;
      clearInterval(timer);
      showOffPlugins(list);
    }, 1000);
  }

  function addPluginsOn() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addParam) return;
    Lampa.SettingsApi.addParam({
      component: 'neo',
      param: { name: 'neo_plugins_on', type: 'static' },
      field: { name: T('Увімкнути всі плагіни', 'Включить все плагины'), description: ' ' },
      onRender: function (item) {
        var n = offPlugins().length;
        item.find('.settings-param__descr').text(n ? T('Вимкнено: ', 'Выключено: ') + n : T('Вимкнених немає', 'Выключенных нет'));
        item.on('hover:enter', function () {
          if (offPlugins().length) turnPluginsOn();
          else Lampa.Noty.show(T('Усі плагіни вже увімкнено', 'Все плагины уже включены'));
        });
      }
    });
  }

  /* ------------------------------------------------------------ film collections on the main screen */

  function daysAgo(n) {
    var d = new Date(Date.now() - n * DAY);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  // Each one is a TMDB selection with its own switch in Settings → Ряды; [name, uk, ru, query, only-if]
  var COLLECTIONS = [
    ['neo_c_xmas', 'Різдвяні та новорічні', 'Рождественские и новогодние', function () { return 'discover/movie?with_keywords=207317&vote_count.gte=300&sort_by=popularity.desc'; },
      function () { var m = new Date().getMonth(), d = new Date().getDate(); return m === 11 || (m === 0 && d <= 14); }],
    ['neo_c_digital', 'Вже вийшли в хорошій якості', 'Уже вышли в хорошем качестве', function () { return 'discover/movie?with_release_type=4&release_date.gte=' + daysAgo(100) + '&release_date.lte=' + daysAgo(0) + '&vote_count.gte=30&sort_by=popularity.desc'; }],
    ['neo_c_ukraine', 'Українське кіно', 'Украинское кино', function () { return 'discover/movie?with_original_language=uk&vote_count.gte=10&sort_by=popularity.desc'; }],
    ['neo_c_family', 'Мультфільми для всієї родини', 'Мультфильмы для всей семьи', function () { return 'discover/movie?with_genres=16,10751&vote_count.gte=500&sort_by=popularity.desc'; }],
    ['neo_c_mini', 'Мінісеріали на вихідні', 'Мини-сериалы на выходные', function () { return 'discover/tv?with_type=2&vote_count.gte=200&vote_average.gte=7.5&sort_by=popularity.desc'; }],
    ['neo_c_true', 'Засновано на реальних подіях', 'Основано на реальных событиях', function () { return 'discover/movie?with_keywords=9672&vote_count.gte=1000&vote_average.gte=7&sort_by=popularity.desc'; }],
    ['neo_c_korea', 'Корейські серіали', 'Корейские сериалы', function () { return 'discover/tv?with_original_language=ko&with_genres=18&vote_count.gte=100&sort_by=popularity.desc'; }],
    ['neo_c_anime', 'Аніме', 'Аниме', function () { return 'discover/tv?with_original_language=ja&with_genres=16&vote_count.gte=200&sort_by=popularity.desc'; }]
  ];

  function addCollections() {
    if (!Lampa.ContentRows || !Lampa.ContentRows.add) return;
    var uk = Lampa.Storage.get('language', 'ru') === 'uk';
    COLLECTIONS.forEach(function (c, i) {
      if (c[4] && !c[4]()) return;
      var title = uk ? c[1] : c[2];
      Lampa.ContentRows.add({
        name: c[0],
        title: title,
        index: 4 + i * 2, // between Lampa's own rows, below the first screen
        screen: ['main'],
        call: function () {
          return function (call) {
            var tmdb = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb;
            if (!tmdb || !tmdb.get) return call();
            tmdb.get(c[3](), {}, function (json) {
              if (!json || !json.results || json.results.length < 5) return call();
              json.title = title;
              call(json);
            }, function () { call(); }, { life: 60 * 24 * 2 });
          };
        }
      });
    });
  }

  /* ------------------------------------------------------------ app icon (Android) */

  var ICON_CHOICES = { zorya: 'Зоря (звичайна)', dawn: 'Світанок', ocean: 'Море', ukraine: 'Україна', black: 'Чорна' };

  /* ------------------------------------------------------------ smart bookmark folders */

  // At the top of «Избранное» Зоря sorts the bookmarks by itself: what comes out soon, what came
  // out lately, what is saved but not watched yet, the best rated, and the favourite genres.
  function smartFolders() {
    var seen = {};
    var watched = {};
    ['history', 'viewed', 'thrown'].forEach(function (t) {
      favList(t).forEach(function (c) { if (c && c.id) watched[mediaOf(c) + c.id] = true; });
    });
    var pool = [];
    ['book', 'like', 'wath', 'scheduled', 'look', 'continued'].forEach(function (t) {
      favList(t).forEach(function (c) {
        if (!c || !c.id) return;
        var k = mediaOf(c) + c.id;
        if (seen[k]) return;
        seen[k] = true;
        pool.push(c);
      });
    });
    var now = Date.now();
    var day = 86400000;
    var date = function (c) { var d = Date.parse(c.release_date || c.first_air_date || ''); return isNaN(d) ? 0 : d; };
    var unwatched = pool.filter(function (c) { return !watched[mediaOf(c) + c.id] && date(c) && date(c) <= now; });
    var out = [];
    var soon = pool.filter(function (c) { return date(c) > now; }).sort(function (a, b) { return date(a) - date(b); });
    if (soon.length) out.push(['neo_bm_soon', 'Скоро выйдет', soon]);
    var fresh = pool.filter(function (c) { var d = date(c); return d && d <= now && now - d < 60 * day; }).sort(function (a, b) { return date(b) - date(a); });
    if (fresh.length) out.push(['neo_bm_fresh', 'Уже вышло: новинки из закладок', fresh]);
    if (unwatched.length) out.push(['neo_bm_unwatched', 'Ещё не смотрели', unwatched]);
    var best = unwatched.filter(function (c) { return (c.vote_average || 0) >= 7.5; }).sort(function (a, b) { return b.vote_average - a.vote_average; });
    if (best.length >= 3) out.push(['neo_bm_best', 'Лучшее из несмотренного', best]);
    // favourite genres among what is not watched yet
    var byGenre = {};
    unwatched.forEach(function (c) {
      var names = [];
      try { names = Lampa.Api.sources.tmdb.getGenresNameFromIds(mediaOf(c), c.genre_ids || []) || []; } catch (e) {}
      names.slice(0, 2).forEach(function (n) { (byGenre[n] = byGenre[n] || []).push(c); });
    });
    Object.keys(byGenre).filter(function (n) { return byGenre[n].length >= 3; })
      .sort(function (a, b) { return byGenre[b].length - byGenre[a].length; }).slice(0, 3)
      .forEach(function (n) { out.push(['neo_bm_g_' + n, n + ' в закладках', byGenre[n]]); });
    return out;
  }

  function openCard(card) {
    if (Lampa.Router && Lampa.Router.call) return Lampa.Router.call('full', card);
    Lampa.Activity.push({ url: card.url || '', component: 'full', id: card.id, method: mediaOf(card), card: card, source: card.source || 'tmdb' });
  }

  function addSmartBookmarks() {
    if (!Lampa.ContentRows || !Lampa.ContentRows.add) return;
    var names = ['neo_bm_soon', 'neo_bm_fresh', 'neo_bm_unwatched', 'neo_bm_best', 'neo_bm_genres'];
    names.forEach(function (name, i) {
      Lampa.ContentRows.add({
        name: name,
        title: ['Скоро выйдет', 'Новинки из закладок', 'Ещё не смотрели', 'Лучшее из несмотренного', 'Любимые жанры'][i],
        index: 1 + i, // below the row of folders
        screen: ['bookmarks'],
        call: function () {
          if (!on('neo_smart_bookmarks')) return;
          var folders = smartFolders();
          var pick = name === 'neo_bm_genres'
            ? folders.filter(function (f) { return f[0].indexOf('neo_bm_g_') === 0; })
            : folders.filter(function (f) { return f[0] === name; });
          if (!pick.length) return;
          return pick.map(function (f) {
            var cards = f[2].slice(0, 30).map(function (c) {
              var item = Lampa.Arrays.clone(c);
              item.params = { emit: { onEnter: function () { openCard(c); } } };
              return item;
            });
            return { title: f[1] + ' · ' + f[2].length, results: cards };
          });
        }
      });
    });
  }

  /* ------------------------------------------------------------ smart history */

  // «История» sorts what was watched by itself: the series being watched, the films, the best of it
  // to rewatch, and the genres watched most. The full list stays in the first row («Недавно смотрели»).
  function smartHistory() {
    var list = favList('history').filter(function (c) { return c && c.id; });
    var out = [];
    var series = list.filter(function (c) { return mediaOf(c) === 'tv'; });
    var films = list.filter(function (c) { return mediaOf(c) === 'movie'; });
    if (series.length) out.push(['neo_h_series', 'Сериалы, которые вы смотрите', series]);
    if (films.length && series.length) out.push(['neo_h_films', 'Фильмы из истории', films]);
    var best = list.filter(function (c) { return (c.vote_average || 0) >= 7.5; })
      .sort(function (a, b) { return b.vote_average - a.vote_average; });
    if (best.length >= 3) out.push(['neo_h_best', 'Лучшее из просмотренного — пересмотреть', best]);
    var byGenre = {};
    list.forEach(function (c) {
      var names = [];
      try { names = Lampa.Api.sources.tmdb.getGenresNameFromIds(mediaOf(c), c.genre_ids || []) || []; } catch (e) {}
      names.slice(0, 2).forEach(function (n) { (byGenre[n] = byGenre[n] || []).push(c); });
    });
    Object.keys(byGenre).filter(function (n) { return byGenre[n].length >= 3; })
      .sort(function (a, b) { return byGenre[b].length - byGenre[a].length; }).slice(0, 3)
      .forEach(function (n) { out.push(['neo_h_g_' + n, 'Вы часто смотрите: ' + n, byGenre[n]]); });
    return out;
  }

  function addSmartHistory() {
    if (!Lampa.ContentRows || !Lampa.ContentRows.add) return;
    var names = ['neo_h_series', 'neo_h_films', 'neo_h_best', 'neo_h_genres'];
    names.forEach(function (name, i) {
      Lampa.ContentRows.add({
        name: name,
        title: ['Сериалы, которые вы смотрите', 'Фильмы из истории', 'Лучшее из просмотренного', 'Частые жанры'][i],
        index: 1 + i, // below «Недавно смотрели»
        screen: ['history'],
        call: function () {
          var groups = smartHistory();
          var pick = name === 'neo_h_genres'
            ? groups.filter(function (g) { return g[0].indexOf('neo_h_g_') === 0; })
            : groups.filter(function (g) { return g[0] === name; });
          if (!pick.length) return;
          return pick.map(function (g) {
            var cards = g[2].slice(0, 30).map(function (c) {
              var item = Lampa.Arrays.clone(c);
              item.params = { emit: { onEnter: function () { openCard(c); } } };
              return item;
            });
            return { title: g[1] + ' · ' + g[2].length, results: cards };
          });
        }
      });
    });
  }

  /* ------------------------------------------------------------ bookmarks on the device */

  // Copies every bookmark folder and the history from the CUB account into the device's own
  // bookmarks (Lampa's local «favorite»), keeping what is already there; nothing is deleted in CUB.
  // Bookmarks live on the device by default: CUB caps folders at 500/2000. Once, on the first start,
  // everything already in CUB is copied here (CUB loads its list a moment after start, so wait for it).
  function autoMoveBookmarks(tries) {
    if (Lampa.Storage.get('neo_bm_moved_v1', false)) return;
    if (!on('neo_local_bookmarks')) return;
    var Acc = Lampa.Account;
    var logged = Acc && Acc.Permit && Acc.Permit.access;
    var B = Acc && Acc.Bookmarks;
    var cub = (logged && B && B.all) ? (B.all() || []).length : 0;
    if (logged && !cub && (tries || 0) < 20) {
      setTimeout(function () { autoMoveBookmarks((tries || 0) + 1); }, 3000);
      return;
    }
    Lampa.Storage.set('neo_bm_moved_v1', true);
    if (cub) moveBookmarksHere();
    else if (Lampa.Favorite.read) Lampa.Favorite.read();
  }

  function moveBookmarksHere() {
    var moved = 0;
    try {
      var local = Lampa.Storage.get('favorite', '{}') || {};
      if (!local.card) local.card = [];
      var cats = ['like', 'wath', 'book', 'history', 'look', 'viewed', 'scheduled', 'continued', 'thrown'];
      var B = Lampa.Account && Lampa.Account.Bookmarks;
      var known = {};
      local.card.forEach(function (c) { if (c && c.id) known[c.id] = true; });
      cats.forEach(function (type) {
        if (!local[type]) local[type] = [];
        var list = (B && Lampa.Account.Permit && Lampa.Account.Permit.access && B.get) ? (B.get({ type: type }) || []) : [];
        list.forEach(function (card) {
          if (!card || !card.id) return;
          if (local[type].indexOf(card.id) < 0) { local[type].push(card.id); moved++; }
          if (!known[card.id]) {
            known[card.id] = true;
            var copy = Lampa.Utils && Lampa.Utils.clearCard ? Lampa.Utils.clearCard(Lampa.Arrays.clone(card)) : JSON.parse(JSON.stringify(card));
            local.card.push(copy);
          }
        });
      });
      Lampa.Storage.set('favorite', local);
      if (Lampa.Favorite.read) Lampa.Favorite.read();
    } catch (e) {
      console.error('Зоря ТВ', 'bookmarks', e);
    }
    Lampa.Noty.show(moved ? 'Перенесено в память устройства: ' + moved : 'Закладки хранятся на этом устройстве');
  }

  /* ------------------------------------------------------------ settings */

  function addSettings() {
    var A = Lampa.SettingsApi;
    A.addComponent({ component: 'neo', name: 'Зоря ТВ', icon: ICON_NEO });

    var accents = {};
    Object.keys(ACCENTS).forEach(function (k) { accents[k] = ACCENTS[k][2]; });

    var params = [
      ['neo_turbo', 'trigger', null, true, 'Турбо-режим', 'Без Shots, отладочного модуля и тяжёлых эффектов: быстрее старт и прокрутка (перезапустите приложение)'],
      ['neo_img_cache', 'trigger', null, true, 'Кэш картинок', 'Постеры через встроенный кэш: мгновенная загрузка и защита от обрывов связи'],
      ['neo_full_labels', 'trigger', null, true, 'Подписи кнопок в карточке', 'Показывать текст «Смотреть», «Избранное» и т. д. под иконками'],
      ['neo_background', 'select', { dark: 'Тёмный Зоря', black: 'Чёрный (AMOLED)', original: 'Как в Lampa' }, 'dark',
        'Фон', 'Тёмный фон вместо цветного размытого постера'],
      ['neo_accent', 'select', accents, 'violet', 'Цвет акцента', 'Цвет кнопок, фокуса и бейджей'],
      ['neo_icons', 'select', { neon: 'Неон', color: 'Цветные плитки', gradient: 'Градиент', mono: 'Минимал', original: 'Как в Lampa' }, 'neon',
        'Стиль иконок', 'Вид иконок в боковом меню и в шапке'],
      ['neo_new_badge', 'trigger', null, true, 'Бейдж «Новинка»', 'Метка на свежих фильмах и сериалах, «Скоро» на ещё не вышедших'],
      ['neo_new_days', 'select', { 14: '14 дней', 30: '30 дней', 45: '45 дней', 90: '90 дней' }, '45', 'Новинка — это', 'Сколько дней после выхода считать новинкой'],
      ['neo_rating_colors', 'trigger', null, true, 'Цветной рейтинг', 'Зелёный от 7.5, жёлтый от 6, красный ниже'],
      ['neo_zoom', 'trigger', null, false, 'Увеличение карточки в фокусе', 'Плавный zoom выбранного постера'],
      ['neo_glass', 'trigger', null, true, 'Стеклянные панели', 'Размытие под меню, настройками и окнами'],
      ['neo_end_time', 'trigger', null, true, 'Время окончания фильма', 'В карточке: «Закончится в 23:40», если начать сейчас'],
      ['neo_random', 'trigger', null, true, 'Пункт «Случайный фильм»', 'Подбирает хороший популярный фильм одним нажатием'],
      ['neo_recs', 'trigger', null, true, 'Умные рекомендации', 'Ряд «Для вас» на главной: подобрано по истории, лайкам и закладкам, без уже просмотренного'],
      ['neo_smart_bookmarks', 'trigger', null, true, 'Умные папки в избранном', 'Сами собираются: «Скоро выйдет», «Ещё не смотрели», «Лучшее из несмотренного», любимые жанры'],
      ['neo_smart_history', 'trigger', null, true, 'Умная история', 'История сама делится на ряды: сериалы, фильмы, лучшее и частые жанры'],
      ['neo_local_bookmarks', 'trigger', null, true, 'Закладки на устройстве',
        'Без лимита папок CUB: закладки и история хранятся на этом устройстве. При включении всё из CUB переносится сюда'],
      ['neo_autoupdate', 'trigger', null, true, 'Автообновление',
        'Зоря при каждом запуске сама проверяет, скачивает новую версию и предлагает установить'],
      ['neo_downloads', 'trigger', null, true, 'Загрузки', 'Скачивать фильмы и серии на это устройство, чтобы смотреть без интернета: в карточке «Скачать», в плеере ⤓ или долгим нажатием на файл торрента'],
      // both are shown first in Settings → Плеер; each is prepended, so the torrent one goes in before
      ['neo_voice', 'select', { auto: 'Авто: Google, если работает, иначе встроенный', offline: 'Встроенный (без Google, работает на любой приставке)' }, 'auto',
        'Голосовой ввод', 'Чем распознавать речь для поиска. Встроенный один раз скачивает голосовой модуль (40–80 МБ) и работает без сервисов Google'],
      ['neo_player_torrent', 'select', null, 'same', 'Плеер для торрентов', 'Чем открывать торренты (TorrServer): как для фильмов или свой плеер — DDD, Just Player, Just+, плеер Lampa или «Плеер Android»'],
      ['neo_player', 'select', null, 'inner', 'Тип плеера', 'Чем открывать фильмы: плеер Lampa, DDD Player и Just Player (встроены в Зорю, ничего ставить не нужно), Just+ (уже в Зоре, ставится одним нажатием) или «Плеер Android»'],
      ['neo_sleep', 'select', { 0: 'Выключен', 15: '15 минут', 30: '30 минут', 60: '1 час', 90: '1,5 часа', 120: '2 часа' }, '0',
        'Таймер сна', 'Остановит воспроизведение через выбранное время']
    ];

    if (!window.NeoNative) params = params.filter(function (p) { return p[0] !== 'neo_voice'; });
    if (!updater()) params = params.filter(function (p) { return p[0] !== 'neo_autoupdate'; });
    // downloads: phones, tablets and the computer app, never on TVs
    if (!DL || isTv === true) params = params.filter(function (p) { return p[0] !== 'neo_downloads'; });
    if (window.neoVoiceConfig) window.neoVoiceConfig();
    if (NN && NN.playersList) params.forEach(function (p) { if (p[0] === 'neo_player') p[2] = playerChoices(); else if (p[0] === 'neo_player_torrent') p[2] = torrentPlayerChoices(); });
    else params = params.filter(function (p) { return p[0] !== 'neo_player' && p[0] !== 'neo_player_torrent'; });
    if (NN && NN.iconGet) Lampa.Storage.set('neo_app_icon', NN.iconGet() || 'zorya');
    if (NN && NN.iconSet) params.push(['neo_app_icon', 'select', ICON_CHOICES, (NN.iconGet && NN.iconGet()) || 'zorya', 'Иконка приложения',
      'Как Зоря выглядит на главном экране телевизора или телефона']);

    params.forEach(function (p) {
      var param = { name: p[0], type: p[1], default: p[3] };
      if (p[2]) param.values = p[2];
      A.addParam({
        component: p[0] === 'neo_player' || p[0] === 'neo_player_torrent' ? 'player' : 'neo',
        prepend: p[0] === 'neo_player' || p[0] === 'neo_player_torrent',
        param: param,
        field: { name: p[4], description: p[5] },
        onChange: function () {
          if (p[0] === 'neo_app_icon') {
            if (NN.iconSet(field('neo_app_icon'))) Lampa.Noty.show('Иконка изменена. Лаунчер обновит её через несколько секунд');
          }
          else if (p[0] === 'neo_local_bookmarks') { if (on('neo_local_bookmarks')) moveBookmarksHere(); else Lampa.Favorite.read && Lampa.Favorite.read(); }
          else if (p[0] === 'neo_downloads') Lampa.Noty.show('Перезапустите Зоря ТВ, чтобы изменение применилось');
          else if (p[0] === 'neo_sleep') armSleep();
          else if (p[0] === 'neo_autoupdate') { if (on('neo_autoupdate')) checkUpdate(true); }
          else if (p[0] === 'neo_voice') { if (window.neoVoiceConfig) window.neoVoiceConfig(); }
          else if (p[0] === 'neo_player' || p[0] === 'neo_player_torrent') { var pk = field(p[0]); if (PLAYER_PKGS[pk] && !playerInstalled(pk)) installPlayer(pk); }
          else if (p[0] === 'neo_random') addMenuItem();
          else if (p[0] === 'neo_turbo') { applyTurbo(); applyLook(); }
          else applyLook();
        }
      });
    });
  }

  /* ------------------------------------------------------------ card prefetch */

  // Opening a film waits for its TMDB data and three CUB answers (reactions, discussion, metadata).
  // When the focus stays on a card for a moment, the same requests are sent ahead of time:
  //  - TMDB through Lampa's own TMDB source, so the answers land in Lampa's request cache
  //    (7 days, as Lampa itself caches them) and the film page reads them from there;
  //  - CUB through Lampa's CUB source; an answer (or a request still on its way) is handed to
  //    the film page once, within a minute, instead of asking the server again.
  var PREFETCH_DWELL = 450;
  var WEEK = 60 * 24 * 7; // Lampa's cache life is in minutes
  var CUB_SHARED = ['reactionsGet', 'discussGet', 'metadataGet'];
  var CUB_FRESH = 60000;
  var cubOriginal = {};
  var cubShared = {};

  function cubKey(name, params) {
    return name + ':' + params.method + ':' + params.id + ':' + (params.page || 1);
  }

  function shareCub() {
    var cub = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.cub;
    if (!cub || cub.__neoShared) return;
    cub.__neoShared = true;
    CUB_SHARED.forEach(function (name) {
      var original = cub[name];
      if (typeof original !== 'function') return;
      cubOriginal[name] = original;
      cub[name] = function (params, oncomplete, onerror) {
        var key = params && params.id ? cubKey(name, params) : '';
        var entry = key && cubShared[key];
        if (entry && Date.now() - entry.time < CUB_FRESH) {
          delete cubShared[key];
          if (entry.done) {
            if (entry.ok) setTimeout(function () { oncomplete(entry.data); }, 0);
            else return original.apply(this, arguments);
          } else entry.waiters.push([oncomplete, onerror]);
          return;
        }
        return original.apply(this, arguments);
      };
    });
  }

  function prefetchCub(name, params) {
    var original = cubOriginal[name];
    var key = cubKey(name, params);
    if (!original || (cubShared[key] && Date.now() - cubShared[key].time < CUB_FRESH)) return;
    var entry = cubShared[key] = { time: Date.now(), waiters: [], done: false };
    var finish = function (ok, data) {
      entry.done = true;
      entry.ok = ok;
      entry.data = data;
      entry.waiters.splice(0).forEach(function (w) {
        if (ok) w[0](data);
        else original(params, w[0], w[1]);
      });
    };
    try {
      original(params, function (data) { finish(true, data); }, function () { finish(false); });
    } catch (e) {
      delete cubShared[key];
    }
  }

  function prefetchFull(d) {
    var tmdb = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb;
    if (!tmdb || typeof tmdb.get !== 'function') return;
    var method = d.original_name ? 'tv' : 'movie'; // the same rule as Lampa's 'full' route
    var lang = String(Lampa.Storage.field('tmdb_lang') || 'en');
    var image = [lang.split(/[-_]/)[0], 'en', 'null'].filter(function (l, i, a) { return a.indexOf(l) === i; }).join(',');
    var base = method + '/' + d.id;
    var noop = function () {};
    var cache = { life: WEEK };
    var page = { page: 1 }; // the film page is opened with page 1, which is part of the request
    tmdb.get(base + '?append_to_response=content_ratings,release_dates,external_ids,keywords,alternative_titles,images&include_image_language=' + image, page, function (json) {
      // Requests that depend on the film itself: its collection and the current season.
      if (!json || !json.id) return;
      if (json.belongs_to_collection) tmdb.get('collection/' + json.belongs_to_collection.id, {}, noop, noop, cache);
      var utils = Lampa.Utils;
      if (method === 'tv' && utils && typeof utils.countSeasons === 'function') {
        tmdb.get('tv/' + json.id + '/season/' + utils.countSeasons(json), {}, noop, noop, { life: 60 * 24 * 3 });
      }
    }, noop, cache);
    tmdb.get(base + '/credits', page, noop, noop, cache);
    tmdb.get(base + '/recommendations', page, noop, noop, cache);
    tmdb.get(base + '/similar', page, noop, noop, cache);
    tmdb.get(base + '/videos', { langs: lang }, noop, noop, cache);
    if (lang !== 'en') tmdb.get(base + '/videos', { langs: 'en' }, noop, noop, cache);

    var params = { method: method, id: d.id, page: 1 };
    var settings = window.lampa_settings || {};
    if (!cubOff('reactions')) prefetchCub('reactionsGet', params);
    if (method === 'movie' && !cubOff('ai')) prefetchCub('metadataGet', params);
    if (!cubOff('discuss') && settings.account_use && Lampa.Lang && Lampa.Lang.selected && Lampa.Lang.selected(['ru', 'uk', 'be'])) prefetchCub('discussGet', params);
  }

  function prefetchCards() {
    shareCub();
    var timer = 0;
    var done = {};
    var count = 0;
    // Lampa fires "hover:focus" on the focused element without bubbling: listen in the capture phase.
    document.addEventListener('hover:focus', function (e) {
      clearTimeout(timer);
      var d = e.target && e.target.card_data;
      if (!d || !d.id || (d.source && d.source !== 'tmdb') || d.gender !== undefined || !turboOn()) return;
      var key = (d.original_name ? 'tv' : 'movie') + d.id;
      if ((done[key] && Date.now() - done[key] < CUB_FRESH) || count >= 300) return;
      timer = setTimeout(function () {
        done[key] = Date.now();
        count++;
        try { prefetchFull(d); } catch (err) {}
      }, PREFETCH_DWELL);
    }, true);
  }

  /* ------------------------------------------------------------ «Расширения» screen */

  // Same screen and remote navigation as Lampa's, with clearer cards: a state pill
  // (works / off / error), the plugin's host instead of a long link, a count in the title
  // and a visible "add" tile. Lampa keeps updating the cards; this only re-reads them.
  var EXT_STATE = {
    ok: 'Работает', off: 'Выключен', err: 'Ошибка', wait: 'Проверка…', on: 'Включён'
  };

  function extState(item) {
    var vis = function (sel) {
      var el = item.querySelector(sel);
      return el && !el.classList.contains('hide') ? el : null;
    };
    if (vis('.extensions__item-disabled')) return ['off', EXT_STATE.off];
    var code = vis('.extensions__item-code');
    if (code && code.classList.contains('error')) return ['err', EXT_STATE.err + ' ' + code.textContent.trim()];
    if (vis('.extensions__item-error')) return ['err', EXT_STATE.err];
    if (code && code.classList.contains('success')) return ['ok', EXT_STATE.ok];
    if (vis('.extensions__item-check')) return ['wait', EXT_STATE.wait];
    return ['on', EXT_STATE.on];
  }

  function extHost(text) {
    var m = /^\s*(?:https?:)?\/\/([^\/?#\s]+)/i.exec(text || '');
    return m ? m[1].replace(/^www\./, '') : '';
  }

  function decorateExtensions(root) {
    var items = root.querySelectorAll('.extensions__item:not(.extensions__item--recomend):not(.extensions__item--store)');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var st = extState(item);
      if (item.getAttribute('data-neo-state') !== st[0]) item.setAttribute('data-neo-state', st[0]);
      var pill = item.querySelector('.neo-ext-state');
      if (!pill) {
        pill = document.createElement('div');
        pill.className = 'neo-ext-state';
        var footer = item.querySelector('.extensions__item-footer');
        if (footer) footer.insertBefore(pill, footer.firstChild);
      }
      if (pill.textContent !== st[1]) pill.textContent = st[1];
      var descr = item.querySelector('.extensions__item-descr');
      var host = extHost(descr && descr.textContent);
      var chip = item.querySelector('.neo-ext-host');
      if (host) {
        if (!chip) {
          chip = document.createElement('div');
          chip.className = 'neo-ext-host';
          item.insertBefore(chip, item.querySelector('.extensions__item-footer'));
        }
        if (chip.textContent !== host) chip.textContent = host;
        item.classList.add('neo-ext--link');
      }
    }
    var store = root.querySelectorAll('.extensions__item--store');
    for (var k = 0; k < store.length; k++) {
      var card = store[k];
      var inc = card.querySelector('.extensions__item-included');
      var installed = !!(inc && !inc.classList.contains('hide'));
      var want = installed ? 'installed' : 'get';
      if (card.getAttribute('data-neo-store') !== want) card.setAttribute('data-neo-store', want);
      var tag = card.querySelector('.neo-ext-get');
      if (!tag) {
        tag = document.createElement('div');
        tag.className = 'neo-ext-get';
        var foot = card.querySelector('.extensions__item-footer');
        if (foot) foot.insertBefore(tag, foot.firstChild);
      }
      if (!card.querySelector('.neo-ext-icon') && window.neoIcon) {
        var nameEl = card.querySelector('.extensions__item-name');
        var info = nameEl && storeIndex[nameEl.textContent.trim()];
        var box = card.querySelector('.extensions__item-imagebox');
        if (info && box) {
          var ic = document.createElement('div');
          ic.className = 'neo-ext-icon';
          ic.innerHTML = window.neoIcon(info.icon_neo);
          if (info.color) ic.style.setProperty('--neo-ic', info.color);
          box.appendChild(ic);
          card.classList.add('neo-ext--icon');
        }
      }
      var label = installed ? 'Установлен' : 'Установить';
      if (tag.textContent !== label) tag.textContent = label;
    }
    var blocks = root.querySelectorAll('.extensions__block');
    for (var b = 0; b < blocks.length; b++) {
      var title = blocks[b].querySelector('.extensions__block-title');
      if (!title) continue;
      var n = blocks[b].querySelectorAll('.extensions__item').length;
      var count = title.querySelector('.neo-ext-count');
      if (!count) {
        count = document.createElement('span');
        count.className = 'neo-ext-count';
        title.appendChild(count);
      }
      var txt = n ? String(n) : '';
      if (count.textContent !== txt) count.textContent = txt;
    }
    var add = root.querySelector('.extensions__block-add');
    if (add && !add.querySelector('.neo-ext-add')) {
      var label = add.textContent.trim();
      add.textContent = '';
      add.innerHTML = '<div class="neo-ext-add"><div class="neo-ext-add__plus">+</div>' +
        '<div class="neo-ext-add__title"></div><div class="neo-ext-add__sub">по ссылке на .js</div></div>';
      add.querySelector('.neo-ext-add__title').textContent = label;
    }
    var head = root.querySelector('.head-backward');
    if (head && !root.querySelector('.neo-ext-hint')) {
      var hint = document.createElement('div');
      hint.className = 'neo-ext-hint';
      hint.textContent = 'OK на установленном плагине — включить, выключить, проверить или удалить. Ниже — магазин Зоря ТВ: OK — установить';
      head.parentNode.insertBefore(hint, head.nextSibling);
    }
  }

  function watchExtensions() {
    var timer = 0;
    var observer = null;
    var run = function () {
      timer = 0;
      var root = document.querySelector('.extensions');
      if (root) decorateExtensions(root);
    };
    var schedule = function () { if (!timer) timer = setTimeout(run, 60); };
    if (!Lampa.Extensions || !Lampa.Extensions.listener) return;
    Lampa.Extensions.listener.follow('open', function () {
      var root = document.querySelector('.extensions');
      if (!root || !window.MutationObserver) return;
      if (observer) observer.disconnect();
      observer = new MutationObserver(schedule);
      observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
      schedule();
    });
    Lampa.Extensions.listener.follow('close', function () {
      if (observer) observer.disconnect();
      observer = null;
    });
  }

  /* ------------------------------------------------------------ settings menu */

  // Each section of the settings menu gets its own coloured tile and a short line under the name.
  var SETTINGS_LOOK = {
    account: ['usersync', '#8b7cff', 'Аккаунт CUB: закладки и история на всех устройствах'],
    interface: ['layout', '#36d6c5', 'Размер, анимации, вид карточек'],
    content_rows: ['rows', '#ff8a5b', 'Какие ряды и каналы показывать на главной'],
    player: ['play', '#ff5d8f', 'Плеер, качество, субтитры'],
    parser: ['radar', '#ffb84d', 'Поиск раздач по трекерам'],
    server: ['server', '#4dabff', 'Адрес и настройки TorrServer'],
    tmdb: ['film', '#21d07a', 'Каталог фильмов, язык и прокси'],
    plugins: ['puzzle', '#b18cff', 'Плагины и магазин Зоря ТВ'],
    parental_control: ['lock', '#ff6b6b', 'PIN-код и ограничения'],
    data: ['database', '#5ec8f2', 'Кеш, память и очистка'],
    remote_configuration: ['cloud', '#9bd84a', 'Настроить с телефона или компьютера'],
    more: ['dots', '#9aa6b8', 'Остальные параметры'],
    neo: ['zorya', '#ffcf70', 'Тема, фон и функции Зоря ТВ']
  };

  function decorateSettings(root) {
    if (!window.neoIcon) return;
    var list = root.querySelectorAll('.settings-folder');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.getAttribute('data-neo-look')) continue;
      var look = SETTINGS_LOOK[el.getAttribute('data-component')] || ['plug', '#7c8aa5', ''];
      var icon = el.querySelector('.settings-folder__icon');
      if (!icon) continue;
      el.setAttribute('data-neo-look', '1');
      el.classList.add('neo-set');
      el.style.setProperty('--neo-ic', look[1]);
      icon.innerHTML = window.neoIcon(look[0]);
      var name = el.querySelector('.settings-folder__name');
      if (name && look[2] && !el.querySelector('.neo-set__descr')) {
        var d = document.createElement('div');
        d.className = 'neo-set__descr';
        d.textContent = look[2];
        name.appendChild(d);
      }
    }
  }

  // «Стартовая страница» offers only sections that exist: a menu section the user removed (Персоны,
  // Релизы…) is not offered; Фильмы, Сериалы, Аниме and Мультфильмы open without the menu too.
  function pruneStartPages() {
    try {
      var vals = Lampa.Params && Lampa.Params.values && Lampa.Params.values.start_page;
      if (!vals) return;
      var direct = { movie: 1, tv: 1, cartoon: 1, anime: 1 };
      Object.keys(vals).forEach(function (key) {
        var m = /^menu@(.+)$/.exec(key);
        if (!m || direct[m[1]]) return;
        if (!document.querySelector('.menu .selector[data-action="' + m[1] + '"]')) delete vals[key];
      });
      if (!vals[Lampa.Storage.get('start_page', 'main')]) Lampa.Storage.set('start_page', 'main');
    } catch (e) {}
  }

  function watchSettings() {
    if (!Lampa.Settings || !Lampa.Settings.listener) return;
    Lampa.Settings.listener.follow('open', function (e) {
      pruneStartPages();
      if (e && e.name !== 'main') return;
      var body = (e && e.body && e.body[0]) || document.querySelector('.settings__body');
      if (body) decorateSettings(body);
      // Plugins add their own sections a moment later.
      setTimeout(function () { var b = document.querySelector('.settings__body'); if (b) decorateSettings(b); }, 300);
    });
  }

  /* ------------------------------------------------------------ start */

  /* -------------------------------------------- search from the TV (Android app) */

  // «Окей Google, найди … в Зоря ТВ», the system search box, a film picked in the TV's search:
  // the app keeps the request until the page takes it (NeoNative.takeAction, once).
  var intentReady = false;
  function runIntent() {
    var nn = window.NeoNative;
    if (!intentReady || !nn || !nn.takeAction) return;
    // on a cold start Lampa opens its start page half a second after «ready»: the film goes on
    // top of it, not under it
    if (!Lampa.Activity.all().length) {
      if ((runIntent.waits = (runIntent.waits || 0) + 1) < 60) setTimeout(runIntent, 200);
      return;
    }
    var a;
    try { a = JSON.parse(nn.takeAction() || 'null'); } catch (e) { return; }
    if (!a) return;
    if (a.type === 'search') {
      var q = String(a.query || '').replace(/[<>"'`]/g, ' ').trim().slice(0, 200);
      if (!q || !Lampa.Search) return;
      try { Lampa.Search.close(); } catch (e) {}
      Lampa.Search.open({ input: q });
    } else if (a.type === 'card' && (a.method === 'movie' || a.method === 'tv') && /^\d{1,10}$/.test(String(a.id))) {
      var id = parseInt(a.id, 10);
      try { Lampa.Search.close(); } catch (e) {}
      Lampa.Activity.push({ url: '', component: 'full', id: id, method: a.method, card: { id: id, source: 'tmdb' }, source: 'tmdb' });
    }
  }
  window.zoryaIntent = runIntent;

  /* ---------------------------------------- TorrServer over http on the https site */

  // A page from https may not reach http://192.168…:8090 (the browser blocks it), so the site moves
  // to its http mirror (index.html). That used to happen only on the next start: a TorrServer typed
  // in stayed red until then. Now the move happens as soon as such an address is saved.
  function watchTorrServerHttp() {
    var hosts = { 'zorya-tv.pages.dev': 1, 'fikus-sup4ik.github.io': 1 };
    if (location.protocol !== 'https:' || !hosts[location.hostname] || window.__TAURI_INTERNALS__) return;
    var moving = false;
    Lampa.Storage.listener.follow('change', function (e) {
      if (moving || (e.name !== 'torrserver_url' && e.name !== 'torrserver_url_two')) return;
      var v = String(e.value || '').replace(/^\s+|\s+$/g, '');
      if (!v || /^https:/i.test(v)) return;
      try { if (localStorage.getItem('zorya_http_stay') === '1') return; localStorage.removeItem('zorya_http_last'); localStorage.setItem('zorya_http_ts_id', String(Date.now())); } catch (err) { return; }
      moving = true;
      Lampa.Noty.show('TorrServer работает по http — Зоря переходит на http-адрес, настройки сохранятся');
      setTimeout(function () { location.reload(); }, 1500);
    });
  }

  // Settings → TorrServer → «Проверить связь»: says in plain words why there is no connection and how
  // Зоря was opened, so a photo of the screen is enough to help. Nothing is sent anywhere.
  function addTorrServerCheck() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addParam) return;
    Lampa.SettingsApi.addParam({
      component: 'server',
      param: { name: 'neo_ts_check', type: 'static' },
      field: { name: 'Проверить связь с TorrServer', description: 'Покажет, отвечает ли сервер, а если нет — почему' },
      onRender: function (item) { item.on('hover:enter', checkTorrServer); }
    });
  }

  function checkTorrServer() {
    var url = String(torrServerUrl() || '').replace(/^\s+|\s+$/g, '');
    var https = location.protocol === 'https:';
    if (url && !/^https?:\/\//i.test(url)) url = (https ? 'https://' : 'http://') + url;
    var ua = navigator.userAgent;
    var chrome = parseInt((ua.match(/Chrome\/(\d+)/) || [])[1] || '0', 10);
    var tizen = (ua.match(/Tizen (\d+(?:\.\d+)?)/) || [])[1];
    var site = /^https?:$/.test(location.protocol) && !window.__TAURI_INTERNALS__;
    var how = window.__zorya_inside ? 'внутри программы Lampa' : window.__TAURI_INTERNALS__ ? 'приложение Зоря ТВ' : 'сайт';
    var started = Date.now();
    var done = false;

    function show(result) {
      if (done) return;
      done = true;
      var rows = [
        result,
        'Адрес: ' + (url ? url.replace(/\/\/[^\/@]*@/, '//') : 'не указан'),
        'Зоря открыта: ' + how + ' (' + location.protocol + '//' + (location.host || 'локально') + ')',
        'Устройство: ' + (tizen ? 'Tizen ' + tizen + ', ' : '') + 'Chromium ' + (chrome || '?') + ', ответ за ' + (Date.now() - started) + ' мс'
      ];
      var html = $('<div class="about"></div>');
      rows.forEach(function (t, i) { html.append($('<div style="margin-bottom:.8em"></div>').css('font-weight', i ? 400 : 700).text(t)); });
      var back = Lampa.Controller.enabled().name;
      function close() { Lampa.Modal.close(); Lampa.Controller.toggle(back); }
      Lampa.Modal.open({ title: 'Связь с TorrServer', html: html, size: 'medium', onBack: close, buttons: [{ name: 'Закрыть', onSelect: close }] });
    }

    if (!url) return show('Адрес TorrServer не указан. Пример: 192.168.0.10:8090');
    if (https && /^http:/i.test(url)) return show('Зоря открыта по https, а TorrServer — по http: устройство это запрещает.');
    var x = new XMLHttpRequest();
    try {
      x.open('GET', url.replace(/\/+$/, '') + '/echo', true);
      if (Lampa.Storage.field('torrserver_auth')) x.setRequestHeader('Authorization', 'Basic ' + btoa(unescape(encodeURIComponent(Lampa.Storage.get('torrserver_login') + ':' + Lampa.Storage.value('torrserver_password')))));
    } catch (e) { return show('Адрес TorrServer написан с ошибкой.'); }
    x.timeout = 8000;
    x.onload = function () {
      if (x.status === 401) return show('TorrServer отвечает, но не принял логин или пароль.');
      if (x.status !== 200) return show('По этому адресу ответила другая программа или ошибка: код ' + x.status + '.');
      show('TorrServer отвечает: ' + String(x.responseText || '').slice(0, 40));
    };
    x.ontimeout = function () { show('TorrServer не ответил за 8 секунд. Проверьте адрес и включено ли устройство с TorrServer.'); };
    x.onerror = function () {
      if (site && chrome >= 94 && !window.__zorya_inside) return show('Нет связи. Похоже, телевизор запрещает сайту обращаться к домашней сети: откройте Зорю плагином в программе Lampa.');
      // Lampa сама открыта страницей из интернета: новые телевизоры не пускают её в домашнюю сеть
      if (site && chrome >= 94 && !/^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)) return show('Нет связи. Программа Lampa открыта с сайта ' + location.hostname + ', телевизор может запрещать ей домашнюю сеть. Проверьте, работает ли TorrServer в самой Lampa.');
      show('Нет связи. Проверьте, что адрес верный, TorrServer запущен и телевизор в той же сети.');
    };
    x.send();
  }

  /* ------------------------------------ first screen: its requests start with the page */

  // index.html starts the first screen's requests (the TMDB/CUB addresses Lampa asked for last
  // time) at the very beginning, while the scripts still load. Here Lampa's own $.ajax call for
  // such an address takes that response (once) instead of asking again; on any failure the
  // normal request runs. The list is recorded on every start, so it follows the user's settings.
  function watchFirstScreen() {
    if (!window.$ || !$.ajax || $.ajax.__neo) return;
    var orig = $.ajax;
    var API = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/3\//i; // TMDB catalogue only (also via proxies), never metrics or ads
    var rec = [];
    var recording = true;
    function save() {
      if (!recording) return;
      recording = false;
      try { if (rec.length) localStorage.setItem('neo_prefetch', JSON.stringify({ t: Date.now(), urls: rec.slice(0, 6) })); } catch (e) {}
    }
    var wrapped = function (url, opts) {
      var o = typeof url === 'object' ? url : opts;
      var u = typeof url === 'string' ? url : o && o.url;
      var get = o && !o.data && (!o.type || /^get$/i.test(o.type)) && (o.dataType || 'json') === 'json';
      if (get && typeof u === 'string' && API.test(u)) {
        if (recording && rec.length < 6 && rec.indexOf(u) < 0) rec.push(u);
        var pre = window.__neoPre && window.__neoPre[u];
        if (pre && Date.now() - (window.__neoPreAt || 0) < 20000) {
          delete window.__neoPre[u];
          var self = this, args = arguments;
          pre.then(function (text) { return JSON.parse(text); }).then(function (data) {
            setTimeout(function () {
              if (o.success) o.success.call(o.context || o, data, 'success', null);
              if (o.complete) o.complete.call(o.context || o, null, 'success');
            }, 0);
          }, function () { orig.apply(self, args); });
          return { abort: function () {}, readyState: 1 };
        }
      }
      return orig.apply(this, arguments);
    };
    wrapped.__neo = true;
    $.ajax = wrapped;
    // the first screen's rows: what is asked until its cards are up (and a moment after), at most 8 s
    var tries = 0;
    var poll = setInterval(function () {
      if (document.querySelector('.activity--active .card') || ++tries > 40) {
        clearInterval(poll);
        setTimeout(save, 1500);
      }
    }, 200);
  }

  function start() {
    refreshNN();
    hookImages();
    hookExitDialog();
    addSettings();
    addRecommendations();
    addSmartBookmarks();
    addSmartHistory();
    autoMoveBookmarks(0);
    // TVs have 2–3 GB for everything: Lampa keeps 5 old pages with all their posters in memory.
    // On Android keep 3 unless the user chose a number in «Остальное».
    if (window.NeoNative && localStorage.getItem('pages_save_total') === null) Lampa.Storage.set('pages_save_total', '3');
    addLongPressDownload();
    watchPlayerForDownloads();
    watchPlayerForResume();
    watchTorrentsForDownloads();
    watchTorrServerHttp();
    addTorrServerCheck();
    addPluginsOn();
    addUpdateCheck();
    tellSignedOut();
    askOffPlugins();
    addCollections();
    watchFirstScreen();
    // new version: a check a little after the start and then every hour
    setTimeout(function () { checkUpdate(false); }, 25000); // after the start and its plugins
    setInterval(function () { checkUpdate(false); }, 3600 * 1000);
    applyTurbo();
    applyLook();
    watchCards();
    Lampa.Listener.follow('full', onFull);
    Lampa.Storage.listener.follow('change', function (e) {
      if (e.name && e.name.indexOf('neo_') === 0 && e.name !== 'neo_sleep') applyLook();
    });
    prefetchCards();
    hookStore();
    watchExtensions();
    watchSettings();
    Lampa.Listener.follow('menu', function (e) { if (e.type === 'start') { dropCubMenu(e.body); setTimeout(function () { addDownloadsMenu(); addSupportMenu(); }, 0); } });
    var ready = function () {
      intentReady = true;
      setTimeout(runIntent, 300);
      dropCubMenu(document.querySelector('.menu'));
      saveBootScripts();
      addMenuItem();
      addDownloadsMenu();
      addSupportMenu();
      // plugins may rebuild the menu after start: the item is put back
      var tries = 0;
      var keep = setInterval(function () {
        addDownloadsMenu();
        addSupportMenu();
        if (++tries > 40) clearInterval(keep);
      }, 1500);
      addHeadButton();
      Lampa.Storage.set('neo_sleep', '0');
    };
    if (window.appready) ready();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') ready(); });
  }


  /* ------------------------------------------------------------ boot screen */

  // The NEO boot screen (#neo-boot, inline in index.html) mirrors Lampa's real loading status
  // and fades out the moment Lampa shows its interface: no artificial delay.
  (function bootScreen() {
    var boot = document.getElementById('neo-boot');
    if (!boot) return;
    // the same splash again for a start from the icon while Зоря is in memory (zoryaFreshStart)
    window.__neoBootTpl = boot.cloneNode(true);
    var label = boot.querySelector('.nb-status');
    var started = Date.now();
    var last = '';
    var shownAt = 0;
    var settled = 0;
    var sawLoad = false;
    var timeline = window.__neoTimeline = [];
    // Every loading status of Lampa with its exact time (for measuring the start).
    var watch = null;
    var seen = {};
    try {
      watch = new MutationObserver(function () {
        var st = document.querySelector('.lp-status');
        var t = st && st.textContent;
        if (t && (!timeline.length || timeline[timeline.length - 1][1] !== '·' + t)) timeline.push([Math.round(performance.now()), '·' + t]);
        if (!seen.cards && document.querySelector('.activity--active .card')) { seen.cards = 1; timeline.push([Math.round(performance.now()), 'cards']); }
        // The first cards are on the screen: away with the splash at once, not at the next check.
        if (seen.cards && !hidden && (window.show_app || window.appready)) {
          var a0 = document.querySelector('.activity--active');
          if (a0 && !/activity--load/.test(a0.className)) hide();
        }
        if (!seen.poster && document.querySelector('.activity--active .card--loaded')) { seen.poster = 1; timeline.push([Math.round(performance.now()), 'poster']); }
        var acts = document.querySelectorAll('.activity');
        var st2 = 'acts:' + acts.length + (document.querySelector('.activity--active.activity--load') ? ' load' : '') + (document.querySelector('.activity--load') ? ' anyload' : '');
        if (st2 !== seen.st) { seen.st = st2; timeline.push([Math.round(performance.now()), st2]); }
      });
      watch.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
    var hidden = false;
    var timer = 0;
    function hide() {
      if (hidden) return;
      hidden = true;
      clearInterval(timer);
      timeline.push([Math.round(performance.now()), 'app shown']);
      setTimeout(function () { if (watch) watch.disconnect(); }, 3000);
      boot.classList.add('nb-hide');
      // Android's launch picture is no longer needed behind the page (see index.html, .nb-native)
      document.documentElement.classList.remove('nb-native');
      setTimeout(function () { if (boot.parentNode) boot.parentNode.removeChild(boot); }, 450);
    }
    timer = setInterval(function () {
      var step = document.querySelector('.lp-step');
      var status = document.querySelector('.lp-status');
      var text = [step && step.textContent, status && status.textContent].filter(Boolean).join(' · ');
      if (text && text !== last) {
        last = text;
        if (label) label.textContent = text;
        timeline.push([Math.round(performance.now()), text]);
      }
      // First start on a new device: Lampa asks for the language before anything else.
      var asking = false;
      try { asking = !!(window.Lampa && Lampa.Controller && Lampa.Controller.enabled().name === 'language'); } catch (e) {}
      // Stay over the page until the first screen has finished loading, so Lampa's own spinner is never seen.
      var ready = window.show_app || window.appready;
      if (ready && !shownAt) shownAt = Date.now();
      // Lampa marks a screen that is still loading with .activity--load (that is its spinner).
      var act = document.querySelector('.activity--active');
      // On a slow TV the screen exists for a moment before its loading starts: wait until the loading
      // has been seen and is over, or the screen already shows cards.
      if (act && /activity--load/.test(act.className)) sawLoad = true;
      var done = !!act && !/activity--load/.test(act.className) && (sawLoad || !!act.querySelector('.card'));
      settled = ready && done ? settled + 1 : 0;
      if (settled >= 2 || (ready && Date.now() - shownAt > 10000) || asking || Date.now() - started > 30000) hide();
    }, 60);
  })();

  (function wait() {
    if (window.Lampa && Lampa.SettingsApi && Lampa.Listener && Lampa.Storage && document.body) start();
    else setTimeout(wait, 50);
  })();
})();
