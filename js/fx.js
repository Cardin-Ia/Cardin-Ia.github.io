/* ==========================================================================
   Scroll transitions
   The cursor crew builds the first screen and each section's title; the rest
   of the page arrives with its own transitions as it scrolls into view, so
   the cursors stay the main act without repeating themselves.

     data-fx="scramble"  text decodes from random glyphs
     data-fx="words"     words rise out of a blur, one after another
     data-fx="blur"      the block comes into focus
     data-fx="pop"       its children spring in one by one
     data-fx="stagger"   its children rise in sequence
     data-fx="flip"      tips up in 3D from its bottom edge
     data-fx="deal"      cards fan out from one stack, like a dealt hand
     data-fx="zoom"      zooms in, its icon spinning into place
     data-fx="slide"     wipes in from the left
     data-fx="swing"     swings in on a 3D hinge from the nearer side
     data-fx="draw"      the timeline draws itself and its stops pop in
     data-fx-items="sel" these descendants also pop in, after the block

   Pieces entering together are staggered. Nothing here runs with reduced
   motion, ?nobuild, or the build animation turned off (the head script
   only adds .fx when it should run). Replaying the build replays these too.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  window.__fxReady = true;
  var els = Array.prototype.slice.call(document.querySelectorAll('[data-fx]'));
  if (!root.classList.contains('fx')) return;
  if (!('IntersectionObserver' in window) || !els.length) { root.classList.remove('fx'); return; }

  var BASE = { scramble: 700, words: 800, blur: 1000, pop: 700, stagger: 800, flip: 1050, deal: 1100, zoom: 900, slide: 1000, swing: 1100, draw: 1500 };
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+<>/=';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function kind(el) { return el.getAttribute('data-fx'); }

  /* ---------- preparing pieces ---------- */
  function splitWords(el) {
    if (el._words) return el._words;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) if (n.nodeValue.trim()) nodes.push(n);
    var words = [];
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var w = document.createElement('span');
        w.className = 'fx-w';
        w.textContent = part;
        words.push(w);
        frag.appendChild(w);
      });
      node.parentNode.replaceChild(frag, node);
    });
    var step = clamp(900 / Math.max(1, words.length), 12, 34);
    words.forEach(function (w, k) { w.style.setProperty('--wd', Math.round(k * step) + 'ms'); });
    el._words = words;
    el._extra = Math.round(words.length * step);
    return words;
  }

  function prepare(el) {
    var k = kind(el);
    el._extra = 0;
    if (k === 'words') splitWords(el);
    else if (k === 'pop' || k === 'stagger') {
      var kids = el.children, step = k === 'pop' ? 55 : 80;
      for (var i = 0; i < kids.length; i++) kids[i].style.setProperty('--k', i);
      el.style.setProperty('--step', step + 'ms');
      el._extra = kids.length * step;
    } else if (k === 'draw') {
      el.querySelectorAll('.journey__stop').forEach(function (s, i) { s.style.setProperty('--k', i); });
      el._extra = 700;
    } else if (k === 'scramble') {
      el._texts = [];
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
      while ((n = walker.nextNode())) if (n.nodeValue.trim()) el._texts.push({ node: n, text: n.nodeValue });
    }
    var sel = el.getAttribute('data-fx-items');
    if (sel) {
      var items = el.querySelectorAll(sel);
      var start = k === 'stagger' ? el.children.length * 80 + 200 : BASE[k] * 0.55;
      var each = clamp(700 / Math.max(1, items.length), 18, 45);
      items.forEach(function (it, i) {
        it.classList.add('fx-item');
        it.style.setProperty('--id', Math.round(start + i * each) + 'ms');
      });
      el._extra = Math.max(el._extra, start + items.length * each + 600 - BASE[k]);
    }
  }

  /* Cards in a deal start stacked at the middle of their group; hinged cards
     swing from whichever side of the page they sit on. */
  function aim(el) {
    var k = kind(el);
    if (k !== 'deal' && k !== 'swing') return;
    var r = el.getBoundingClientRect();
    var box = (el.parentElement || el).getBoundingClientRect();
    if (k === 'deal') {
      el.style.setProperty('--dx', Math.round(box.left + box.width / 2 - (r.left + r.width / 2)) + 'px');
      el.style.setProperty('--dy', Math.round(clamp(box.top + box.height - r.top, 80, 260)) + 'px');
      el.style.setProperty('--rot', ((r.left + r.width / 2 < box.left + box.width / 2 ? -1 : 1) * (6 + Math.random() * 6)).toFixed(1) + 'deg');
    } else {
      var left = r.left + r.width / 2 < window.innerWidth / 2;
      el.style.setProperty('--so', left ? 'left' : 'right');
      el.style.setProperty('--sw', left ? '28deg' : '-28deg');
      el.style.setProperty('--sx', left ? '-40px' : '40px');
    }
  }

  function scramble(el, delay) {
    var texts = el._texts || [];
    var total = 650, t0 = 0;
    function frame(now) {
      if (!t0) t0 = now;
      var t = (now - t0 - delay) / total;
      texts.forEach(function (o, i) {
        var s = o.text, out = '', lead = clamp(t * 1.25 - i * 0.12, 0, 1), fixed = Math.floor(lead * s.length);
        for (var c = 0; c < s.length; c++) {
          var ch = s.charAt(c);
          out += c < fixed || /\s/.test(ch) ? ch : (t < 0 ? ' ' : GLYPHS.charAt((Math.random() * GLYPHS.length) | 0));
        }
        o.node.nodeValue = out;
      });
      if (t < 1.15 && el._playing) el._raf = requestAnimationFrame(frame);
      else texts.forEach(function (o) { o.node.nodeValue = o.text; });
    }
    el._raf = requestAnimationFrame(frame);
  }

  /* ---------- playing ---------- */
  function play(el, delay) {
    if (el._playing || el.classList.contains('fx-done')) return;
    el._playing = true;
    aim(el);
    el.style.setProperty('--d', delay + 'ms');
    el.classList.add('fx-in');
    if (kind(el) === 'scramble') scramble(el, delay);
    var ms = delay + (BASE[kind(el)] || 900) + (el._extra || 0);
    el.dispatchEvent(new CustomEvent('fx:in', { bubbles: true, detail: { ms: ms - delay, delay: delay } }));
    el._done = setTimeout(function () { done(el); }, ms + 80);
  }

  function done(el) {
    clearTimeout(el._done);
    cancelAnimationFrame(el._raf || 0);
    if (el._texts) el._texts.forEach(function (o) { o.node.nodeValue = o.text; });
    el._playing = false;
    el.classList.remove('fx-in');
    el.classList.add('fx-done');
  }

  function reset(el) {
    clearTimeout(el._done);
    cancelAnimationFrame(el._raf || 0);
    if (el._texts) el._texts.forEach(function (o) { o.node.nodeValue = o.text; });
    el._playing = false;
    el.classList.remove('fx-in', 'fx-done');
  }

  /* Whatever enters in the same moment goes in reading order, a beat apart. */
  var io = new IntersectionObserver(function (entries) {
    var fresh = entries.filter(function (en) { return en.isIntersecting; }).map(function (en) { return en.target; });
    if (!fresh.length) return;
    fresh.sort(function (a, b) {
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return Math.abs(ra.top - rb.top) > 24 ? ra.top - rb.top : ra.left - rb.left;
    });
    fresh.forEach(function (el, i) {
      io.unobserve(el);
      play(el, Math.min(i * 110, 660));
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });

  els.forEach(function (el) { prepare(el); io.observe(el); });

  /* Replay the build: everything below the first screen arrives again. */
  document.addEventListener('crew:replay', function () {
    els.forEach(function (el) { reset(el); io.unobserve(el); });
    requestAnimationFrame(function () { els.forEach(function (el) { io.observe(el); }); });
  });

  /* Skipping the build skips these as well. */
  document.addEventListener('crew:skip', function () {
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) { io.unobserve(el); done(el); }
    });
  });

  window.Fx = { done: function () { els.forEach(function (el) { io.unobserve(el); done(el); }); } };
})();
