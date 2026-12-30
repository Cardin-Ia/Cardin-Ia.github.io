/* ==========================================================================
   Projects carousel
   Every project's window stands in a 3D coverflow: the one in front is live,
   the others wait at the sides, turned and dimmed. Drag or swipe the windows
   (they follow your hand and coast when you let go), click one to bring it
   forward, or use the arrows, the dots, the keyboard or a sideways trackpad
   swipe. Each project arrives with its own entrance (js/entrances.js).
   The slideshow moves on by itself while the carousel is on screen and
   nobody is pointing at it; it never starts with reduced motion.
   Links in the details show a preview card that follows the pointer.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('[data-carousel]');
  if (!root) return;

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  function motion() { return !reducedMotion.matches; }
  function $(sel, ctx) { return (ctx || root).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function pad(k) { return (k < 10 ? '0' : '') + k; }

  var stage = $('.carousel__stage');
  var ring = $('.carousel__ring');
  var canvas = $('.carousel__fx');
  /* Entrances need a 2D canvas; without one every window simply shows its still screenshot. */
  var canDraw = false;
  try { canDraw = !!(canvas && canvas.getContext && canvas.getContext('2d')); } catch (e) { canDraw = false; }
  var label = $('[data-fx-label]');
  var countNow = $('.count__now');
  var announce = $('[data-announce]');
  var playBtn = $('[data-play]');
  var pips = $$('.pip');
  var panels = $$('.cpanel');
  var wins = $$('.cw');
  var n = wins.length;
  if (!n || !ring) return;

  var data = wins.map(function (el, i) {
    var panel = panels[i];
    var title = panel ? $('.project__title', panel) : null;
    return {
      el: el,
      frame: $('.cw__frame', el),
      view: $('.cw__view', el),
      img: $('.cw__img', el),
      fade: $('.cw__fade', el),
      fx: el.getAttribute('data-fx-in'),
      fxName: el.getAttribute('data-fx-name') || '',
      pan: el.hasAttribute('data-pan'),
      shots: (el.getAttribute('data-shots') || '').split(/\s+/).filter(Boolean),
      clip: el.getAttribute('data-clip') || '',
      video: null,
      name: title ? title.textContent.trim() : 'Project ' + (i + 1),
      panel: panel
    };
  });

  /* ---------- state ---------- */
  var pos = 0, target = 0, index = 0;
  var stopped = !motion();
  var hover = false, focusIn = false, inView = false, dragging = false;
  var elapsed = 0, lastT = 0, autoRaf = 0;
  var moveRaf = 0, moveLast = 0;
  var fxCtl = null, fxFor = -1, entered = false, pendingEnter = false;
  var tiltX = 0, tiltY = 0;
  var cycleTimer = 0, cycleSwap = 0, cycleStep = 0;
  var ripple = null;

  panels.forEach(function (p, i) {
    Array.prototype.forEach.call(p.children, function (c, k) { c.style.setProperty('--i', k); });
    if (i !== 0) p.inert = true;
  });
  root.classList.toggle('is-stopped', stopped);
  if (motion() && window.Entrances) data[0].el.classList.add('is-waiting');
  if (canvas) data[0].el.appendChild(canvas);

  /* ---------- placing the windows ---------- */
  function cardWidth() { return data[0].el.offsetWidth || 600; }
  function offset(i) {
    var d = mod(i - pos, n);
    return d >= n / 2 ? d - n : d;
  }
  function layout() {
    var cw = cardWidth(), narrow = window.innerWidth < 760;
    var near = narrow ? 0.86 : 0.64, far = narrow ? 0.3 : 0.3;
    data.forEach(function (d, i) {
      var o = offset(i), a = Math.abs(o), s = o < 0 ? -1 : 1;
      var x = (a <= 1 ? a * near : near + (a - 1) * far) * cw * s;
      var ry = -clamp(o, -1, 1) * (narrow ? 30 : 40) - (a > 1 ? s * (a - 1) * 8 : 0);
      var z = -Math.min(a, 2.6) * (narrow ? 150 : 200);
      var sc = 1 - Math.min(a, 2) * 0.08;
      var front = Math.max(0, 1 - a * 2);
      var t = 'translate3d(' + x.toFixed(1) + 'px,0,' + z.toFixed(1) + 'px) rotateY(' + ry.toFixed(2) + 'deg)';
      if (front > 0 && (tiltX || tiltY)) t += ' rotateX(' + (tiltX * front).toFixed(2) + 'deg) rotateY(' + (tiltY * front).toFixed(2) + 'deg)';
      t += ' scale(' + sc.toFixed(3) + ')';
      d.el.style.transform = t;
      d.el.style.zIndex = String(100 - Math.round(a * 10));
      d.el.style.opacity = a > 2.4 ? String(clamp(1 - (a - 2.4) / 0.6, 0, 1)) : '';
      d.el.style.setProperty('--dim', Math.min(a, 1).toFixed(3));
      d.el.classList.toggle('is-front', a < 0.5);
    });
  }

  /* ---------- motion between windows ---------- */
  function animate(now) {
    moveRaf = 0;
    var dt = moveLast ? Math.min(now - moveLast, 64) : 16;
    moveLast = now;
    if (!dragging) {
      var k = 1 - Math.exp(-dt / 120);
      pos += (target - pos) * k;
      if (Math.abs(target - pos) < 0.0015) pos = target;
    }
    layout();
    if (pendingEnter && Math.abs(target - pos) < 0.08) { pendingEnter = false; enter(index); }
    if (dragging || pos !== target) moveRaf = requestAnimationFrame(animate);
    else moveLast = 0;
  }
  function kick() { if (!moveRaf) { moveLast = 0; moveRaf = requestAnimationFrame(animate); } }

  function go(k, how) {
    var next = mod(k, n);
    var steps = mod(next - mod(Math.round(target), n), n);
    if (steps > n / 2) steps -= n;
    target = Math.round(target) + steps;
    setIndex(next, how);
    if (!motion()) { pos = target; layout(); enter(index); return; }
    pendingEnter = true;
    kick();
  }
  function setIndex(next, how) {
    var prev = index;
    elapsed = 0;
    if (next === prev && entered) return;
    stopFx(true);
    stopLive(data[prev]);
    index = next;
    swapPanel(prev, next);
    pips.forEach(function (p, i) {
      if (i === next) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current');
      p.style.setProperty('--p', '0');
    });
    setCount(next);
    if (how === 'user' && announce) announce.textContent = data[next].name + ', project ' + (next + 1) + ' of ' + n;
  }

  /* ---------- the details under the windows ---------- */
  function swapPanel(from, to) {
    if (from === to) return;
    var a = panels[from], b = panels[to];
    if (!a || !b) return;
    a.classList.remove('is-active', 'is-entering');
    a.inert = true;
    clearTimeout(a._t);
    if (motion()) {
      a.classList.add('is-leaving');
      a._t = setTimeout(function () { a.classList.remove('is-leaving'); }, 320);
    }
    clearTimeout(b._t);
    b.classList.remove('is-leaving');
    b.inert = false;
    b.classList.add('is-active');
    root.dispatchEvent(new CustomEvent('carousel:change', { detail: { panel: b } }));
    if (motion()) {
      b.classList.add('is-entering');
      b._t = setTimeout(function () { b.classList.remove('is-entering'); }, 1500);
    }
    countUp(b);
  }
  function countUp(scope) {
    if (!motion()) return;
    $$('[data-count]', scope).forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-count')), final = el.getAttribute('data-count');
      if (!isFinite(to)) return;
      cancelAnimationFrame(el._raf || 0);
      var start = 0;
      el.textContent = '0';
      function step(now) {
        if (!start) start = now;
        var t = clamp((now - start - 250) / 1000, 0, 1);
        el.textContent = t < 1 ? String(Math.round(to * (1 - Math.pow(1 - t, 3)))) : final;
        el._raf = t < 1 ? requestAnimationFrame(step) : 0;
      }
      el._raf = requestAnimationFrame(step);
    });
  }
  function setCount(k) {
    if (!countNow) return;
    countNow.textContent = pad(k + 1);
    if (!motion()) return;
    countNow.classList.remove('is-rolling');
    void countNow.offsetWidth;
    countNow.classList.add('is-rolling');
  }
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+/<>';
  function setLabel(text) {
    if (!label) return;
    cancelAnimationFrame(label._raf || 0);
    if (!motion()) { label.textContent = text; return; }
    var t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      var p = clamp((now - t0) / 520, 0, 1), fixed = Math.floor(p * text.length), out = '';
      for (var i = 0; i < text.length; i++) out += i < fixed || text[i] === ' ' ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      label.textContent = out;
      label._raf = p < 1 ? requestAnimationFrame(step) : 0;
    }
    label._raf = requestAnimationFrame(step);
  }

  /* ---------- entrances ---------- */
  function ready(img) {
    if (img.complete && img.naturalWidth) return (img.decode ? img.decode() : Promise.resolve()).catch(function () {});
    if (img.loading === 'lazy') img.loading = 'eager';
    return new Promise(function (res) {
      img.addEventListener('load', res, { once: true });
      img.addEventListener('error', res, { once: true });
    });
  }
  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    return dpr;
  }
  function screenRect(d) {
    var m = -canvas.offsetLeft;
    return {
      x: m + d.frame.clientLeft + d.view.offsetLeft,
      y: -canvas.offsetTop + d.frame.clientTop + d.view.offsetTop,
      w: d.view.offsetWidth,
      h: d.view.offsetHeight
    };
  }
  function clearCanvas() {
    if (!canDraw) return;
    var g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
  }
  function stopFx(quiet) {
    if (ripple) { ripple.stop(); ripple = null; }
    if (fxCtl) {
      var c = fxCtl;
      fxCtl = null;
      c.stop();
    }
    data.forEach(function (d) { d.el.classList.remove('is-entering', 'is-waiting'); });
    if (!quiet) clearCanvas();
  }
  function enter(k) {
    var d = data[k];
    var first = !entered;
    entered = true;
    setLabel(d.fxName);
    if (first) sync();                                   // the slideshow can start now
    stopFx();
    stopLive(d);
    if (document.documentElement.classList.contains('no-entrances') || !motion() || !window.Entrances || !canDraw) { goLive(d); return; }
    d.el.classList.add('is-waiting');
    clipFor(d);
    ready(d.img).then(function () {
      if (k !== index || fxCtl) return;
      d.el.appendChild(canvas);
      var dpr = fit();
      d.el.classList.remove('is-waiting');
      d.el.classList.add('is-entering');
      fxFor = k;
      var ctl;
      try {
      ctl = window.Entrances.play(d.fx, {
        canvas: canvas, rect: screenRect(d), dpr: dpr, img: d.img,
        done: function () {
          if (fxCtl === ctl) fxCtl = null;
          d.el.classList.remove('is-entering');
          clearCanvas();
          if (k === index) goLive(d);
        }
      });
      } catch (err) {                                     // the effect couldn't run: show the still
        d.el.classList.remove('is-entering');
        clearCanvas();
        goLive(d);
        return;
      }
      fxCtl = ctl;
    });
  }

  /* A recording of the real site being used, played once the entrance lands. */
  function clipFor(d) {
    if (!d.clip || !motion()) return null;
    if (!d.video) {
      var v = document.createElement('video');
      v.className = 'cw__clip';
      v.muted = true; v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
      v.preload = 'auto';
      v.disablePictureInPicture = true;
      v.poster = d.img.getAttribute('src');
      v.addEventListener('playing', function () { if (d.el.classList.contains('is-live')) v.classList.add('is-on'); });
      v.addEventListener('ended', function () {
        if (data[index] !== d || !d.el.classList.contains('is-live')) return;
        if (running()) go(index + 1, 'auto');                 // the slideshow moves on after one run
        else { v.currentTime = 0; v.play().catch(function () {}); }   // someone is watching: keep it going
      });
      v.addEventListener('error', function () { d.clipFailed = true; v.classList.remove('is-on'); });
      v.src = d.clip;
      d.img.parentNode.insertBefore(v, d.img.nextSibling);
      d.video = v;
    }
    return d.video;
  }
  function clipOn(d) { return !!(d && d.video && !d.clipFailed && d.video.classList.contains('is-on')); }

  /* While a window is in front, its site is shown in use. */
  function goLive(d) {
    d.el.classList.add('is-live');
    var v = clipFor(d);
    if (v && !d.clipFailed) {
      try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
      var pl = v.play();
      if (pl && pl.catch) pl.catch(function () { d.clipFailed = true; });
      return;
    }
    if (d.shots.length > 1 && motion()) {
      d.shots.forEach(function (src) { var im = new Image(); im.decoding = 'async'; im.src = src; });
      clearInterval(cycleTimer);
      cycleStep = 0;
      cycleTimer = setInterval(function () {
        var next = (cycleStep + 1) % d.shots.length, src = d.shots[next], probe = new Image();
        probe.src = src;
        if (!probe.complete) return;
        cycleStep = next;
        d.fade.src = src;
        d.fade.classList.add('is-on');
        clearTimeout(cycleSwap);
        cycleSwap = setTimeout(function () {
          d.img.src = src;
          ready(d.img).then(function () {
            d.fade.style.transition = 'none';
            d.fade.classList.remove('is-on');
            void d.fade.offsetWidth;
            d.fade.style.transition = '';
          });
        }, 850);
      }, 2800);
    }
  }
  function stopLive(d) {
    if (!d) return;
    d.el.classList.remove('is-live');
    if (d.video) { d.video.pause(); d.video.classList.remove('is-on'); }
    clearInterval(cycleTimer);
    clearTimeout(cycleSwap);
    cycleTimer = 0;
    if (d.fade) d.fade.classList.remove('is-on');
    if (d.shots.length > 1 && d.img.getAttribute('src') !== d.shots[0]) d.img.src = d.shots[0];
  }

  /* ---------- the slideshow ---------- */
  function running() { return !stopped && inView && !hover && !focusIn && !dragging && !document.hidden && !document.querySelector('#studio[open]') && entered; }
  var DWELL = 9500;
  function tick(now) {
    autoRaf = 0;
    var dt = lastT ? Math.min(now - lastT, 100) : 0;
    lastT = now;
    if (!running()) { lastT = 0; return; }
    var d = data[index], p;
    if (d.clip && !d.clipFailed && motion() && (fxCtl || d.el.classList.contains('is-live'))) {
      /* A clip sets its own pace: the bar follows it, and its end moves the slideshow on. */
      var v = d.video;
      p = v && v.duration && isFinite(v.duration) && clipOn(d) ? clamp(v.currentTime / v.duration, 0, 1) : 0;
      if (pips[index]) pips[index].style.setProperty('--p', p.toFixed(4));
    } else {
      if (!fxCtl) elapsed += dt;
      p = clamp(elapsed / DWELL, 0, 1);
      if (pips[index]) pips[index].style.setProperty('--p', p.toFixed(4));
      if (p >= 1) go(index + 1, 'auto');
    }
    autoRaf = requestAnimationFrame(tick);
  }
  function sync() {
    root.classList.toggle('is-stopped', stopped);
    if (playBtn) {
      playBtn.setAttribute('aria-label', stopped ? 'Play the slideshow' : 'Pause the slideshow');
      playBtn.setAttribute('data-cursor', stopped ? 'play' : 'pause');
    }
    if (running() && !autoRaf) { lastT = 0; autoRaf = requestAnimationFrame(tick); }
  }

  /* ---------- controls ---------- */
  var prevBtn = $('[data-prev]'), nextBtn = $('[data-next]'), replayBtn = $('[data-replay-fx]');
  if (prevBtn) prevBtn.addEventListener('click', function () { go(index - 1, 'user'); });
  if (nextBtn) nextBtn.addEventListener('click', function () { go(index + 1, 'user'); });
  if (replayBtn) replayBtn.addEventListener('click', function () { elapsed = 0; enter(index); });
  if (playBtn) playBtn.addEventListener('click', function () { stopped = !stopped; elapsed = stopped ? elapsed : 0; sync(); });
  pips.forEach(function (p, i) { p.addEventListener('click', function () { go(i, 'user'); }); });

  root.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select, #playgrounds')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1, 'user'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1, 'user'); }
  });
  document.addEventListener('keydown', function (e) {
    if (!hover || e.defaultPrevented || root.contains(document.activeElement)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = document.activeElement;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1, 'user'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1, 'user'); }
  });

  root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; sync(); } });
  root.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; sync(); } });
  root.addEventListener('focusin', function (e) {
    /* Keep the selected project in place during keyboard navigation and demo edits. */
    var t = e.target;
    focusIn = !!(t && t.matches && t.matches(':focus-visible, #playgrounds, #playgrounds *'));
    sync();
  });
  root.addEventListener('focusout', function (e) { focusIn = !!(e.relatedTarget && root.contains(e.relatedTarget)); sync(); });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('studiochange', sync);

  /* ---------- dragging and swiping ---------- */
  var down = null, eatClick = false;
  stage.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, pos: pos, t: performance.now(), id: e.pointerId, moved: false, vx: 0, lx: e.clientX, lt: performance.now() };
  });
  stage.addEventListener('pointermove', function (e) {
    if (down && e.pointerId === down.id) {
      var dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
        down.moved = true;
        dragging = true;
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
        root.classList.add('is-dragging');
        stopFx();
        tiltX = tiltY = 0;
        sync();
      }
      if (down.moved) {
        var now = performance.now(), unit = cardWidth() * (window.innerWidth < 760 ? 0.86 : 0.64);
        pos = down.pos - dx / unit;
        down.vx = 0.8 * down.vx + 0.2 * ((e.clientX - down.lx) / Math.max(1, now - down.lt)) / unit;
        down.lx = e.clientX;
        down.lt = now;
        target = pos;
        kick();
        return;
      }
    }
    pointTilt(e);
  });
  function release(e) {
    if (!down || (e && e.pointerId !== down.id)) return;
    var d = down;
    down = null;
    if (!d.moved) return;
    dragging = false;
    eatClick = true;
    setTimeout(function () { eatClick = false; }, 0);
    root.classList.remove('is-dragging');
    var fling = clamp(-d.vx * 260, -2, 2);
    var to = Math.round(pos + fling);
    target = pos;
    go(to, 'user');
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  /* Touch pointers are captured by the touched element first; only the stage's own loss ends a drag. */
  stage.addEventListener('lostpointercapture', function (e) { if (e.target === stage) release(e); });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* A click on a side window brings it forward; on the front one, it opens. */
  data.forEach(function (d, i) {
    d.frame.addEventListener('click', function (e) {
      if (eatClick) { e.preventDefault(); return; }
      if (i !== index) { e.preventDefault(); go(i, 'user'); }
    });
  });

  /* Sideways trackpad swipes turn the carousel. */
  var wheelTimer = 0, wheelFrom = null, wheelForget = 0;
  stage.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 2) return;
    e.preventDefault();
    clearTimeout(wheelForget);
    if (wheelFrom === null) { stopFx(); wheelFrom = pos; }
    pos += e.deltaX / (cardWidth() * 1.1);
    target = pos;
    kick();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () {
      /* A deliberate swipe always moves at least one window, in its direction. */
      var moved = pos - wheelFrom, to = Math.round(pos);
      if (moved > 0.12 && to <= wheelFrom) to = Math.floor(wheelFrom) + 1;
      if (moved < -0.12 && to >= wheelFrom) to = Math.ceil(wheelFrom) - 1;
      if (to === Math.round(wheelFrom)) {
        /* Too small to count yet: slow, choppy swipes keep adding up for a moment. */
        wheelForget = setTimeout(function () { wheelFrom = null; }, 500);
      } else {
        wheelFrom = null;
      }
      go(to, 'user');
    }, 180);
  }, { passive: false });

  /* The front window turns toward the pointer; Eco Clean ripples under it. */
  function pointTilt(e) {
    if (e.pointerType !== 'mouse' || !finePointer.matches || !motion() || dragging) return;
    var d = data[index], r = d.view.getBoundingClientRect();
    var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 34 && e.clientY <= r.bottom;
    if (inside) {
      var fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      tiltY = (fx - 0.5) * 10;
      tiltX = (0.5 - fy) * 7;
      d.el.style.setProperty('--gx', (fx * 100).toFixed(1) + '%');
      d.el.style.setProperty('--gy', (fy * 100).toFixed(1) + '%');
      if (d.fx === 'water' && !fxCtl && window.Entrances && d.el.classList.contains('is-live')) {
        if (!ripple || !ripple.alive()) {
          d.el.appendChild(canvas);
          var dpr = fit();
          ripple = window.Entrances.ripples({ canvas: canvas, rect: screenRect(d), dpr: dpr, img: clipOn(d) ? d.video : d.img, done: function () { ripple = null; } });
        }
        ripple.poke(clamp(fx, 0, 1), clamp(fy, 0, 1));
      }
    } else {
      tiltX = tiltY = 0;
      if (ripple) ripple.lift();
    }
    kick();
  }
  stage.addEventListener('pointerleave', function () {
    tiltX = tiltY = 0;
    if (ripple) ripple.lift();
    kick();
  });

  /* ---------- starting ---------- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        inView = en.isIntersecting && en.intersectionRatio >= 0.3;
        if (inView && !entered) setTimeout(function () { if (!entered && inView) enter(index); }, 450);
      });
      sync();
    }, { threshold: [0, 0.3, 0.6] }).observe(ring);
  } else { inView = true; enter(index); }

  // A shared project link opens its window before the first entrance runs.
  var project = new URLSearchParams(location.search).get('project');
  var linked = panels.findIndex(function (panel) {
    return project ? panel.id === 'project-' + project : location.hash === '#' + panel.id;
  });
  if (linked > 0) {
    data[0].el.classList.remove('is-waiting');
    pos = target = linked;
    setIndex(linked, 'link');
  }
  if (linked >= 0 && location.hash === '#' + panels[linked].id) {
    var story = $('details.case', panels[linked]);
    if (story) story.open = true;
  }
  window.addEventListener('resize', function () { layout(); });
  layout();

  /* Replaying the page's build replays the front entrance. */
  document.addEventListener('crew:replay', function () { entered = false; });

  /* ---------- link previews ---------- */
  var peek = null, peekOn = false, px = 0, py = 0, tx = 0, ty = 0, peekRaf = 0;
  function peekFrame() {
    peekRaf = 0;
    px += (tx - px) * (motion() ? 0.22 : 1);
    py += (ty - py) * (motion() ? 0.22 : 1);
    var w = peek.offsetWidth, h = peek.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var x = px + 22, y = py + 26;
    if (x + w > vw - 12) x = px - w - 18;
    if (y + h > vh - 12) y = py - h - 18;
    peek.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    if (peekOn && (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3)) peekRaf = requestAnimationFrame(peekFrame);
  }
  function showPeek(a, e) {
    if (!peek) {
      peek = document.createElement('div');
      peek.className = 'peek';
      peek.setAttribute('aria-hidden', 'true');
      document.body.appendChild(peek);
    }
    var panel = a.closest('.cpanel'), k = panels.indexOf(panel), d = data[k];
    var href = a.getAttribute('href') || '', html;
    if (/github\.com/.test(href)) {
      var repo = href.replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '').split('/');
      var tags = panel ? $$('.tags li', panel).slice(0, 4).map(function (li) { return '<span>' + li.textContent + '</span>'; }).join('') : '';
      html = '<div class="peek__repo"><svg class="icon"><use href="#i-github"/></svg><span>' + (repo[0] || '') + ' / <b>' + (repo[1] || '') + '</b></span></div>' +
        '<p class="peek__desc">' + (d ? d.name : '') + ': the source code</p><div class="peek__tags">' + tags + '</div>';
      peek.className = 'peek peek--code';
    } else {
      var host = href.replace(/^https?:\/\//, '').replace(/\/$/, '');
      var src = d ? (d.shots[0] || d.img.getAttribute('src')) : '';
      html = '<div class="peek__bar"><span class="dots"><i></i><i></i><i></i></span><span class="peek__url"><svg class="icon"><use href="#i-lock"/></svg>' + host + '</span></div>' +
        '<div class="peek__shot"><img src="' + src + '" alt=""></div>';
      peek.className = 'peek peek--site';
    }
    peek.innerHTML = html;
    tx = px = e.clientX;
    ty = py = e.clientY;
    peekOn = true;
    peekFrame();
    void peek.offsetWidth;
    peek.classList.add('is-on');
  }
  function hidePeek() {
    peekOn = false;
    if (peek) peek.classList.remove('is-on');
  }
  $$('.cpanel .project__links a').forEach(function (a) {
    a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && finePointer.matches) showPeek(a, e); });
    a.addEventListener('pointermove', function (e) {
      if (!peekOn) return;
      tx = e.clientX;
      ty = e.clientY;
      if (!peekRaf) peekRaf = requestAnimationFrame(peekFrame);
    });
    a.addEventListener('pointerleave', hidePeek);
    a.addEventListener('click', hidePeek);
  });
  window.addEventListener('scroll', hidePeek, { passive: true });

  window.Carousel = {
    go: function (k) { go(k, 'user'); },
    next: function () { go(index + 1, 'user'); },
    prev: function () { go(index - 1, 'user'); },
    index: function () { return index; },
    busy: function () { return !!fxCtl; }
  };
})();
