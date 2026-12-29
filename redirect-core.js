/*
 * Lampa plugin: «Нова адреса Lampa»
 * Налаштування → Нова адреса Lampa → «Встановити нову адресу».
 *
 * - Lampa для ПК (Electron, Lampa.exe): адреса змінюється через electronAPI.store('lampaUrl')
 *   і запам'ятовується — наступні запуски вже з нової адреси.
 * - LG webOS, Samsung Tizen, Android, браузер: перехід на нову адресу (window.location.href).
 * - Акаунт CUB передається в частині адреси після # (на сервер не надсилається).
 *
 * Чистий ES5 — для старих телевізорів.
 */
(function () {
    'use strict';

    if (window.__zorya_redirect_core) return;
    window.__zorya_redirect_core = true;

    var DEFAULT_URL = 'https://zorya-tv.pages.dev/';
    var COMPONENT = 'zorya_new_address';
    var URL_PARAM = 'zorya_new_url';

    var icon = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M14 4h6v6M20 4l-9 9M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" ' +
        'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    // ---------- Адреса ----------
    function normalize(url) {
        url = String(url || '').replace(/^\s+|\s+$/g, '');
        if (!url) return DEFAULT_URL;
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
        if (!/\/$/.test(url) && url.split('/').length <= 3) url += '/';
        return url;
    }

    var PERM = 'zorya_new_permanent';     // 'true' — завжди відкривати нову адресу
    var SENT = 'zorya_new_account_sent';  // акаунт уже передано — більше не передаємо

    function lsSet(name, value) {
        try { window.localStorage.setItem(name, value); } catch (e) {}
    }

    function getUrl() {
        var v = null;
        try { v = window.localStorage.getItem(URL_PARAM); } catch (e) {}
        return normalize(v || DEFAULT_URL);
    }

    // Журнал для діагностики: що плагін зробив під час останнього запуску
    function log(text) {
        var d = new Date();
        var t = d.getDate() + '.' + (d.getMonth() + 1) + ' ' + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
        lsSet('zorya_new_log', t + ' — ' + text);
    }

    function isPermanent() {
        return lsGet(PERM) === 'true';
    }

    function setPermanent(on) {
        lsSet(PERM, on ? 'true' : 'false');
        try { if (window.Lampa && Lampa.Storage) Lampa.Storage.set(PERM, on ? true : false); } catch (e) {}
        lsSet(PERM, on ? 'true' : 'false');
    }

    // ---------- Акаунт CUB -> #zorya_move=... ----------
    function lsGet(name) {
        try { return window.localStorage.getItem(name); } catch (e) { return null; }
    }

    function b64url(str) {
        var b = window.btoa(unescape(encodeURIComponent(str)));
        return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function withAccount(url) {
        try {
            var acc = lsGet('account');
            if (!acc) return url;
            var parsed = JSON.parse(acc);
            if (!parsed || !parsed.token) return url;
            var data = { v: 1, a: acc };
            var email = lsGet('account_email');
            var user = lsGet('account_user');
            if (email) data.e = email;
            if (user) data.u = user;
            return url.split('#')[0] + '#zorya_move=' + b64url(JSON.stringify(data));
        } catch (e) {
            return url;
        }
    }

    // ---------- Зоря всередині програми Lampa (Samsung, LG) ----------
    // Програма Lampa на телевізорі працює зі своєї локальної сторінки (file://), тому їй можна звертатися
    // до TorrServer за домашньою адресою. Після переходу на сайт телевізор це забороняє (https — завжди,
    // http — на Tizen 7+ / Chromium 94+). Тому Зоря завантажується в цю ж локальну сторінку, без переходу:
    // працюють TorrServer, плеєр телевізора та налаштування Lampa.
    // Деякі збірки Lampa відкривають http://lampa.mx — там теж лишаємось на місці: що дозволено Lampa, дозволено й Зорі.
    function canOpenInside() {
        var p = '', a = '';
        try { p = String(window.location.protocol || ''); a = String(navigator.userAgent || ''); } catch (e) {}
        // Lampa, відкрита з https-сайту: звідти до http-адреси TorrServer не можна нікому, тому — перехід на сайт Зорі,
        // а він сам веде на http-дзеркало
        if (p === 'https:') return false;
        return /^(file|app|widget|wgt):$/i.test(p) || !!window.tizen || !!window.webapis || !!window.webOS ||
            /tizen|web0s|webos|smart-?tv/i.test(a) && !/android/i.test(a);
    }

    // Порожнє вікно для порівняння: чого в ньому немає, те додали стара Lampa та її плагіни.
    function cleanWindow() {
        try {
            var f = document.createElement('iframe');
            f.style.display = 'none';
            document.documentElement.appendChild(f); // зникне разом зі старою сторінкою
            return f.contentWindow || null;
        } catch (e) { return null; }
    }

    // Позначкою «вже запущено» буває не лише true, а й 1, рядок або список завантаженого ({} чи []).
    function isMark(v) {
        if (typeof v === 'number' || typeof v === 'string') return true;
        if (!v || typeof v !== 'object') return false;
        var p = Object.getPrototypeOf(v);
        return p === Object.prototype || p === Array.prototype || p === null;
    }

    // Прибираємо сліди старої Lampa: таймери, її саму та позначки плагінів. З позначкою, що лишилась, плагін
    // у Зорі вважав себе вже запущеним і мовчки не працював. Функцій та системних об'єктів телевізора
    // (xwalk, tizen…) не чіпаємо: без них не працює плеєр.
    function cleanOldApp() {
        var i, last = window.setTimeout(function () {}, 0);
        for (i = 1; i <= last; i++) { window.clearTimeout(i); window.clearInterval(i); }
        var empty = cleanWindow();
        var names = Object.keys(window);
        for (i = 0; i < names.length; i++) {
            var n = names[i];
            if (/^(\d+$|__zorya|tizen|webapis|webos|palm|xwalk|samsung|sef|lge|netcast|toast)/i.test(n)) continue;
            try {
                var d = Object.getOwnPropertyDescriptor(window, n);
                if (!d || !('value' in d)) continue; // вбудоване у браузер
                var mark = d.value === true || (empty && !(n in empty) && isMark(d.value));
                // app_time_launch, appready, show_app: з ними Зоря вважає, що вже запущена, і не стартує
                if (!mark && !/^(Lampa|lampa_settings|show_app|appready|app_time_\w+)$/.test(n)) continue;
                if (!delete window[n]) window[n] = undefined;
            } catch (e) { try { window[n] = undefined; } catch (e2) {} }
        }
    }

    // З'єднання старої Lampa із сервером CUB: запам'ятовуємо, щоб закрити перед Зорею.
    // Інакше стара копія й далі отримувала б події та сама перепідключалась.
    var sockets = [];
    var socketsDead = false;
    function watchSockets() {
        var Real = window.WebSocket;
        if (!Real || !canOpenInside()) return;
        function Watched(url, protocols) {
            var s = protocols === undefined ? new Real(url) : new Real(url, protocols);
            if (socketsDead) return s;
            ['open', 'message', 'error', 'close'].forEach(function (type) {
                s.addEventListener(type, function (e) { if (socketsDead) e.stopImmediatePropagation(); });
            });
            sockets.push(s);
            return s;
        }
        Watched.prototype = Real.prototype;
        ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k, i) { Watched[k] = i; });
        Watched.restore = function () { window.WebSocket = Real; };
        try { window.WebSocket = Watched; } catch (e) {}
    }

    function closeSockets() {
        socketsDead = true;
        try { if (window.WebSocket.restore) window.WebSocket.restore(); } catch (e) {}
        sockets.forEach(function (s) { try { s.close(); } catch (e) {} });
        sockets = [];
    }

    // Ті самі файли Зорі на запасних адресах: якщо основна не відповіла, беремо звідти.
    // Остання — без https: на старих телевізорах бувають застарілі сертифікати.
    var RESERVE = ['https://fikus-sup4ik.github.io/zorya-tv/', 'http://zorya-tv.duckdns.org/'];

    // done('ok') — Зорю відкрито тут; done('other') — за адресою інший сайт, потрібен звичайний перехід;
    // done('fail') — жодна адреса не відповіла, лишаємось у Lampa. stopped() — користувач скасував.
    function openInside(url, done, stopped) {
        var list = [url.split('#')[0].split('?')[0]];
        if (list[0] === DEFAULT_URL) list = list.concat(RESERVE);
        var n = 0;

        function next() {
            if (stopped && stopped()) return;
            if (n >= list.length) return done('fail');
            var base = list[n++];
            var finished = false;
            var x = new XMLHttpRequest();
            function fail() { if (!finished) { finished = true; next(); } }
            try {
                x.open('GET', base + '?inside=' + Math.random(), true);
                x.timeout = 10000;
                x.onerror = x.ontimeout = x.onabort = fail;
                x.onload = function () {
                    if (finished) return;
                    var html = String(x.responseText || '');
                    if (x.status !== 200) return fail();
                    finished = true;
                    if (html.indexOf('window.zorya_tv = true') < 0 || !/<head[^>]*>/i.test(html)) return n > 1 ? next() : done('other');
                    if (stopped && stopped()) return;
                    replacePage(base, html);
                };
                x.send();
            } catch (e) { fail(); }
        }

        function replacePage(base, html) {
            // відносні файли — із сайту; адресу сторінки (file://) змінювати не можна, тож історія без адрес
            var head = '<base href="' + base.replace(/"/g, '%22') + '"><script>(function(){var h=window.history;' +
                '["pushState","replaceState"].forEach(function(k){var f=History.prototype[k];' +
                'h[k]=function(s,t){try{return f.call(h,s,t||"")}catch(e){}}})})();<\/script>';
            log('Зорю відкрито всередині програми Lampa');
            done('ok');
            // Стара Lampa могла ще не догрузитись (повільний телевізор): не даємо їй стартувати поверх Зорі
            // і зупиняємо всі її завантаження, а вже потім міняємо сторінку.
            try { if (!window.app_time_launch) window.app_time_launch = Date.now(); } catch (e) {}
            closeSockets();
            try { window.stop(); } catch (e) {}
            setTimeout(function () {
                try { cleanOldApp(); } catch (e) {}
                window.__zorya_inside = true;
                document.open();
                document.write(html.replace(/<head[^>]*>/i, function (m) { return m + head; }));
                document.close();
            }, 60);
        }

        next();
    }

    // ---------- Встановити ----------
    function noty(text) {
        try { Lampa.Noty.show(text); } catch (e) {}
    }

    // Чи відповідає адреса взагалі. Помилка в адресі (такого сайту немає) — не переходимо,
    // інакше Lampa при кожному запуску відкривала б порожню сторінку з помилкою.
    // Без fetch (дуже старі ТВ) перевірити не можна — тоді переходимо, як раніше.
    function checkUrl(url, done) {
        var finished = false;
        function finish(ok) { if (!finished) { finished = true; done(ok); } }
        if (!window.fetch) return finish(true);
        setTimeout(function () { finish(false); }, 7000);
        try {
            window.fetch(url.split('#')[0], { mode: 'no-cors', cache: 'no-store' })
                .then(function () { finish(true); }, function () { finish(false); });
        } catch (e) { finish(true); }
    }

    function apply() {
        var url = getUrl();
        noty('Перевіряємо адресу: ' + url);
        if (canOpenInside()) return applyChecked(); // адреси (і запасні) перевірить openInside
        checkUrl(url, function (ok) {
            if (ok) return applyChecked();
            log('адреса не відповідає: ' + url + ', нічого не змінено');
            noty('Адреса не відповідає: ' + url + '. Перевірте, чи правильно написано');
        });
    }

    function applyChecked() {
        var url = getUrl();
        var full = lsGet(SENT) === 'true' ? url : withAccount(url);

        setPermanent(true);
        if (full !== url) lsSet(SENT, 'true');

        noty('Встановлюємо: ' + url);

        // Lampa для ПК (Electron): переходи сторінки там заблоковані, змінюємо адресу самого застосунку
        var api = window.electronAPI;
        if (api && api.store && api.store.set) {
            try {
                // зберігаємо чисту адресу (без даних акаунта після #) — вона запам'ятовується в config.json
                var p = api.store.set('lampaUrl', url);
                if (p && p.then) p.then(null, function () { window.location.href = full; });
                return;
            } catch (e) {}
        }

        log('натиснуто «Встановити», автоперехід увімкнено');

        // Телевізори, Android, браузер. Пауза — щоб ТВ встиг зберегти налаштування
        setTimeout(function () {
            function leave() {
                try {
                    window.location.href = full;
                } catch (e) {
                    try { window.location.replace(full); } catch (e2) {}
                }
            }
            if (!canOpenInside()) return leave();
            openInside(url, function (r) {
                if (r === 'other') leave();
                if (r === 'fail') {
                    log('адреса не відповідає: ' + url + ', залишаюсь тут');
                    noty('Адреса не відповідає: ' + url + '. Перевірте інтернет і спробуйте ще раз');
                }
            });
        }, 600);

        if (!canOpenInside()) setTimeout(function () {
            noty('Не вдалося перейти автоматично. Відкрийте вручну: ' + url);
        }, 6000);
    }

    // ---------- Налаштування ----------
    function addSettings() {
        Lampa.SettingsApi.addComponent({
            component: COMPONENT,
            name: 'Нова адреса Lampa',
            icon: icon
        });

        Lampa.SettingsApi.addParam({
            component: COMPONENT,
            param: {
                name: URL_PARAM,
                type: 'input',
                values: '',
                placeholder: DEFAULT_URL,
                'default': DEFAULT_URL
            },
            field: {
                name: 'Адреса',
                description: 'За замовчуванням: ' + DEFAULT_URL
            }
        });

        Lampa.SettingsApi.addParam({
            component: COMPONENT,
            param: {
                name: 'zorya_new_apply',
                type: 'static'
            },
            field: {
                name: 'Встановити нову адресу',
                description: 'Натисніть, щоб перейти на нову адресу Lampa разом з акаунтом'
            },
            onRender: function (item) {
                item.on('hover:enter', apply);
            }
        });

        Lampa.SettingsApi.addParam({
            component: COMPONENT,
            param: {
                name: 'zorya_new_status',
                type: 'static'
            },
            field: {
                name: 'Стан',
                description: 'Автоперехід: ' + (isPermanent() ? 'увімкнено' : 'вимкнено') +
                    '. Останній запуск: ' + (lsGet('zorya_new_log') || 'ще не було')
            }
        });

        Lampa.SettingsApi.addParam({
            component: COMPONENT,
            param: {
                name: PERM,
                type: 'trigger',
                'default': false
            },
            field: {
                name: 'Завжди відкривати нову адресу',
                description: 'Вмикається кнопкою вище. Щоб скасувати під час запуску — натисніть «Назад» або «Вниз»'
            }
        });
    }

    function start() {
        try { addSettings(); } catch (e) { console.log('zorya-new-address', e); }
        // друга спроба після запуску Lampa
        try { autoRedirect('після запуску Lampa'); } catch (e) {}
    }

    // ---------- Автоперехід при кожному запуску (після натискання кнопки) ----------
    var host = '';
    try { host = String(window.location.hostname || '').toLowerCase(); } catch (e) {}

    function sameAsTarget() {
        var t = getUrl().replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
        return t === host;
    }

    var redirectStarted = false;

    function autoRedirect(when) {
        if (redirectStarted) return;
        // усередині самої Зорі (і на її http-дзеркалі) нікуди не переходимо — інакше по колу
        if (window.zorya_tv || sameAsTarget()) return;
        if (!isPermanent()) {
            log('плагін запущено (' + when + '), автоперехід вимкнено');
            return;
        }
        redirectStarted = true;
        log('плагін запущено (' + when + '), відкриваю нову адресу');

        // Lampa для ПК: адреса вже збережена в самій програмі — просто перевіряємо, що вона нова
        var api = window.electronAPI;
        if (api && api.store && api.store.set) {
            try { api.store.set('lampaUrl', getUrl()); } catch (e) {}
            return;
        }

        var cancelled = false;
        var box = null;
        var BACK = { 8: 1, 27: 1, 40: 1, 461: 1, 10009: 1, 29461: 1 }; // Backspace, Esc, Вниз, LG/Samsung «Назад»

        function onKey(e) {
            var code = e.keyCode || e.which;
            if (!BACK[code]) return;
            cancelled = true;
            setPermanent(false);
            log('автоперехід скасовано кнопкою');
            document.removeEventListener('keydown', onKey, true);
            if (box && box.parentNode) box.parentNode.removeChild(box);
            if (e.preventDefault) e.preventDefault();
            noty('Автоперехід вимкнено. Увімкнути: Налаштування → Нова адреса Lampa');
        }
        document.addEventListener('keydown', onKey, true);

        function show() {
            if (!document.body || cancelled) return;
            box = document.createElement('div');
            box.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483647;' +
                'background:#0d0d12;color:#fff;font-family:Arial,Helvetica,sans-serif;text-align:center;' +
                'padding-top:38vh;box-sizing:border-box;font-size:2em';
            box.innerHTML = 'Відкриваємо нову адресу Lampa…' +
                '<div style="font-size:0.55em;opacity:0.6;margin-top:1em">«Назад» або «Вниз» — залишитись тут</div>';
            document.body.appendChild(box);
        }
        if (document.body) show();
        else document.addEventListener('DOMContentLoaded', show, false);

        var url = getUrl();
        var waited = false;
        var reachable = null;
        function go() {
            if (cancelled || !waited || reachable === null) return;
            if (!reachable) return stay();
            function leave() {
                try { window.location.href = url; } catch (e) {
                    try { window.location.replace(url); } catch (e2) {}
                }
            }
            if (!canOpenInside()) return leave();
            openInside(url, function (r) {
                if (r === 'other') leave();
                if (r === 'fail') stay();
            }, function () { return cancelled; });
        }
        function stay() {
            document.removeEventListener('keydown', onKey, true);
            if (box && box.parentNode) box.parentNode.removeChild(box);
            log('адреса не відповідає: ' + url + ', залишаюсь тут');
            noty('Адреса ' + url + ' не відповідає — залишаюсь тут. Змінити: Налаштування → Нова адреса Lampa');
        }
        if (canOpenInside()) reachable = true; // адреси (і запасні) перевірить openInside
        else checkUrl(url, function (ok) { reachable = ok; go(); });
        // час, щоб натиснути «Назад» або «Вниз»
        setTimeout(function () { waited = true; go(); }, 1500);
    }

    if (!window.zorya_tv) watchSockets();
    try { autoRedirect('під час завантаження'); } catch (e) {}

    if (window.appready) start();
    else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') start();
        });
    }
})();
