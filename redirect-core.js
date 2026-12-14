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

    function getUrl() {
        return normalize(Lampa.Storage.get(URL_PARAM, DEFAULT_URL));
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

    // ---------- Встановити ----------
    function noty(text) {
        try { Lampa.Noty.show(text); } catch (e) {}
    }

    function apply() {
        var url = getUrl();
        var full = withAccount(url);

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

        // Телевізори, Android, браузер
        try {
            window.location.href = full;
        } catch (e) {
            try { window.location.replace(full); } catch (e2) {}
        }

        setTimeout(function () {
            noty('Не вдалося перейти автоматично. Відкрийте вручну: ' + url);
        }, 5000);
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
    }

    function start() {
        try { addSettings(); } catch (e) { console.log('zorya-new-address', e); }
    }

    if (window.appready) start();
    else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') start();
        });
    }
})();
