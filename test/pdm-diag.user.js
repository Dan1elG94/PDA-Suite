// ==UserScript==
// @name         PDA - diagnostika vykresov (iPad)
// @namespace    hf-slovakia
// @version      1.0.0
// @description  Jednorazovy test: preco vyhladavanie vykresov na iPade visi. Po teste odinstalovat.
// @match        https://hf.simplifier.cloud/*
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_info
// @connect      example.com
// @connect      skdnv-servertest.mg.mixinggroup.com
// @connect      skdnv-servertest
// ==/UserScript==

(function () {
    'use strict';

    // Kazdy test ma vlastny strazca: ak do LIMIT ms nepride ziadny callback, oznaci sa ako VISI.
    const LIMIT = 20000;
    const FQDN = 'https://skdnv-servertest.mg.mixinggroup.com:9000';

    const btn = document.createElement('button');
    btn.textContent = 'Test výkresov';
    btn.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483647;padding:12px 16px;' +
        'font:16px sans-serif;background:#c00;color:#fff;border:0;border-radius:8px;';
    document.body.appendChild(btn);

    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;left:10px;right:10px;bottom:60px;max-height:70vh;overflow:auto;' +
        'z-index:2147483647;background:#fff;color:#000;border:2px solid #c00;border-radius:8px;' +
        'padding:10px;font:14px monospace;white-space:pre-wrap;display:none;';
    document.body.appendChild(panel);

    function riadok(text) { panel.textContent += text + '\n'; }

    // Spusti jeden test, vrati promise s vysledkom (text), nikdy nevisi dlhsie ako LIMIT.
    function sledovany(nazov, spusti) {
        const t0 = Date.now();
        return new Promise((resolve) => {
            let hotovo = false;
            const koniec = (txt) => {
                if (hotovo) return;
                hotovo = true;
                resolve(nazov + ': ' + txt + '  [' + (Date.now() - t0) + ' ms]');
            };
            const strazca = setTimeout(() => koniec('VISÍ – žiadna odpoveď ani chyba'), LIMIT);
            try {
                spusti((txt) => { clearTimeout(strazca); koniec(txt); });
            } catch (e) {
                clearTimeout(strazca);
                koniec('VÝNIMKA ' + (e && e.message));
            }
        });
    }

    function gm(url) {
        return (hotovo) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url: url,
                timeout: 15000,
                onload: (r) => hotovo('OK HTTP ' + r.status + ', ' + String(r.responseText || '').length + ' znakov'),
                onerror: (r) => hotovo('ONERROR ' + (r && (r.error || r.statusText || r.status) || '')),
                ontimeout: () => hotovo('ONTIMEOUT'),
                onabort: () => hotovo('ONABORT'),
            });
        };
    }

    function nativny(url, mode) {
        return (hotovo) => {
            fetch(url, { mode: mode, cache: 'no-store' })
                .then((r) => hotovo('OK type=' + r.type + ' status=' + r.status +
                    ' ACAO=' + (r.headers.get('access-control-allow-origin') || '-')))
                .catch((e) => hotovo('CHYBA ' + (e && e.message)));
        };
    }

    btn.addEventListener('click', async () => {
        panel.style.display = 'block';
        panel.textContent = '';
        const info = (typeof GM_info !== 'undefined') ? GM_info : {};
        riadok('Správca: ' + (info.scriptHandler || '?') + ' ' + (info.version || '?'));
        riadok('Prehliadač: ' + navigator.userAgent);
        riadok('Stránka: ' + location.origin);
        riadok('Testujem (max ' + LIMIT / 1000 + ' s)...\n');

        const testy = [
            ['A  GM  verejná doména', gm('https://example.com/')],
            ['B  GM  výkresy FQDN', gm(FQDN + '/search?q=TEST')],
            ['C  GM  výkresy hostname', gm('https://skdnv-servertest:9000/search?q=TEST')],
            ['D  fetch no-cors FQDN', nativny(FQDN + '/search?q=TEST', 'no-cors')],
            ['E  fetch cors FQDN', nativny(FQDN + '/search?q=TEST', 'cors')],
        ];
        const vysledky = await Promise.all(testy.map(([n, f]) => sledovany(n, f)));
        vysledky.forEach(riadok);
        riadok('\nHotovo. Odfoť túto obrazovku a pošli ju.');
    });
})();
