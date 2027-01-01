/* site.js — BOLLOCKS user-guide renderer.
 *
 * Fetches the guide pages from docs/user/ in XanthiaJo/BOLLOCKS (master) over
 * raw.githubusercontent.com and renders them client-side with marked —
 * same convention as the StructuredChaos credits page. The top nav is
 * driven by docs/user/_sidebar.md — its '**Group**' headings become
 * dropdown parents and its '- [Title](File.md)' links the pages, so one
 * manifest file owns grouping + order. Falls back to README.md's index
 * links if the manifest is missing. The right panel is the page's TOC.
 *
 * Routing is hash-based:  #/Getting-Started.md  loads that page,
 * #/Page.md#anchor scrolls to a heading after render, and a bare #anchor
 * scrolls within the current page.
 */
(function () {
    'use strict';

    // ?ref=<branch> renders the guide from another ref — e.g. previewing a
    // docs PR before it merges:  /?ref=feat/my-docs#/Getting-Started.md
    // Default is master; while the guide only exists on dev (pre-release),
    // the site probes master and falls back until the docs land there.
    var BRANCH = (function () {
        var m = (location.search || '').match(/[?&]ref=([\w./-]+)/);
        return m ? decodeURIComponent(m[1]) : null;
    })();
    var RAW_BASE = 'https://raw.githubusercontent.com/XanthiaJo/BOLLOCKS/';
    var BLOB_BASE = 'https://github.com/XanthiaJo/BOLLOCKS/blob/';
    var TREE_BASE = 'https://github.com/XanthiaJo/BOLLOCKS/tree/';
    var RAW, BLOB, TREE;
    var DEFAULT_PAGE = 'README.md';

    // Renderable pages that live outside docs/user/ — file → repo path.
    var EXTRA_PAGES = { 'roadmap.md': 'docs/roadmap.md' };

    function pagePath(file) {
        return EXTRA_PAGES[file] || 'docs/user/' + file;
    }

    function setRef(ref) {
        BRANCH = ref;
        RAW = RAW_BASE + ref + '/docs/user/';
        BLOB = BLOB_BASE + ref + '/docs/user/';
        TREE = TREE_BASE + ref + '/docs/user/';
        var srcTree = document.getElementById('srctree');
        if (srcTree) srcTree.href = TREE;
    }

    function pickRef() {
        if (BRANCH) { setRef(BRANCH); return Promise.resolve(); }
        return fetch(RAW_BASE + 'master/docs/user/' + DEFAULT_PAGE, { method: 'HEAD' })
            .then(function (res) { setRef(res.ok ? 'master' : 'dev'); })
            .catch(function () { setRef('dev'); });
    }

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
            (file ? ' You can read the source directly: <a href="' + BLOB_BASE + BRANCH + '/' + pagePath(file) +
            '" target="_blank" rel="noopener noreferrer">' + file + '</a>.' :
            ' The source lives in <a href="' + TREE + '" target="_blank" rel="noopener noreferrer">docs/user</a>.') +
            '</p></div>';
    }

    function fetchMd(file) {
        return fetch(RAW_BASE + BRANCH + '/' + pagePath(file)).then(function (res) {
            if (!res.ok) throw new Error(String(res.status));
            return res.text();
        });
    }

    // ---- top nav ------------------------------------------------------------
    // The page list is injected into the shared site header's #main-nav,
    // driven by docs/user/_sidebar.md — '**Group**' lines become dropdown
    // parents (linked to their first page), '- [Title](File.md)' lines are
    // the children. Ungrouped items are plain top-level links.

    var navTitles = { 'roadmap.md': 'Roadmap' };

    function parseSidebar(md) {
        var groups = [];
        var group = null;
        md.split(/\r?\n/).forEach(function (line) {
            var t = line.trim();
            var gm = t.match(/^\*\*(.+?)\*\*\s*:?\s*$/);
            if (gm) {
                group = { title: gm[1], items: [] };
                groups.push(group);
                return;
            }
            var im = t.match(/^-\s+\[(.+?)\]\((.+?)\)/);
            if (!im || !/^[\w-]+\.md$/i.test(im[2])) return;
            if (!group) {
                group = { title: null, items: [] };
                groups.push(group);
            }
            group.items.push({ title: im[1], file: im[2] });
            navTitles[im[2]] = im[1];
        });
        return groups.filter(function (g) { return g.items.length; });
    }

    function subItem(it) {
        return '<a class="main-nav-submenu-link" href="#/' + it.file + '">' +
            it.title + '</a>';
    }

    function renderNav(groups) {
        var mainNav = document.getElementById('main-nav');
        if (!mainNav) return;
        var html = '';
        groups.forEach(function (g) {
            if (!g.title || g.items.length === 1) {
                g.items.forEach(function (it) {
                    html += '<div class="main-nav-item"><a class="main-nav-link" href="#/' +
                        it.file + '">' + (g.items.length === 1 && g.title ? g.title : it.title) + '</a></div>';
                });
                return;
            }
            html += '<div class="main-nav-item has-submenu">' +
                '<a class="main-nav-link" href="#/' + g.items[0].file + '">' + g.title + '</a>' +
                '<div class="main-nav-submenu">' +
                g.items.map(subItem).join('') + '</div></div>';
        });
        html += '<div class="main-nav-item"><a class="main-nav-link" href="#/roadmap.md">Roadmap</a></div>';
        mainNav.innerHTML = html;
    }

    // Fallback: README.md's own index links as one flat 'Guide' dropdown.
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
            navTitles[href] = m[1];
        }
        return items;
    }

    function buildNav() {
        return fetchMd('_sidebar.md').then(function (md) {
            var groups = parseSidebar(md);
            if (groups.length) { renderNav(groups); return; }
            throw new Error('empty sidebar');
        }).catch(function () {
            return fetchMd(DEFAULT_PAGE).then(function (md) {
                var items = localPageLinks(md);
                if (!items.length) return;
                renderNav([{ title: 'Guide', items: items }]);
            });
        });
    }

    function markActive(file) {
        var mainNav = document.getElementById('main-nav');
        if (!mainNav) return;
        mainNav.querySelectorAll('.main-nav-item').forEach(function (item) {
            var parent = item.querySelector('.main-nav-link');
            var childOn = false;
            item.querySelectorAll('.main-nav-submenu-link').forEach(function (a) {
                var match = a.getAttribute('href') === '#/' + file;
                a.classList.toggle('active', match);
                if (match) { childOn = true; a.setAttribute('aria-current', 'page'); }
                else a.removeAttribute('aria-current');
            });
            if (parent) {
                var on = childOn || parent.getAttribute('href') === '#/' + file;
                parent.classList.toggle('active', on);
                if (on) parent.setAttribute('aria-current', 'page');
                else parent.removeAttribute('aria-current');
            }
        });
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

    // ---- mermaid -------------------------------------------------------------
    // ```mermaid fences become diagrams. The library loads from the CDN only
    // when a page actually has one.

    var mermaidLoading = null;

    function loadMermaid() {
        if (window.mermaid) return Promise.resolve();
        if (!mermaidLoading) {
            mermaidLoading = new Promise(function (resolve, reject) {
                var s = document.createElement('script');
                s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
                s.onload = function () {
                    window.mermaid.initialize({ startOnLoad: false, theme: 'default' });
                    resolve();
                };
                s.onerror = reject;
                document.head.appendChild(s);
            });
        }
        return mermaidLoading;
    }

    function renderMermaid(container) {
        var blocks = container.querySelectorAll('pre > code.language-mermaid');
        if (!blocks.length) return;
        blocks.forEach(function (code) {
            var pre = code.parentNode;
            var div = document.createElement('div');
            div.className = 'mermaid';
            div.textContent = code.textContent;
            pre.parentNode.replaceChild(div, pre);
        });
        loadMermaid().then(function () {
            window.mermaid.run({ nodes: container.querySelectorAll('.mermaid') })
                .catch(function (e) { console.warn('mermaid render failed', e); });
        }).catch(function (e) { console.warn('mermaid failed to load', e); });
    }

    // ---- markdown post-processing -------------------------------------------

    function githubSlug(text) {
        return text.trim().toLowerCase()
            .replace(/[^\p{L}\p{N}_ -]+/gu, '')
            .replace(/\s+/g, '-');
    }

    function postProcess(container, file) {
        var fileDir = pagePath(file).replace(/[^/]+$/, '');
        var fileBlob = BLOB_BASE + BRANCH + '/' + fileDir;
        var fileTree = TREE_BASE + BRANCH + '/' + fileDir;
        var fileRaw = RAW_BASE + BRANCH + '/' + fileDir;
        // The docs carry a manual 'On this page:' quick-links line after the
        // h1 — redundant with the right-panel TOC, so drop it at render time.
        container.querySelectorAll('p').forEach(function (p) {
            var strong = p.firstElementChild;
            if (strong && strong.tagName === 'STRONG' &&
                /^on this page/i.test(strong.textContent)) {
                p.remove();
            }
        });

        var seen = {};
        container.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function (h) {
            var slug = githubSlug(h.textContent);
            seen[slug] = (seen[slug] || 0) + 1;
            if (seen[slug] > 1) slug += '-' + (seen[slug] - 1);
            if (!h.id) h.id = slug;
            // A trailing '— <code>' (roadmap's 'Section — file.html') drops
            // to a sub-line under the heading text.
            var code = h.lastElementChild;
            var prev = code && code.previousSibling;
            if (code && code.tagName === 'CODE' && prev &&
                prev.nodeType === Node.TEXT_NODE && /—\s*$/.test(prev.textContent)) {
                prev.textContent = prev.textContent.replace(/—\s*$/, '');
                code.classList.add('hsub');
            }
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
                    // a .md outside the page's dir (e.g. ../../AGENTS.md) → GitHub
                    a.href = new URL(parts[0], fileBlob).href + (parts[1] ? '#' + parts[1] : '');
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                }
            } else if (href.charAt(0) !== '#') {
                // any other relative link (dirs, files) → GitHub tree view
                a.href = new URL(href, fileTree).href;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            }
        });

        container.querySelectorAll('img').forEach(function (img) {
            var src = img.getAttribute('src');
            if (src && !/^(https?:|data:|blob:|\/)/i.test(src)) {
                img.src = new URL(src, fileRaw).href;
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
            postProcess(docEl, file);
            wrapInPanels(docEl);
            renderMermaid(docEl);
            markActive(file);
            buildToc(docEl);

            var h1 = docEl.querySelector('h1');
            var title = navTitles[file] || (h1 ? h1.textContent : file);
            // A leading h1 that just repeats the subheader title is noise —
            // drop it (e.g. roadmap.md's own '# Roadmap').
            if (h1 && h1.textContent.trim().toLowerCase() === title.trim().toLowerCase()) h1.remove();
            titleEl.textContent = title;
            document.title = 'BOLLOCKS — ' + title;

            if (srcEl) {
                srcEl.innerHTML = '<a href="' + BLOB_BASE + BRANCH + '/' + pagePath(file) +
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

    // ---- footer version ----------------------------------------------------
    // The footer's right slot (shared site-footer.js, [data-footer-version])
    // shows the BOLLOCKS version these docs render from — package.json at BRANCH.

    function loadVersion() {
        fetch(RAW_BASE + BRANCH + '/package.json')
            .then(function (res) { return res.ok ? res.json() : null; })
            .then(function (pkg) {
                if (!pkg || !pkg.version) return;
                window.BUILD_INFO = { version: pkg.version, commit: BRANCH };
                if (window.updateSiteFooterVersion) window.updateSiteFooterVersion();
                var el = document.querySelector('[data-footer-version]');
                if (el) el.textContent = 'v' + pkg.version + ' (' + BRANCH + ')';
            })
            .catch(function () {});
    }

    pickRef().then(function () {
        buildNav().catch(function () {
            // The single placeholder 'Guide' nav item from SITE_HEADER stays.
        }).then(route);
        loadVersion();
    });

    window.addEventListener('hashchange', route);
})();
