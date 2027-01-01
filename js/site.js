/* site.js — BOLLOCKS user-guide renderer.
 *
 * Fetches the guide pages from docs/user/ in XanthiaJo/BOLLOCKS (dev) over
 * raw.githubusercontent.com and renders them client-side with marked —
 * same convention as the StructuredChaos credits page. The top nav page
 * list is parsed out of docs/user/README.md's own links, so there is no
 * nav manifest to keep in sync — a page added to the guide's index joins
 * the nav automatically. The right panel is the current page's TOC.
 *
 * Routing is hash-based:  #/Getting-Started.md  loads that page,
 * #/Page.md#anchor scrolls to a heading after render, and a bare #anchor
 * scrolls within the current page.
 */
(function () {
    'use strict';

    var BRANCH = 'dev';
    var RAW = 'https://raw.githubusercontent.com/XanthiaJo/BOLLOCKS/' + BRANCH + '/docs/user/';
    var BLOB = 'https://github.com/XanthiaJo/BOLLOCKS/blob/' + BRANCH + '/docs/user/';
    var TREE = 'https://github.com/XanthiaJo/BOLLOCKS/tree/' + BRANCH + '/docs/user/';
    var CONTENTS_API = 'https://api.github.com/repos/XanthiaJo/BOLLOCKS/contents/docs/user?ref=' + BRANCH;
    var DEFAULT_PAGE = 'README.md';

    var docEl = document.getElementById('doc');
    var tocEl = document.getElementById('doctoc');
    var srcEl = document.getElementById('docsrc');
    var titleEl = document.getElementById('guide-title');

    if (typeof window.marked === 'undefined') {
        fail('Could not load the markdown renderer.');
        return;
    }

    function fail(msg, file) {
        docEl.innerHTML = '<div class="panel panel--padded"><p>' + msg +
            (file ? ' You can read the source directly: <a href="' + BLOB + file +
            '" target="_blank" rel="noopener noreferrer">' + file + '</a>.' :
            ' The source lives in <a href="' + TREE + '" target="_blank" rel="noopener noreferrer">docs/user</a>.') +
            '</p></div>';
    }

    function fetchMd(file) {
        return fetch(RAW + file).then(function (res) {
            if (!res.ok) throw new Error(String(res.status));
            return res.text();
        });
    }

    // ---- top nav ------------------------------------------------------------
    // The page list is injected into the shared site header's #main-nav —
    // the set of local *.md links in README.md, in document order
    // (deduplicated). Local = a bare filename, no path — links that reach
    // outside docs/user (../, ../../AGENTS.md) are page content, not nav.

    var navTitles = {};

    function localPageLinks(md) {
        var seen = {};
        var items = [];
        var re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
        var m;
        while ((m = re.exec(md))) {
            var href = m[2];
            if (!/^[\w-]+\.md$/i.test(href) || seen[href]) continue;
            seen[href] = true;
            items.push({ title: m[1], file: href });
        }
        return items;
    }

    function renderNav(items) {
        var mainNav = document.getElementById('main-nav');
        if (!mainNav) return;
        var html = '<div class="main-nav-item has-submenu">' +
            '<a class="main-nav-link" href="#/' + DEFAULT_PAGE + '">Guide</a>' +
            '<div class="main-nav-submenu">';
        items.forEach(function (it) {
            if (it.file === DEFAULT_PAGE) return;
            navTitles[it.file] = it.title;
            html += '<a class="main-nav-submenu-link" href="#/' + it.file +
                '">' + it.title + '</a>';
        });
        html += '</div></div>';
        mainNav.innerHTML = html;
    }

    function buildNav(md) {
        var items = localPageLinks(md);
        if (items.length > 1) {
            renderNav(items);
            return;
        }
        // README gave us nothing — fall back to the directory listing.
        return fetch(CONTENTS_API).then(function (res) {
            if (!res.ok) throw new Error(String(res.status));
            return res.json();
        }).then(function (files) {
            var pages = files
                .filter(function (f) { return /^[\w-]+\.md$/i.test(f.name) && f.name !== DEFAULT_PAGE; })
                .sort(function (a, b) { return a.name.localeCompare(b.name); })
                .map(function (f) { return { title: f.name.replace(/\.md$/i, '').replace(/-/g, ' '), file: f.name }; });
            renderNav(pages);
        });
    }

    function markActive(file) {
        var mainNav = document.getElementById('main-nav');
        if (!mainNav) return;
        var childOn = false;
        mainNav.querySelectorAll('.main-nav-submenu-link').forEach(function (a) {
            var match = a.getAttribute('href') === '#/' + file;
            a.classList.toggle('active', match);
            if (match) { childOn = true; a.setAttribute('aria-current', 'page'); }
            else a.removeAttribute('aria-current');
        });
        var parent = mainNav.querySelector('.main-nav-link');
        if (parent) {
            var on = childOn || parent.getAttribute('href') === '#/' + file;
            parent.classList.toggle('active', on);
            if (on) parent.setAttribute('aria-current', 'page');
            else parent.removeAttribute('aria-current');
        }
    }

    // ---- table of contents (right panel) --------------------------------------
    // The current page's h2/h3 headings as anchor links, with a scroll-spy
    // that highlights the section in view.

    var spy = null;

    function markTocActive(id) {
        tocEl.querySelectorAll('a').forEach(function (a) {
            a.classList.toggle('active', a.getAttribute('href') === '#' + id);
        });
    }

    function buildToc(container) {
        if (spy) { spy.disconnect(); spy = null; }
        var headings = Array.prototype.slice.call(
            container.querySelectorAll('h2, h3'));
        if (!headings.length) {
            tocEl.innerHTML = '<p class="body">No sections.</p>';
            return;
        }
        var html = '<ul>';
        headings.forEach(function (h) {
            var cls = h.tagName === 'H3' ? ' class="toc-sub"' : '';
            html += '<li' + cls + '><a href="#' + h.id + '">' +
                h.textContent + '</a></li>';
        });
        html += '</ul>';
        tocEl.innerHTML = html;

        if (!('IntersectionObserver' in window)) return;
        spy = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (en.isIntersecting) markTocActive(en.target.id);
            });
        }, { rootMargin: '-10% 0px -75% 0px' });
        headings.forEach(function (h) { spy.observe(h); });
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
            if (/^(https?:|mailto:)/i.test(href)) {
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            } else if (/\.md($|#)/i.test(href)) {
                var parts = href.split('#');
                if (/^[\w-]+\.md$/i.test(parts[0])) {
                    // local guide page → hash route
                    a.setAttribute('href', '#/' + parts[0] + (parts[1] ? '#' + parts[1] : ''));
                } else {
                    // a .md outside docs/user (e.g. ../../AGENTS.md) → GitHub
                    a.href = new URL(parts[0], BLOB).href + (parts[1] ? '#' + parts[1] : '');
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                }
            } else if (href.charAt(0) !== '#') {
                // any other relative link (dirs, files) → GitHub tree view
                a.href = new URL(href, TREE).href;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            }
        });

        container.querySelectorAll('img').forEach(function (img) {
            var src = img.getAttribute('src');
            if (src && !/^(https?:|data:|blob:|\/)/i.test(src)) {
                img.src = new URL(src, RAW).href;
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
            buildToc(docEl);

            var h1 = docEl.querySelector('h1');
            var title = navTitles[file] || (h1 ? h1.textContent : file);
            titleEl.textContent = title;
            document.title = 'BOLLOCKS — ' + title;

            if (srcEl) {
                srcEl.innerHTML = '<a href="' + BLOB + file +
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

    fetchMd(DEFAULT_PAGE).then(function (md) {
        return buildNav(md);
    }).catch(function () {
        // The single placeholder 'Guide' nav item from SITE_HEADER stays.
    }).then(route);

    window.addEventListener('hashchange', route);
})();
