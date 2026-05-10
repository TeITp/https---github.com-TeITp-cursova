/* =========================================================
   Спортивний Дашборд: theme + accent + font size + search
   - Зберігається в localStorage
   - Працює на всіх сторінках (підключається в <head>)
   ========================================================= */
(function () {
    'use strict';

    var STORAGE = {
        theme: 'sd_theme',          // 'light' | 'dark' | 'system'
        accent: 'sd_accent',        // 'yellow' | 'blue' | 'green' | 'red' | 'purple'
        fontSize: 'sd_font_size',   // 'small' | 'normal' | 'large'
    };

    var ACCENTS = {
        yellow: { main: '#eab308', dark: '#ca8a04', soft: '#fef9c3', text: '#ffffff' },
        blue:   { main: '#3b82f6', dark: '#2563eb', soft: '#dbeafe', text: '#ffffff' },
        green:  { main: '#22c55e', dark: '#16a34a', soft: '#dcfce7', text: '#ffffff' },
        red:    { main: '#ef4444', dark: '#dc2626', soft: '#fee2e2', text: '#ffffff' },
        purple: { main: '#a855f7', dark: '#7c3aed', soft: '#ede9fe', text: '#ffffff' },
    };

    var FONT_SCALES = {
        small:  '90%',
        normal: '100%',
        large:  '115%',
    };

    function getPref(key, fallback) {
        try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
    }

    function setPref(key, value) {
        try { localStorage.setItem(key, value); } catch (e) {}
    }

    function getEffectiveTheme(themeChoice) {
        if (themeChoice === 'system') {
            return window.matchMedia &&
                window.matchMedia('(prefers-color-scheme: dark)').matches
                ? 'dark' : 'light';
        }
        return themeChoice === 'dark' ? 'dark' : 'light';
    }

    function applyTheme(themeChoice) {
        var effective = getEffectiveTheme(themeChoice);
        document.documentElement.setAttribute('data-theme', effective);
        document.documentElement.setAttribute('data-theme-choice', themeChoice);
    }

    function applyAccent(accentName) {
        if (!ACCENTS[accentName]) accentName = 'yellow';
        var a = ACCENTS[accentName];
        var root = document.documentElement.style;
        root.setProperty('--accent', a.main);
        root.setProperty('--accent-dark', a.dark);
        root.setProperty('--accent-soft', a.soft);
        root.setProperty('--accent-text', a.text);
        document.documentElement.setAttribute('data-accent', accentName);
    }

    function applyFontSize(sizeName) {
        if (!FONT_SCALES[sizeName]) sizeName = 'normal';
        document.documentElement.style.fontSize = FONT_SCALES[sizeName];
        document.documentElement.setAttribute('data-font-size', sizeName);
    }

    // Initial apply (run as early as possible to avoid FOUC)
    applyTheme(getPref(STORAGE.theme, 'light'));
    applyAccent(getPref(STORAGE.accent, 'yellow'));
    applyFontSize(getPref(STORAGE.fontSize, 'normal'));

    // Listen to OS theme changes when "system" is selected
    if (window.matchMedia) {
        var mql = window.matchMedia('(prefers-color-scheme: dark)');
        var handler = function () {
            if (getPref(STORAGE.theme, 'light') === 'system') {
                applyTheme('system');
            }
        };
        if (mql.addEventListener) mql.addEventListener('change', handler);
        else if (mql.addListener) mql.addListener(handler);
    }

    // Public API
    window.SD = {
        setTheme: function (choice) { setPref(STORAGE.theme, choice); applyTheme(choice); },
        setAccent: function (name) { setPref(STORAGE.accent, name); applyAccent(name); },
        setFontSize: function (s) { setPref(STORAGE.fontSize, s); applyFontSize(s); },
        getTheme: function () { return getPref(STORAGE.theme, 'light'); },
        getAccent: function () { return getPref(STORAGE.accent, 'yellow'); },
        getFontSize: function () { return getPref(STORAGE.fontSize, 'normal'); },
    };

    // -------------------- DOM-залежний код --------------------
    function onReady(fn) {
        if (document.readyState !== 'loading') fn();
        else document.addEventListener('DOMContentLoaded', fn);
    }

    onReady(function () {
        initSearch();
        initSettingsControls();
        initNewsletter();
    });

    // -------------------- ФОРМА ПІДПИСКИ В ФУТЕРІ --------------------
    function initNewsletter() {
        var form = document.getElementById('newsletter-form');
        if (!form) return;
        var input = form.querySelector('input[name="email"]');
        var err = form.querySelector('#newsletter-error');
        var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

        function clearError() {
            input.classList.remove('invalid');
            if (err) err.textContent = '';
        }
        input.addEventListener('input', clearError);

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var value = (input.value || '').trim();
            if (!value) {
                input.classList.add('invalid');
                if (err) err.textContent = 'Будь ласка, введіть свій email';
                input.focus();
                return;
            }
            if (!emailRe.test(value)) {
                input.classList.add('invalid');
                if (err) err.textContent = 'Невірний формат email. Приклад: name@example.com';
                input.focus();
                return;
            }
            // Імітація успіху (у реальному застосунку — POST на бекенд)
            try {
                var subs = JSON.parse(localStorage.getItem('sd_newsletter') || '[]');
                if (subs.indexOf(value) === -1) subs.push(value);
                localStorage.setItem('sd_newsletter', JSON.stringify(subs));
            } catch (ex) {}
            form.classList.add('success');
            input.value = '';
            input.placeholder = 'Підписку оформлено';
            if (window.SD && window.SD.toast) {
                window.SD.toast('Дякуємо! Ви підписались на тижневий дайджест.', 'success');
            }
            setTimeout(function () {
                form.classList.remove('success');
                input.placeholder = 'email@example.com';
            }, 4000);
        });
    }

    // -------------------- ПОШУК --------------------
    function initSearch() {
        var searchBoxes = document.querySelectorAll('.search-box');
        searchBoxes.forEach(function (box) {
            var input = box.querySelector('input');
            if (!input) return;
            // Створюємо дропдаун
            var dropdown = document.createElement('div');
            dropdown.className = 'search-results';
            dropdown.style.display = 'none';
            box.appendChild(dropdown);
            box.style.position = 'relative';

            var debounceTimer = null;

            input.addEventListener('input', function () {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(function () { runSearch(input.value, dropdown); }, 120);
            });

            input.addEventListener('focus', function () {
                if (input.value.trim()) runSearch(input.value, dropdown);
            });

            input.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') { dropdown.style.display = 'none'; input.blur(); }
                if (e.key === 'Enter') {
                    var first = dropdown.querySelector('.search-result-item');
                    if (first) {
                        var href = first.getAttribute('href');
                        if (href) window.location.href = href;
                    }
                }
            });

            document.addEventListener('click', function (e) {
                if (!box.contains(e.target)) dropdown.style.display = 'none';
            });
        });
    }

    function runSearch(query, dropdown) {
        query = (query || '').trim().toLowerCase();
        if (!query || query.length < 2) {
            dropdown.style.display = 'none';
            dropdown.innerHTML = '';
            return;
        }
        if (!window.ARTICLES) {
            dropdown.style.display = 'block';
            dropdown.innerHTML = '<div class="search-empty">База статей не завантажена. Перейди на сторінку з новинами.</div>';
            return;
        }
        var matches = [];
        var ids = Object.keys(window.ARTICLES);
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i];
            var a = window.ARTICLES[id];
            var hay = (a.title + ' ' + a.excerpt + ' ' + a.category).toLowerCase();
            if (hay.indexOf(query) !== -1) {
                matches.push({ id: id, art: a });
                if (matches.length >= 8) break;
            }
        }
        if (matches.length === 0) {
            dropdown.style.display = 'block';
            dropdown.innerHTML = '<div class="search-empty">Нічого не знайдено за запитом «' + escapeHtml(query) + '»</div>';
            return;
        }
        dropdown.innerHTML = matches.map(function (m) {
            return (
                '<a class="search-result-item" href="article.html?id=' + m.id + '">' +
                    '<img src="' + m.art.image + '" alt="" class="search-result-thumb">' +
                    '<div class="search-result-body">' +
                        '<span class="search-result-cat">' + escapeHtml(m.art.category) + '</span>' +
                        '<span class="search-result-title">' + highlight(m.art.title, query) + '</span>' +
                    '</div>' +
                '</a>'
            );
        }).join('');
        dropdown.style.display = 'block';
    }

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function highlight(text, query) {
        var safe = escapeHtml(text);
        if (!query) return safe;
        var idx = safe.toLowerCase().indexOf(query.toLowerCase());
        if (idx === -1) return safe;
        return safe.slice(0, idx) +
            '<mark>' + safe.slice(idx, idx + query.length) + '</mark>' +
            safe.slice(idx + query.length);
    }

    // -------------------- SETTINGS КОНТРОЛИ --------------------
    function initSettingsControls() {
        // Тема
        var themePills = document.querySelectorAll('[data-theme-pill]');
        themePills.forEach(function (pill) {
            if (pill.getAttribute('data-theme-pill') === window.SD.getTheme()) {
                pill.classList.add('active');
            }
            pill.addEventListener('click', function () {
                var choice = pill.getAttribute('data-theme-pill');
                window.SD.setTheme(choice);
                themePills.forEach(function (p) { p.classList.remove('active'); });
                pill.classList.add('active');
            });
        });

        // Акцент
        var accentSwatches = document.querySelectorAll('[data-accent-swatch]');
        accentSwatches.forEach(function (sw) {
            if (sw.getAttribute('data-accent-swatch') === window.SD.getAccent()) {
                sw.classList.add('active');
            }
            sw.addEventListener('click', function () {
                var name = sw.getAttribute('data-accent-swatch');
                window.SD.setAccent(name);
                accentSwatches.forEach(function (s) { s.classList.remove('active'); });
                sw.classList.add('active');
            });
        });

        // Розмір шрифту
        var fontPills = document.querySelectorAll('[data-font-pill]');
        fontPills.forEach(function (pill) {
            if (pill.getAttribute('data-font-pill') === window.SD.getFontSize()) {
                pill.classList.add('active');
            }
            pill.addEventListener('click', function () {
                var size = pill.getAttribute('data-font-pill');
                window.SD.setFontSize(size);
                fontPills.forEach(function (p) { p.classList.remove('active'); });
                pill.classList.add('active');
            });
        });
    }

    /* =====================================================
       BOOKMARKS / NOTIFICATIONS / TOASTS (shared API)
       ===================================================== */
    var BM_KEY = 'sd_bookmarks';      // saved items list
    var NOTIFY_KEY = 'sd_notify';     // notification subscriptions

    function loadList(key) {
        try {
            var raw = localStorage.getItem(key);
            if (!raw) return [];
            var arr = JSON.parse(raw);
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }
    function saveList(key, arr) {
        try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
    }

    function isBookmarked(id) {
        return loadList(BM_KEY).some(function (x) { return x.id === id; });
    }
    function toggleBookmark(item) {
        var list = loadList(BM_KEY);
        var idx = list.findIndex(function (x) { return x.id === item.id; });
        if (idx >= 0) {
            list.splice(idx, 1);
            saveList(BM_KEY, list);
            return false;
        }
        item.savedAt = Date.now();
        list.unshift(item);
        saveList(BM_KEY, list);
        return true;
    }
    function getBookmarks() { return loadList(BM_KEY); }

    function isNotifyEnabled(id) {
        return loadList(NOTIFY_KEY).some(function (x) { return x.id === id; });
    }
    function toggleNotify(item) {
        var list = loadList(NOTIFY_KEY);
        var idx = list.findIndex(function (x) { return x.id === item.id; });
        if (idx >= 0) {
            list.splice(idx, 1);
            saveList(NOTIFY_KEY, list);
            return false;
        }
        item.subscribedAt = Date.now();
        list.unshift(item);
        saveList(NOTIFY_KEY, list);
        return true;
    }
    function getNotifications() { return loadList(NOTIFY_KEY); }

    function ensureToastHost() {
        var host = document.getElementById('sd-toast-host');
        if (host) return host;
        host = document.createElement('div');
        host.id = 'sd-toast-host';
        host.className = 'sd-toast-host';
        document.body.appendChild(host);
        return host;
    }
    function toast(msg, type) {
        var host = ensureToastHost();
        var t = document.createElement('div');
        t.className = 'sd-toast' + (type ? ' sd-toast-' + type : '');
        var iconClass = 'fa-circle-info';
        if (type === 'success') iconClass = 'fa-circle-check';
        else if (type === 'warning') iconClass = 'fa-triangle-exclamation';
        else if (type === 'error') iconClass = 'fa-circle-xmark';
        t.innerHTML = '<i class="fa-solid ' + iconClass + '"></i><span>' + msg + '</span>';
        host.appendChild(t);
        setTimeout(function () { t.classList.add('show'); }, 10);
        setTimeout(function () {
            t.classList.remove('show');
            setTimeout(function () { t.remove(); }, 300);
        }, 3200);
    }

    function copyToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            try {
                var ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
                resolve();
            } catch (e) { reject(e); }
        });
    }

    function shareItem(item) {
        var url = item.url || (location.origin + location.pathname + (item.id ? '?id=' + item.id : ''));
        if (navigator.share) {
            navigator.share({
                title: item.title || 'Спортивний дашборд',
                text: item.text || item.title || '',
                url: url,
            }).catch(function () {});
        } else {
            copyToClipboard(url).then(function () {
                toast('Посилання скопійовано', 'success');
            }).catch(function () {
                toast('Не вдалось поділитись', 'error');
            });
        }
    }

    window.SD = window.SD || {};
    window.SD.toast = toast;
    window.SD.isBookmarked = isBookmarked;
    window.SD.toggleBookmark = toggleBookmark;
    window.SD.getBookmarks = getBookmarks;
    window.SD.isNotifyEnabled = isNotifyEnabled;
    window.SD.toggleNotify = toggleNotify;
    window.SD.getNotifications = getNotifications;
    window.SD.shareItem = shareItem;
    window.SD.copyToClipboard = copyToClipboard;

})();
