/* ==========================================================================
   Projects showcase
   A carousel: one screen tipped in 3D with the next projects stacked behind
   it, tabs that fill as the slideshow runs, arrows, keys and swipes.
   Changing project tears the screenshot into pixels and condenses the next
   one out of the cloud (js/rift.js). Tall screenshots scroll like someone is
   reading the site; Animator flips through its drawings.
   The slideshow waits while you point at it, focus it, or look elsewhere,
   and never starts on its own with reduced motion on.
   ========================================================================== */
(function () {
  'use strict';

  var show = document.querySelector('[data-showcase]');
  if (!show) return;

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function $(sel) { return show.querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || show).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function crew() { return window.Crew || null; }
  function motion() { return !reducedMotion.matches; }

  var stageBox = $('.showcase__stage');
  var stage = $('.stage');
  var frame = $('.stage__frame');
  var view = $('.stage__view');
  var img = $('.stage__img');
  var fade = $('.stage__fade');
  var urlText = $('.stage__url');
  var canvas = $('.stage__rift');
  var deck = $('.stage__deck');
  var deckImgs = $$('.deck__card img');
  var info = $('.showcase__info');
  var countNow = $('.count__now');
  var rail = $('.showcase__rail');
  var tabs = $$('[role="tab"]');
  var slides = $$('.slide');
  var playBtn = $('[data-play]');
  var announce = $('[data-announce]');
  var Rift = window.Rift;
  var rift = Rift && canvas && canvas.getContext ? new Rift.Stage(canvas) : null;
  var n = slides.length;
  if (!n || !stage || !img) return;

  var data = slides.map(function (el, i) {
    var shots = (el.getAttribute('data-shots') || el.getAttribute('data-shot') || '').split(/\s+/).filter(Boolean);
    var name = tabs[i] ? tabs[i].querySelector('.tab__name') : null;
    return {
      el: el,
      shots: shots,
      url: el.getAttribute('data-url') || '',
      href: el.getAttribute('data-href') || '#',
      label: el.getAttribute('data-label') || '',
      pan: el.hasAttribute('data-pan'),
      ms: parseInt(el.getAttribute('data-ms'), 10) || 8000,
      name: name ? name.textContent : 'Project ' + (i + 1)
    };
  });

  /* ---------- images ---------- */
  var cache = {};
  function load(src) {
    if (!cache[src]) {
      var im = new Image();
      var entry = { img: im };
      entry.ready = new Promise(function (resolve) {
        im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(resolve, resolve); };
        im.onerror = resolve;
      });
      im.decoding = 'async';
      im.src = src;
      cache[src] = entry;
    }
    return cache[src];
  }
  function preload() { data.forEach(function (d) { d.shots.forEach(function (s, k) { if (k === 0) load(s); }); }); }

  /* ---------- state ---------- */
  var index = 0;
  var currentSrc = img.getAttribute('src');
  var stopped = !motion();          // paused with the button (or by reduced motion)
  var hover = false, focusIn = false, inView = false, dragging = false, ready = false;
  var elapsed = 0, lastT = 0, raf = 0;
  var swapToken = 0, typeTimer = 0, cycleTimer = 0, cycleStep = 0, cycleWait = 0;

  slides.forEach(function (el, i) {
    Array.prototype.forEach.call(el.children, function (c, k) { c.style.setProperty('--i', k); });
    if (i !== index) el.inert = true;
  });
  show.classList.toggle('is-stopped', stopped);

  /* ---------- the screen ---------- */
  function geometry() {
    return {
      x: frame.offsetLeft + frame.clientLeft + view.offsetLeft - canvas.offsetLeft,
      y: frame.offsetTop + frame.clientTop + view.offsetTop - canvas.offsetTop,
      w: view.offsetWidth,
      h: view.offsetHeight
    };
  }
  function cellSize(w) { return Math.max(10, Math.round(w / 44)); }
  function panOffset() {
    var t = getComputedStyle(img).transform;
    var m = t && t !== 'none' ? t.match(/matrix\(([^)]+)\)/) : null;
    return m ? parseFloat(m[1].split(',')[5]) || 0 : 0;
  }
  function setImage(d, src) {
    img.src = src;
    currentSrc = src;
    view.classList.toggle('is-pan', d.pan);
  }

  /* Tall screenshots scroll down the page while they're up. */
  function startPan(d) {
    if (!d.pan || !motion()) return;
    img.style.transition = 'none';
    img.style.transform = 'translateY(0)';
    void img.offsetWidth;
    img.style.transition = 'transform ' + Math.max(4500, d.ms - 1800) + 'ms cubic-bezier(0.45, 0, 0.4, 1) 600ms';
    img.style.transform = 'translateY(calc(-100% + 100cqh))';
  }
  function stopPan() {
    img.style.transition = 'none';
    img.style.transform = '';
  }

  /* Animator flips through its drawings. */
  function startCycle(d) {
    if (d.shots.length < 2 || !motion()) return;
    d.shots.forEach(load);
    cycleStep = 0;
    cycleTimer = setInterval(function () {
      var next = (cycleStep + 1) % d.shots.length, src = d.shots[next], c = load(src);
      if (!c.img.complete || !c.img.naturalWidth) return;
      cycleStep = next;
      fade.src = src;
      fade.classList.add('is-on');
      clearTimeout(cycleWait);
      cycleWait = setTimeout(function () {
        img.src = src;
        currentSrc = src;
        (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(function () {
          fade.style.transition = 'none';
          fade.classList.remove('is-on');
          void fade.offsetWidth;
          fade.style.transition = '';
        });
      }, 850);
    }, 2600);
  }
  function stopCycle() {
    clearInterval(cycleTimer);
    clearTimeout(cycleWait);
    cycleTimer = 0;
    fade.classList.remove('is-on');
  }

  function extras(d) { stopCycle(); startPan(d); startCycle(d); }

  /* The address bar retypes itself. */
  function typeUrl(text) {
    clearInterval(typeTimer);
    if (!motion()) { urlText.textContent = text; return; }
    var cur = urlText.textContent, typed = 0;
    var cut = Math.max(1, Math.ceil(cur.length / 7));
    typeTimer = setInterval(function () {
      if (cur.length) {
        cur = cur.slice(0, Math.max(0, cur.length - cut));
        urlText.textContent = cur;
        return;
      }
      typed = Math.min(text.length, typed + 2);
      urlText.textContent = text.slice(0, typed);
      if (typed >= text.length) clearInterval(typeTimer);
    }, 26);
  }

  /* The next two projects wait in the stack behind the screen. */
  var deckTimer = 0;
  function setDeck(k, animate) {
    if (!deck || deckImgs.length < 2) return;
    var a = data[(k + 1) % n].shots[0], b = data[(k + 2) % n].shots[0];
    clearTimeout(deckTimer);
    if (!animate || !motion()) {
      deckImgs[0].src = a;
      deckImgs[1].src = b;
      return;
    }
    deck.classList.add('is-out');
    deckTimer = setTimeout(function () {
      deck.classList.add('is-shifting');
      deckImgs[0].src = a;
      deckImgs[1].src = b;
      void deck.offsetWidth;
      deck.classList.remove('is-out', 'is-shifting');
    }, 380);
  }

  function swapScreen(d, dir) {
    var token = ++swapToken;
    frame.href = d.href;
    frame.setAttribute('data-cursor', d.label);
    typeUrl(d.url);
    var next = load(d.shots[0]);
    if (!rift || !motion()) {
      stopCycle();
      stopPan();
      next.ready.then(function () {
        if (token !== swapToken) return;
        setImage(d, d.shots[0]);
        view.classList.remove('is-hidden');
        extras(d);
      });
      return;
    }
    next.ready.then(function () {
      if (token !== swapToken) return;
      rift.finish();
      var r = geometry();
      rift.fit();
      var leaving = Rift.snapshot(load(currentSrc).img, r.w, r.h, rift.dpr, panOffset());
      var arriving = Rift.snapshot(next.img, r.w, r.h, rift.dpr, 0);
      stopCycle();
      stopPan();
      setImage(d, d.shots[0]);
      view.classList.add('is-hidden');
      rift.play({
        rect: r, from: leaving, to: arriving, dir: dir, cell: cellSize(r.w),
        onLand: function () {
          view.classList.remove('is-hidden');
          if (token === swapToken) extras(d);
        }
      });
    });
  }

  /* ---------- the details ---------- */
  function enter(el) {
    if (!motion()) return;
    el.classList.remove('is-entering');
    void el.offsetWidth;
    el.classList.add('is-entering');
    clearTimeout(el._enter);
    el._enter = setTimeout(function () { el.classList.remove('is-entering'); }, 1500);
  }
  function countUp(scope) {
    if (!motion()) return;
    $$('[data-count]', scope).forEach(function (el) {
      var target = el.getAttribute('data-count'), to = parseFloat(target);
      if (!isFinite(to)) return;
      cancelAnimationFrame(el._raf || 0);
      var start = 0;
      el.textContent = '0';
      function step(now) {
        if (!start) start = now;
        var t = clamp((now - start - 280) / 1100, 0, 1);
        el.textContent = t < 1 ? String(Math.round(to * (1 - Math.pow(1 - t, 3)))) : target;
        el._raf = t < 1 ? requestAnimationFrame(step) : 0;
      }
      el._raf = requestAnimationFrame(step);
    });
  }
  function swapInfo(from, to) {
    var a = slides[from], b = slides[to];
    a.classList.remove('is-active', 'is-entering');
    a.inert = true;
    clearTimeout(a._leave);
    if (motion()) {
      a.classList.add('is-leaving');
      a._leave = setTimeout(function () { a.classList.remove('is-leaving'); }, 340);
    }
    clearTimeout(b._leave);
    b.classList.remove('is-leaving');
    b.inert = false;
    b.classList.add('is-active');
    enter(b);
    countUp(b);
  }
  function setTabs(k) {
    tabs.forEach(function (t, i) {
      var on = i === k;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      t.style.setProperty('--p', '0');
    });
    if (rail && rail.scrollWidth > rail.clientWidth + 2) {
      var tr = tabs[k].getBoundingClientRect(), rr = rail.getBoundingClientRect();
      var padL = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
      if (tr.left < rr.left + padL || tr.right > rr.right) {
        rail.scrollBy({ left: tr.left - rr.left - padL, behavior: motion() ? 'smooth' : 'auto' });
      }
    }
  }
  function setCount(k) {
    if (!countNow) return;
    countNow.textContent = pad(k + 1);
    if (!motion()) return;
    countNow.classList.remove('is-rolling');
    void countNow.offsetWidth;
    countNow.classList.add('is-rolling');
  }

  /* ---------- moving ---------- */
  function go(to, dir, how) {
    to = ((to % n) + n) % n;
    if (to === index) return;
    var from = index;
    index = to;
    elapsed = 0;
    dir = dir || (to > from ? 1 : -1);
    setTabs(to);
    setCount(to);
    swapInfo(from, to);
    swapScreen(data[to], dir);
    setDeck(to, true);
    if (how === 'user' && announce) {
      announce.textContent = data[to].name + ', project ' + (to + 1) + ' of ' + n;
    }
    sync();
  }
  function next(how) { go(index + 1, 1, how); }
  function prev(how) { go(index - 1, -1, how); }

  /* ---------- the slideshow ---------- */
  function running() {
    return ready && !stopped && inView && !hover && !focusIn && !dragging && !document.hidden;
  }
  function tick(now) {
    raf = 0;
    var dt = lastT ? Math.min(now - lastT, 100) : 0;
    lastT = now;
    if (!running()) { lastT = 0; return; }
    elapsed += dt;
    var p = clamp(elapsed / data[index].ms, 0, 1);
    tabs[index].style.setProperty('--p', p.toFixed(4));
    if (p >= 1) next('auto');
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    show.classList.toggle('is-stopped', stopped);
    if (playBtn) {
      playBtn.setAttribute('aria-label', stopped ? 'Play the slideshow' : 'Pause the slideshow');
      playBtn.setAttribute('data-cursor', stopped ? 'play' : 'pause');
    }
    if (running() && !raf) { lastT = 0; raf = requestAnimationFrame(tick); }
  }

  /* ---------- the first time it's seen: pixels gather into the screen ---------- */
  var introDue = false;
  function intro() {
    var d = data[index];
    introDue = false;
    if (!rift || !motion()) {
      view.classList.remove('is-hidden');
      ready = true;
      extras(d);
      sync();
      return;
    }
    var token = ++swapToken;
    var c = load(currentSrc);
    c.ready.then(function () {
      if (token !== swapToken) return;
      rift.finish();
      var r = geometry();
      rift.fit();
      view.classList.add('is-hidden');
      rift.play({
        rect: r, from: null, to: Rift.snapshot(c.img, r.w, r.h, rift.dpr, 0), dir: 1, cell: cellSize(r.w),
        onLand: function () {
          view.classList.remove('is-hidden');
          if (token === swapToken) extras(d);
          ready = true;
          sync();
        }
      });
    });
  }

  var c0 = crew();
  var building = !!(c0 && c0.isActive());
  if (motion() && rift) view.classList.add('is-hidden');   // empty until the pixels arrive
  setDeck(index, false);

  /* The screen fills when the crew has built it, or when it is first seen
     without the crew; built while off screen (jumped past), it waits. */
  function settle() { if (introDue && inView) intro(); }
  introDue = !building;
  stageBox.addEventListener('crew:built', function (e) {
    if (e.target !== stageBox) return;
    introDue = true;
    settle();
  });
  info.addEventListener('crew:built', function (e) { if (e.target === info) enter(slides[index]); });
  if (window.MutationObserver && building) {
    /* Replaying the build takes the screen down; it fills again when rebuilt. */
    new MutationObserver(function () {
      var c = crew();
      if (!stageBox.classList.contains('is-built') && c && c.isActive()) {
        swapToken++;
        if (rift) rift.finish();
        stopCycle();
        stopPan();
        ready = false;
        if (motion() && rift) view.classList.add('is-hidden');
      }
    }).observe(stageBox, { attributes: true, attributeFilter: ['class'] });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      if (entries.some(function (en) { return en.isIntersecting; })) preload();
    }, { rootMargin: '900px 0px' }).observe(show);
    new IntersectionObserver(function (entries) {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView && introDue && !building) enter(slides[index]);
      settle();
      sync();
    }, { threshold: 0.4 }).observe(stageBox);
  } else {
    inView = true;
    preload();
    settle();
  }

  /* ---------- controls ---------- */
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { go(i, i > index ? 1 : -1, 'user'); });
  });
  if (rail) {
    rail.addEventListener('keydown', function (e) {
      var k = e.key, to = -1;
      if (k === 'ArrowRight') to = (index + 1) % n;
      else if (k === 'ArrowLeft') to = (index - 1 + n) % n;
      else if (k === 'Home') to = 0;
      else if (k === 'End') to = n - 1;
      if (to < 0) return;
      e.preventDefault();
      e.stopPropagation();
      go(to, k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : to > index ? 1 : -1, 'user');
      tabs[to].focus();
    });
  }
  var prevBtn = $('[data-prev]'), nextBtn = $('[data-next]');
  if (prevBtn) prevBtn.addEventListener('click', function () { prev('user'); });
  if (nextBtn) nextBtn.addEventListener('click', function () { next('user'); });
  if (playBtn) {
    playBtn.addEventListener('click', function () {
      stopped = !stopped;
      if (announce) announce.textContent = stopped ? 'Slideshow paused' : 'Slideshow playing';
      sync();
    });
  }

  /* Arrow keys browse while you're pointing at the showcase or working in it. */
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (!hover && !focusIn) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (e.key === 'ArrowRight') next('user'); else prev('user');
  });

  show.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; sync(); } });
  show.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; sync(); } });
  show.addEventListener('focusin', function () { focusIn = true; sync(); });
  show.addEventListener('focusout', function (e) { focusIn = !!(e.relatedTarget && show.contains(e.relatedTarget)); sync(); });
  document.addEventListener('visibilitychange', sync);

  /* ---------- the screen leans toward the pointer, and swipes ---------- */
  stageBox.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || dragging || !motion()) return;
    var r = stageBox.getBoundingClientRect();
    var px = clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5;
    var py = clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
    stage.style.setProperty('--ry', (px * 10).toFixed(2) + 'deg');
    stage.style.setProperty('--rx', (-py * 7).toFixed(2) + 'deg');
    frame.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%');
    frame.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(1) + '%');
  });
  stageBox.addEventListener('pointerleave', function () {
    if (dragging) return;
    stage.style.removeProperty('--rx');
    stage.style.removeProperty('--ry');
  });

  var drag = null, eatClick = false;
  stageBox.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    eatClick = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  stageBox.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }   // scrolling the page
      if (Math.abs(dx) < 10) return;
      drag.moved = true;
      dragging = true;
      stage.classList.add('is-dragging');
      try { stageBox.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ }
      sync();
    }
    stage.style.setProperty('--ry', clamp(dx / 12, -18, 18).toFixed(2) + 'deg');
    stage.style.setProperty('--rx', '0deg');
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, moved = drag.moved;
    drag = null;
    if (!moved) return;
    dragging = false;
    eatClick = true;
    stage.classList.remove('is-dragging');
    stage.style.removeProperty('--ry');
    stage.style.removeProperty('--rx');
    if (e.type !== 'pointercancel' && Math.abs(dx) > 48) {
      if (dx < 0) next('user'); else prev('user');
    } else {
      sync();
    }
  }
  stageBox.addEventListener('pointerup', endDrag);
  stageBox.addEventListener('pointercancel', endDrag);
  frame.addEventListener('click', function (e) {
    if (eatClick) { e.preventDefault(); eatClick = false; }
  });
  frame.addEventListener('dragstart', function (e) { e.preventDefault(); });

  window.addEventListener('resize', function () { if (rift && rift.busy()) rift.finish(); });

  window.Showcase = { go: function (i) { go(i, i > index ? 1 : -1, 'user'); }, next: next, prev: prev, index: function () { return index; } };
})();
