/* site.js — BOLLOCKS user-guide renderer.
 *
 * Fetches the guide pages from docs/user/ in XanthiaJo/BOLLOCKS (dev) over
 * raw.githubusercontent.com and renders them client-side with marked —
 * same convention as the StructuredChaos credits page, plus a sidebar nav
 * driven by docs/user/_sidebar.md so the page list versions with the docs.
 *
 * Routing is hash-based:  #/Getting-Started.md  loads that page,
 * #/Page.md#anchor scrolls to a heading after render, and a bare #anchor
 * scrolls within the current page.
 */
(function () {
    'use strict';

    var BRANCH = 'dev';
    var BASE = 'https://raw.githubusercontent.com/XanthiaJo/BOLLOCKS/' + BRANCH + '/docs/user/';
    var SRC_BASE = 'https://github.com/XanthiaJo/BOLLOCKS/blob/' + BRANCH + '/docs/user/';
    var DEFAULT_PAGE = 'README.md';

    var docEl = document.getElementById('doc');
    var navEl = document.getElementById('docnav');
    var srcEl = document.getElementById('docsrc');
    var titleEl = document.getElementById('guide-title');

    if (typeof window.marked === 'undefined') {
        fail('Could not load the markdown renderer.');
        return;
    }

    function fail(msg, file) {
        docEl.innerHTML = '<div class="panel panel--padded"><p>' + msg +
            (file ? ' You can read the source directly: <a href="' + SRC_BASE + file +
            '" target="_blank" rel="noopener noreferrer">' + file + '</a>.' :
            ' The source lives in <a href="https://github.com/XanthiaJo/BOLLOCKS/tree/' + BRANCH +
            '/docs/user" target="_blank" rel="noopener noreferrer">docs/user</a>.') + '</p></div>';
    }

    function fetchMd(file) {
        return fetch(BASE + file).then(function (res) {
            if (!res.ok) throw new Error(String(res.status));
            return res.text();
        });
    }

    // ---- sidebar ------------------------------------------------------------
    // _sidebar.md format: '**Group**' heading lines and '- [Title](File.md)'
    // items. Group-less items still render; order is file order.

    function buildNav(md) {
        var html = '';
        var openGroup = false;
        md.split(/\r?\n/).forEach(function (line) {
            var t = line.trim();
            var gm = t.match(/^\*\*(.+?)\*\*\s*:?\s*$/);
            if (gm) {
                if (openGroup) html += '</ul>';
                html += '<div class="docnav-group">' + gm[1] + '</div><ul>';
                openGroup = true;
                return;
            }
            var im = t.match(/^-\s+\[(.+?)\]\((.+?)\)/);
            if (!im) return;
            if (!openGroup) { html += '<ul>'; openGroup = true; }
            var href = /^https?:\/\//i.test(im[2])
                ? im[2]
                : '#/' + im[2];
            var ext = /^https?:/i.test(im[2]) ? ' target="_blank" rel="noopener noreferrer"' : '';
            html += '<li><a href="' + href + '"' + ext + '>' + im[1] + '</a></li>';
        });
        if (openGroup) html += '</ul>';
        navEl.innerHTML = html || '<p class="body">Could not read the page list.</p>';
    }

    function markActive(file) {
        if (!navEl) return;
        navEl.querySelectorAll('a').forEach(function (a) {
            var match = a.getAttribute('href') === '#/' + file;
            a.classList.toggle('active', match);
            if (match) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
    }

    // ---- markdown post-processing -------------------------------------------

    function githubSlug(text) {
        return text.trim().toLowerCase()
            .replace(/[^\p{L}\p{N}_ -]+/gu, '')
            .replace(/\s+/g, '-');
    }

    function postProcess(container) {
        var seen = {};
        container.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function (h) {
            var slug = githubSlug(h.textContent);
            seen[slug] = (seen[slug] || 0) + 1;
            if (seen[slug] > 1) slug += '-' + (seen[slug] - 1);
            if (!h.id) h.id = slug;
        });

        container.querySelectorAll('a[href]').forEach(function (a) {
            var href = a.getAttribute('href');
            if (/^https?:\/\//i.test(href)) {
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            } else if (/\.md($|#)/i.test(href)) {
                var parts = href.split('#');
                a.setAttribute('href', '#/' + parts[0] + (parts[1] ? '#' + parts[1] : ''));
            }
        });

        container.querySelectorAll('img').forEach(function (img) {
            var src = img.getAttribute('src');
            if (src && !/^(https?:|data:|blob:|\/)/i.test(src)) {
                img.src = new URL(src, BASE).href;
            }
        });
    }

    // Split rendered markdown into per-heading panels inside the container,
    // matching the site convention (every headed section lives inside its
    // own .panel.panel--padded wrapped by the .container).
    function wrapInPanels(container) {
        var temp = document.createElement('div');
        while (container.firstChild) temp.appendChild(container.firstChild);
        container.innerHTML = '';

        var currentPanel = null;
        Array.prototype.slice.call(temp.childNodes).forEach(function (node) {
            var isHeading = node.nodeType === Node.ELEMENT_NODE && /^H[1-6]$/i.test(node.tagName);
            if (node.nodeType === Node.ELEMENT_NODE && node.tagName.toLowerCase() === 'hr') return;
            if (node.nodeType === Node.TEXT_NODE && node.textContent.trim() === '') return;

            if (isHeading || !currentPanel) {
                currentPanel = document.createElement('div');
                currentPanel.className = 'panel panel--padded';
                container.appendChild(currentPanel);
            }
            currentPanel.appendChild(node);
        });
    }

    // ---- page loading / routing ----------------------------------------------

    var navTitles = {};

    function loadPage(file, anchor) {
        file = file || DEFAULT_PAGE;
        if (!/^[\w-]+(\.md)?$/i.test(file)) file = DEFAULT_PAGE;
        if (!/\.md$/i.test(file)) file += '.md';

        docEl.innerHTML = '<div class="panel panel--padded"><p>Loading…</p></div>';
        fetchMd(file).then(function (md) {
            docEl.innerHTML = marked.parse(md);
            postProcess(docEl);
            wrapInPanels(docEl);
            markActive(file);

            var h1 = docEl.querySelector('h1');
            var title = navTitles[file] || (h1 ? h1.textContent : file);
            titleEl.textContent = title;
            document.title = 'BOLLOCKS — ' + title;

            if (srcEl) {
                srcEl.innerHTML = '<a href="' + SRC_BASE + file +
                    '" target="_blank" rel="noopener noreferrer">View ' + file + ' on GitHub</a>';
            }

            var target = anchor && document.getElementById(decodeURIComponent(anchor));
            if (target) target.scrollIntoView();
            else window.scrollTo(0, 0);
        }).catch(function () {
            fail('Could not load <code>' + file + '</code>.', file);
        });
    }

    function route() {
        var h = location.hash;
        if (h.indexOf('#/') === 0) {
            var spec = h.slice(2);
            var i = spec.indexOf('#');
            loadPage(i < 0 ? spec : spec.slice(0, i), i < 0 ? null : spec.slice(i + 1));
        } else if (h.length > 1) {
            var el = document.getElementById(decodeURIComponent(h.slice(1)));
            if (el) el.scrollIntoView();
        } else {
            loadPage(DEFAULT_PAGE);
        }
    }

    fetchMd('_sidebar.md').then(function (md) {
        buildNav(md);
        navEl.querySelectorAll('a[href^="#/"]').forEach(function (a) {
            navTitles[a.getAttribute('href').slice(2)] = a.textContent;
        });
    }).catch(function () {
        navEl.innerHTML = '<p class="body">Page list unavailable — <a href="' +
            'https://github.com/XanthiaJo/BOLLOCKS/tree/' + BRANCH + '/docs/user">browse on GitHub</a>.</p>';
    }).then(route);

    window.addEventListener('hashchange', route);
})();
