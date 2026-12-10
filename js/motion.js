/* ==========================================================================
   Motion tied to the scroll and the pointer
   - The hero leaves in 3D: the portrait and its ring tip back and drift away.
   - Sections hand off: a title shrinks and fades as its section scrolls away,
     and a chapter counter rolls to the next section's number.
   - The About story lights up word by word as you read down it.
   - Section titles lean toward the pointer.
   - Buttons fill with colour from wherever the pointer came in.
   - Scrolling fast skews the carousel and the card grids a little.
   All of it stays still with reduced motion.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function still() { return reducedMotion.matches; }

  /* ---------- the About story lights up as it's read ---------- */
  var lit = $$('[data-highlight]').map(function (p) {
    var words = [];
    if (!still()) {
      var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null), nodes = [], t;
      while ((t = walker.nextNode())) if (t.nodeValue.trim()) nodes.push(t);
      nodes.forEach(function (node) {
        var frag = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement('span');
          w.className = 'hl-w';
          w.textContent = part;
          words.push(w);
          frag.appendChild(w);
        });
        node.parentNode.replaceChild(frag, node);
      });
      p.classList.add('is-highlight');
    }
    return { el: p, words: words, last: -1 };
  });
  function light(vh) {
    lit.forEach(function (o) {
      if (!o.words.length) return;
      var r = o.el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var q = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.22), 0, 1);
      var count = q * (o.words.length + 8);
      var key = Math.round(count * 4);
      if (key === o.last) return;
      o.last = key;
      for (var i = 0; i < o.words.length; i++) {
        var a = clamp(count - i, 0, 8) / 8;
        o.words[i].style.opacity = (0.18 + 0.82 * Math.min(1, a * 2.2)).toFixed(3);
      }
    });
  }

  /* ---------- the hero leaves in 3D ---------- */
  var hero = $('.hero');
  function heroExit(vh) {
    if (!hero) return;
    var h = hero.offsetHeight || vh;
    var p = clamp(window.scrollY / (h * 0.85), 0, 1);
    hero.style.setProperty('--hx', p.toFixed(4));
  }

  /* ---------- sections hand off ---------- */
  var heads = $$('.section__head, .contact__inner > .eyebrow, .contact__title');
  function handoff(vh) {
    heads.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -300 || r.top > vh) return;
      var q = clamp((vh * 0.3 - r.bottom) / (vh * 0.42), 0, 1);
      el.style.setProperty('--out', q.toFixed(4));
    });
  }

  /* The chapter counter: the section's number rolls to the next one. */
  var sections = $$('main > section[id]').filter(function (s) { return s.id !== 'top'; });
  var chapter = null, digits = [], chapterName = null, current = -1;
  function buildChapter() {
    chapter = document.createElement('div');
    chapter.className = 'chapter';
    chapter.setAttribute('aria-hidden', 'true');
    chapter.innerHTML =
      '<span class="chapter__num"><span class="chapter__digit"><span></span></span><span class="chapter__digit"><span></span></span></span>' +
      '<span class="chapter__rule"></span><span class="chapter__name"></span>';
    $$('.chapter__digit > span', chapter).forEach(function (col) {
      col.innerHTML = '0123456789'.split('').map(function (n) { return '<i>' + n + '</i>'; }).join('');
      digits.push(col);
    });
    chapterName = $('.chapter__name', chapter);
    document.body.appendChild(chapter);
    /* Step aside for the footer, which sits in the same corner. */
    var foot = document.querySelector('.footer');
    if (foot && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { chapter.classList.toggle('is-tucked', en[0].isIntersecting); }).observe(foot);
    }
  }
  function sectionName(s) {
    var eb = $('.eyebrow', s);
    if (!eb) return s.id;
    var num = $('.eyebrow__num', eb);
    return eb.textContent.replace(num ? num.textContent : '', '').trim();
  }
  function setChapter(k) {
    if (k === current) return;
    current = k;
    chapter.classList.toggle('is-on', k >= 0);
    if (k < 0) return;
    var num = pad2(k + 1);
    digits[0].style.transform = 'translateY(' + (-num.charCodeAt(0) + 48) + 'em)';
    digits[1].style.transform = 'translateY(' + (-num.charCodeAt(1) + 48) + 'em)';
    var name = sectionName(sections[k]);
    chapterName.classList.remove('is-in');
    void chapterName.offsetWidth;
    chapterName.textContent = name;
    chapterName.classList.add('is-in');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function whichSection(vh) {
    var k = -1;
    for (var i = 0; i < sections.length; i++) if (sections[i].getBoundingClientRect().top < vh * 0.5) k = i;
    if (k === sections.length - 1 && window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) return k;
    return k;
  }

  /* ---------- scroll speed skews a few blocks ---------- */
  var skew = 0, lastY = window.scrollY, lastT = 0, velocity = 0;

  /* ---------- one loop for all of it ---------- */
  var raf = 0;
  function frame(now) {
    raf = 0;
    var vh = window.innerHeight;
    if (chapter) setChapter(whichSection(vh));
    if (still()) return;
    heroExit(vh);
    handoff(vh);
    light(vh);
    var dt = lastT ? Math.max(1, now - lastT) : 16;
    lastT = now;
    var dy = window.scrollY - lastY;
    lastY = window.scrollY;
    velocity = velocity * 0.7 + (dy / dt) * 0.3;
    var want = clamp(velocity * 1.4, -4, 4);
    skew += (want - skew) * 0.2;
    if (Math.abs(skew) < 0.01 && Math.abs(want) < 0.01) skew = 0;
    root.style.setProperty('--skew', skew.toFixed(3));
    if (skew !== 0 || Math.abs(velocity) > 0.001) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  function queue() { if (!raf) raf = requestAnimationFrame(frame); }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);

  /* ---------- section titles lean toward the pointer ---------- */
  var titles = $$('.section__title, .contact__title');
  var mx = -1e4, my = -1e4, magRaf = 0;
  function magnet() {
    magRaf = 0;
    titles.forEach(function (t) {
      var r = t.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var cx = clamp(mx, r.left, r.right), cy = clamp(my, r.top, r.bottom);
      var dist = Math.hypot(mx - cx, my - cy), reach = 160;
      if (dist > reach || !t.classList.contains('is-built') && root.classList.contains('crew-on')) {
        t.style.removeProperty('--mgx');
        t.style.removeProperty('--mgy');
        return;
      }
      var pull = 1 - dist / reach;
      var ox = (mx - (r.left + r.width / 2)) / (r.width / 2), oy = (my - (r.top + r.height / 2)) / (r.height / 2);
      t.style.setProperty('--mgx', (clamp(ox, -1, 1) * 12 * pull).toFixed(2) + 'px');
      t.style.setProperty('--mgy', (clamp(oy, -1, 1) * 7 * pull).toFixed(2) + 'px');
    });
  }
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || !finePointer.matches || still()) return;
    mx = e.clientX;
    my = e.clientY;
    if (!magRaf) magRaf = requestAnimationFrame(magnet);
  }, { passive: true });
  document.addEventListener('pointerleave', function () { mx = my = -1e4; if (!magRaf) magRaf = requestAnimationFrame(magnet); });

  /* ---------- buttons fill from where the pointer came in ---------- */
  function edgePoint(el, e) {
    var r = el.getBoundingClientRect();
    el.style.setProperty('--fill-x', clamp((e.clientX - r.left) / r.width * 100, 0, 100).toFixed(1) + '%');
    el.style.setProperty('--fill-y', clamp((e.clientY - r.top) / r.height * 100, 0, 100).toFixed(1) + '%');
  }
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var el = e.target.closest && e.target.closest('.btn, .icon-btn, .ctl');
    if (!el || el.contains(e.relatedTarget)) return;
    edgePoint(el, e);
    el.classList.add('is-fill');
  });
  document.addEventListener('pointerout', function (e) {
    var el = e.target.closest && e.target.closest('.btn, .icon-btn, .ctl');
    if (!el || el.contains(e.relatedTarget)) return;
    edgePoint(el, e);
    el.classList.remove('is-fill');
  });

  /* ---------- start ---------- */
  if (sections.length) buildChapter();
  queue();
})();
