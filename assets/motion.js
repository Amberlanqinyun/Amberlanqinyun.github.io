/* Amber Lan shared motion layer.

   Two jobs:
   1. Reveal page content on scroll, staggering grid children so a row of
      cards arrives in sequence instead of all at once.
   2. Fade images in as they decode, so lazy-loaded art never pops.

   Card hover states are left to each page's own stylesheet, which already
   defines them everywhere on this site.

   Pages that already ship their own reveal system (marked by .reveal or
   .pre classes) keep it. This script only adds stagger delays, image
   load-in, and hover polish there. Pages with no system of their own opt
   into full auto-reveal with data-motion="auto" on <body>.

   Nothing is hidden unless this script runs, so a failed or blocked
   script leaves the page fully readable. */

(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var supported = 'IntersectionObserver' in window;

  /* ---------- images ---------- */

  function initImages() {
    var images = Array.prototype.slice.call(document.querySelectorAll('img'));
    images.forEach(function (img) {
      // Eager hero art is excluded: it should paint immediately.
      if (img.getAttribute('fetchpriority') === 'high') return;
      if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
      if (reduced) return;

      var reveal = function () {
        img.setAttribute('data-motion-img', 'loaded');
      };

      img.setAttribute('data-motion-img', 'loading');
      if (img.complete && img.naturalWidth > 0) {
        // Already cached: show it on the next frame so the transition runs.
        window.requestAnimationFrame(reveal);
        return;
      }
      img.addEventListener('load', reveal, { once: true });
      img.addEventListener('error', reveal, { once: true });
      // Failsafe for images that never fire either event.
      window.setTimeout(reveal, 4000);
    });
  }

  /* ---------- one reveal engine (10 Dec 2026) ----------
     Every page runs the same rules, measured from claude.com:
     content rises 28px while it fades (opacity 0.6s, travel 1.1s on an
     expo-out curve), it starts when it is actually on screen, and things
     that arrive together cascade 70ms apart.

     Units come from three places:
       .reveal            authored blocks (hidden with .is-hidden)
       cards inside them  children of a grid or flex row, found here
       auto rows          pages with no .reveal at all

     Only content below the first screen is ever hidden, so nothing that
     has already painted flickers, and nothing is hidden without this
     script. Printing shows everything. */

  var SKIP = '.fig, figure, svg, form, nav, table, details, .demo, .system, .rc-faces, .ticker, ' +
             '.hero, .kpi, .faq, .site-footer, .site-header, [role="tablist"], [hidden], [data-motion-skip]';

  function isRow(el) {
    var n = el.children.length;
    if (n < 2 || n > 12) return false;
    var display = window.getComputedStyle(el).display;
    if (display !== 'grid' && display !== 'flex' && display !== 'inline-flex') return false;
    for (var i = 0; i < n; i++) {
      var c = el.children[i];
      if (c.classList.contains('reveal')) return false;
      var r = c.getBoundingClientRect();
      if (r.width < 120 || r.height < 44) return false;
    }
    return true;
  }

  function findRows(root) {
    var rows = [];
    var pool = [root].concat(Array.prototype.slice.call(root.querySelectorAll('ul, ol, dl, div')).slice(0, 60));
    pool.forEach(function (el) {
      if (el.closest(SKIP)) return;
      for (var i = 0; i < rows.length; i++) if (rows[i].contains(el)) return;
      if (isRow(el)) rows.push(el);
    });
    return rows;
  }

  function collectAuto() {
    var units = [];
    var sections = Array.prototype.slice.call(
      document.querySelectorAll('main section, main .hero, body > section, body > .hero')
    );
    if (!sections.length) sections = Array.prototype.slice.call(document.querySelectorAll('section'));

    sections.forEach(function (section) {
      // Long-form prose is for reading: it stays still.
      if (section.matches('.article-body, [hidden], [data-motion-skip]')) return;
      var host = section;
      var wrap = section.querySelector(':scope > .wrap');
      if (wrap) host = wrap;
      Array.prototype.slice.call(host.children).forEach(function (row) {
        if (row.hasAttribute('data-motion-skip')) return;
        if (!row.closest(SKIP) && isRow(row)) {
          Array.prototype.slice.call(row.children).forEach(function (child) {
            units.push({ el: child, card: true });
          });
        } else {
          units.push({ el: row, card: false });
        }
      });
    });
    return units;
  }

  function initReveal() {
    var units = [];
    var authored = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

    // A page that still drives .reveal itself keeps doing so.
    if (document.querySelector('.reveal.is-hidden, .reveal.is-visible')) return;

    if (authored.length) {
      authored.forEach(function (el) {
        units.push({ el: el, cls: true });
        findRows(el).forEach(function (row) {
          Array.prototype.slice.call(row.children).forEach(function (child) {
            units.push({ el: child, card: true });
          });
        });
      });
    } else if (document.body.getAttribute('data-motion') !== 'off') {
      units = collectAuto();
    }

    var fold = window.innerHeight;
    units = units.filter(function (u) {
      if (u.el.nodeType !== 1 || u.el.offsetParent === null) return false;
      return u.el.getBoundingClientRect().top >= fold;
    });
    if (!units.length) return;

    var byEl = new Map();
    units.forEach(function (u) {
      byEl.set(u.el, u);
      if (u.cls) u.el.classList.add('is-hidden');
      else {
        u.el.setAttribute('data-motion-item', 'hidden');
        if (u.card) u.el.setAttribute('data-motion-card', 'hidden');
      }
    });

    function show(u, order) {
      if (u.done) return;
      u.done = true;
      var delay = Math.min(order, 7) * 70;
      u.el.style.transitionDelay = delay + 'ms';
      if (u.cls) u.el.classList.remove('is-hidden');
      else {
        u.el.setAttribute('data-motion-item', 'shown');
        u.el.removeAttribute('data-motion-card');
      }
      // Hand the element back to its own hover transitions once it has landed.
      window.setTimeout(function () {
        u.el.style.transitionDelay = '';
        if (!u.cls) u.el.removeAttribute('data-motion-item');
      }, 1250 + delay);
    }

    var observer = new IntersectionObserver(function (entries) {
      var batch = [];
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        batch.push({ u: byEl.get(entry.target), r: entry.boundingClientRect });
      });
      // Things that arrive together cascade: top to bottom, then left to right.
      batch.sort(function (a, b) {
        return Math.abs(a.r.top - b.r.top) > 24 ? a.r.top - b.r.top : a.r.left - b.r.left;
      });
      batch.forEach(function (b, i) { if (b.u) show(b.u, i); });
    }, { threshold: 0, rootMargin: '0px 0px -9% 0px' });

    units.forEach(function (u) { observer.observe(u.el); });

    var showAll = function () {
      units.forEach(function (u) { show(u, 0); });
      observer.disconnect();
    };
    window.addEventListener('beforeprint', showAll, { once: true });
  }

  function start() {
    initImages();
    if (!supported || reduced) return;
    // Wait a frame so tabs, tickers and other page scripts have set up first:
    // only what is really laid out below the fold gets hidden.
    window.requestAnimationFrame(function () { window.requestAnimationFrame(initReveal); });
  }

  // Deferred scripts run before DOMContentLoaded, so this always lands after them.
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}());
