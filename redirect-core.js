/*
 * Lampa plugin: автоматичний перехід на нову адресу + перенесення акаунта CUB
 * Нова адреса: https://zorya-tv.pages.dev/
 *
 * Акаунт передається в частині адреси після # (вона НЕ надсилається на сервер),
 * нова сторінка одразу записує його собі і стирає # з адреси.
 *
 * Чистий ES5 (без =>, let/const, шаблонних рядків) — для LG webOS 3.x+,
 * Samsung Tizen 2.4+, Android WebView, MSX, браузерів ПК.
 */
(function () {
    'use strict';

    var TARGET = 'https://zorya-tv.pages.dev/';
    var TARGET_HOST = 'zorya-tv.pages.dev';
    var FALLBACK_DELAY = 4000; // якщо за 4 с ми досі тут — показуємо меню

    if (window.__zorya_redirect_core) return;
    window.__zorya_redirect_core = true;

    // ---------- На новій адресі нічого не робимо (немає петлі) ----------
    var currentHost = '';
    try { currentHost = String(window.location.hostname || '').toLowerCase(); } catch (e) {}
    if (currentHost === TARGET_HOST) return;

    // ---------- Уже нова збірка Зоря ТВ (ПК-застосунок, APK, веб) — нікуди не переходимо ----------
    // Плагін може потрапити сюди через синхронізацію плагінів акаунта CUB.
    // Виняток — стара веб-адреса на GitHub Pages, з якої саме і треба перейти.
    var OLD_ZORYA_HOSTS = { 'fikus-sup4ik.github.io': 1 };
    // window.zorya_tv ставить index.html нового сайту; __TAURI__ — ПК-застосунок
    var isZoryaBuild = !!(window.zorya_tv || window.__TAURI_INTERNALS__ || window.__TAURI__);
    if (isZoryaBuild && !OLD_ZORYA_HOSTS[currentHost]) return;

    // ---------- Платформа ----------
    var ua = '';
    try { ua = String(navigator.userAgent || ''); } catch (e) {}
    var isWebOS = !!(window.PalmSystem || window.webOS || /web0s|webos|netcast/i.test(ua));
    var isTizen = !!(window.tizen || /tizen/i.test(ua));
    var isAndroidApp = typeof window.AndroidJS !== 'undefined';

    // ---------- Акаунт: збираємо з localStorage ----------
    function lsGet(name) {
        try { return window.localStorage.getItem(name); } catch (e) { return null; }
    }

    function b64url(str) {
        var b = window.btoa(unescape(encodeURIComponent(str)));
        return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function buildUrl() {
        try {
            var acc = lsGet('account');
            if (!acc) return TARGET;
            var parsed = JSON.parse(acc);
            if (!parsed || !parsed.token) return TARGET;

            var data = { v: 1, a: acc };
            var email = lsGet('account_email');
            var user = lsGet('account_user');
            if (email) data.e = email;
            if (user) data.u = user;

            return TARGET + '#zorya_move=' + b64url(JSON.stringify(data));
        } catch (e) {
            return TARGET;
        }
    }

    var URL_TO = buildUrl();
    var hasAccount = URL_TO !== TARGET;

    // ---------- Екран "Переходимо..." ----------
    var overlay = null;

    function onBodyReady(fn) {
        if (document.body) return fn();
        document.addEventListener('DOMContentLoaded', fn, false);
    }

    function showOverlay(html) {
        onBodyReady(function () {
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'zorya-redirect-overlay';
                overlay.style.cssText =
                    'position:fixed;left:0;top:0;width:100%;height:100%;' +
                    'z-index:2147483647;background:#0d0d12;color:#fff;' +
                    'font-family:Arial,Helvetica,sans-serif;text-align:center;' +
                    'padding-top:28vh;box-sizing:border-box;';
                document.body.appendChild(overlay);
            }
            overlay.innerHTML = html;
        });
    }

    function hideOverlay() {
        if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        overlay = null;
    }

    function overlayText(sub) {
        return '<div style="font-size:2.6em;font-weight:bold;margin-bottom:0.6em">Lampa переїхала</div>' +
            '<div style="font-size:1.6em;opacity:0.85;margin-bottom:0.8em">Нова адреса:</div>' +
            '<div style="font-size:2em;color:#ffc94a;margin-bottom:1.2em">' + TARGET + '</div>' +
            '<div style="font-size:1.3em;opacity:0.7;margin-bottom:1.5em">' + sub + '</div>' +
            '<div style="font-size:1.1em;opacity:0.5">«Назад» / Esc — закрити</div>' +
            '<div style="font-size:0.9em;opacity:0.35;margin-top:0.6em">Зараз: ' + currentHref() + '</div>';
    }

    function currentHref() {
        try {
            return String(window.location.href || '').split('#')[0]
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        } catch (e) { return ''; }
    }

    // «Назад» / Esc закриває екран будь-коли, OK — повторює перехід
    var closed = false;

    // ---------- Перехід (один раз; повтор — тільки за кнопкою) ----------
    function go() {
        try {
            window.location.replace(URL_TO);
        } catch (e) {
            try { window.location.href = URL_TO; } catch (e2) {}
        }
    }

    // ---------- Відкрити у браузері пристрою (запасний варіант) ----------
    function openInBrowser() {
        if (isAndroidApp && window.AndroidJS.openBrowser) {
            try { window.AndroidJS.openBrowser(URL_TO); return true; } catch (e) {}
        }

        if (isWebOS) {
            var params = { id: 'com.webos.app.browser', params: { target: URL_TO } };
            try {
                if (window.webOS && window.webOS.service && window.webOS.service.request) {
                    window.webOS.service.request('luna://com.webos.applicationManager', {
                        method: 'launch',
                        parameters: params,
                        onFailure: function () {}
                    });
                    return true;
                }
                if (window.PalmServiceBridge) {
                    var bridge = new window.PalmServiceBridge();
                    bridge.onservicecallback = function () {};
                    bridge.call('luna://com.webos.applicationManager/launch', JSON.stringify(params));
                    return true;
                }
            } catch (e) {}
        }

        if (isTizen && window.tizen && window.tizen.application && window.tizen.ApplicationControl) {
            try {
                var ac = new window.tizen.ApplicationControl(
                    'http://tizen.org/appcontrol/operation/view', URL_TO, null, null, null
                );
                window.tizen.application.launchAppControl(ac, null, function () {}, function () {});
                return true;
            } catch (e) {}
        }

        try { window.open(URL_TO, '_blank'); return true; } catch (e) {}
        return false;
    }

    // ---------- Меню, якщо перехід не спрацював ----------
    var BACK_KEYS = { 8: 1, 27: 1, 461: 1, 10009: 1 }; // Backspace, Esc, LG Back, Samsung Return
    var ENTER_KEYS = { 13: 1, 29443: 1 };               // Enter / OK

    function overlayKeys(e) {
        if (!overlay) return;
        var code = e.keyCode || e.which;
        if (ENTER_KEYS[code]) {
            e.preventDefault();
            go();
        } else if (BACK_KEYS[code]) {
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            closed = true;
            hideOverlay();
        }
    }

    // Прибирає плагін зі списку розширень цієї Lampa і перезапускає її
    function removeSelf() {
        var isMine = function (p) {
            var u = String((p && p.url) || p || '');
            return u.indexOf('lampa-zorya-redirect') >= 0 || u.indexOf('redirect-core.js') >= 0;
        };
        try {
            var list = JSON.parse(window.localStorage.getItem('plugins') || '[]');
            var left = [];
            for (var i = 0; i < list.length; i++) if (!isMine(list[i])) left.push(list[i]);
            if (window.Lampa && window.Lampa.Storage) window.Lampa.Storage.set('plugins', left);
            else window.localStorage.setItem('plugins', JSON.stringify(left));
        } catch (e) {}
        try {
            if (window.Lampa && window.Lampa.Noty) window.Lampa.Noty.show('Плагін видалено. Якщо він є в акаунті CUB — видаліть його ще й у Налаштування → Розширення.');
        } catch (e) {}
        setTimeout(function () { try { window.location.reload(); } catch (e) {} }, 2500);
    }

    function showFallbackMenu() {
        if (closed) return;
        var L = window.Lampa;
        if (window.appready && L && L.Select && L.Select.show) {
            hideOverlay();
            var items = [{ title: 'Перейти на нову адресу', action: 'go' }];
            if (isWebOS || isTizen || isAndroidApp) items.push({ title: 'Відкрити у браузері пристрою', action: 'browser' });
            items.push({ title: 'Залишитись тут', action: 'stay' });
            items.push({ title: 'Видалити цей плагін', action: 'remove' });

            L.Select.show({
                title: 'Нова адреса: ' + TARGET,
                items: items,
                onSelect: function (item) {
                    if (item.action === 'go') {
                        showOverlay(overlayText('Переходимо…'));
                        go();
                    } else if (item.action === 'remove') {
                        removeSelf();
                    } else if (item.action === 'browser') {
                        openInBrowser();
                    } else if (L.Controller) {
                        L.Controller.toggle('content');
                    }
                },
                onBack: function () {
                    if (L.Controller) L.Controller.toggle('content');
                }
            });
        } else {
            showOverlay(overlayText('Автоматичний перехід не вдався.<br>OK — спробувати ще раз.'));
        }
    }

    // ---------- Старт ----------
    document.addEventListener('keydown', overlayKeys, true);
    onBodyReady(function () {
        // клік мишею / дотик по екрану теж закриває
        document.body.addEventListener('click', function (e) {
            if (overlay && e.target && (e.target === overlay || overlay.contains(e.target))) {
                closed = true;
                hideOverlay();
            }
        }, true);
    });
    showOverlay(overlayText(hasAccount ? 'Переходимо разом з вашим акаунтом…' : 'Переходимо автоматично…'));
    go();
    setTimeout(showFallbackMenu, FALLBACK_DELAY);
})();
