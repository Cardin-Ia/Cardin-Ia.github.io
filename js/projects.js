/* ==========================================================================
   Projects
   Every project is on the page at once, each in a browser window tipped in
   3D. As one scrolls into view its window drops into place and the
   screenshot condenses out of a cloud of gray pixels (js/rift.js). The
   windows lean as they travel up the screen and turn toward the pointer.
   Tall screenshots scroll like someone is reading the site; Animator flips
   through its drawings. With reduced motion (or the build animation off)
   the screenshots are simply there.
   ========================================================================== */
(function () {
  'use strict';

  var list = document.querySelector('[data-projects]');
  if (!list) return;

  var root = document.documentElement;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var Rift = window.Rift;
  function motion() { return !reducedMotion.matches; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* Only build the windows in if the rest of the page is animating in too. */
  var animateIn = root.classList.contains('fx') && motion();

  var projects = Array.prototype.slice.call(list.querySelectorAll('[data-proj]')).map(function (el) {
    var p = {
      el: el,
      media: el.querySelector('.proj__media'),
      tilt: el.querySelector('.proj__tilt'),
      frame: el.querySelector('.proj__frame'),
      view: el.querySelector('.proj__view'),
      img: el.querySelector('.proj__img'),
      fade: el.querySelector('.proj__fade'),
      canvas: el.querySelector('.proj__rift'),
      shots: (el.getAttribute('data-shots') || '').split(/\s+/).filter(Boolean),
      flip: el.classList.contains('proj--flip'),
      inView: false,
      built: !animateIn,
      cycle: 0,
      step: 0
    };
    p.rift = Rift && p.canvas && p.canvas.getContext ? new Rift.Stage(p.canvas) : null;
    return p;
  });

  if (animateIn) list.classList.add('is-animated');
  else projects.forEach(function (p) { p.el.classList.add('is-framed', 'is-in'); });

  /* ---------- building a window in ---------- */
  function ready(img) {
    if (img.complete && img.naturalWidth) return (img.decode ? img.decode() : Promise.resolve()).catch(function () {});
    return new Promise(function (resolve) {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }).then(function () { return img.decode ? img.decode().catch(function () {}) : null; });
  }
  function geometry(p) {
    return {
      x: p.frame.offsetLeft + p.frame.clientLeft + p.view.offsetLeft - p.canvas.offsetLeft,
      y: p.frame.offsetTop + p.frame.clientTop + p.view.offsetTop - p.canvas.offsetTop,
      w: p.view.offsetWidth,
      h: p.view.offsetHeight
    };
  }
  function land(p) {
    p.built = true;
    p.el.classList.add('is-in');
    live(p);
  }
  function build(p) {
    if (p.building || p.built) return;
    p.building = true;
    p.img.loading = 'eager';
    p.el.classList.add('is-framed');
    var loaded = ready(p.img);
    var settled = new Promise(function (r) { setTimeout(r, 380); });
    Promise.all([loaded, settled]).then(function () {
      if (!p.rift || !motion() || !p.img.naturalWidth) { land(p); return; }
      p.rift.fit();
      var r = geometry(p);
      p.rift.play({
        rect: r, from: null, to: Rift.snapshot(p.img, r.w, r.h, p.rift.dpr, 0),
        dir: p.flip ? -1 : 1, cell: Math.max(9, Math.round(r.w / 46)),
        onLand: function () { land(p); }
      });
    });
  }

  /* ---------- while a window is on screen ---------- */
  function live(p) {
    var on = p.inView && p.built && motion();
    p.el.classList.toggle('is-live', on);
    if (p.shots.length < 2) return;
    if (on && !p.cycle) {
      p.shots.forEach(function (src) { var im = new Image(); im.decoding = 'async'; im.src = src; });
      p.cycle = setInterval(function () { flipShot(p); }, 2600);
    } else if (!on && p.cycle) {
      clearInterval(p.cycle);
      p.cycle = 0;
    }
  }
  /* Animator: cross-fade to its next drawing. */
  function flipShot(p) {
    var next = (p.step + 1) % p.shots.length, src = p.shots[next];
    var probe = new Image();
    probe.src = src;
    if (!probe.complete) return;
    p.step = next;
    p.fade.src = src;
    p.fade.classList.add('is-on');
    clearTimeout(p.swap);
    p.swap = setTimeout(function () {
      p.img.src = src;
      ready(p.img).then(function () {
        p.fade.style.transition = 'none';
        p.fade.classList.remove('is-on');
        void p.fade.offsetWidth;
        p.fade.style.transition = '';
      });
    }, 850);
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var p = projects.filter(function (q) { return q.media === en.target; })[0];
      if (!p) return;
      p.inView = en.isIntersecting;
      if (p.inView && !p.built) build(p);
      live(p);
    });
    queue();
  }, { rootMargin: '0px 0px -18% 0px', threshold: 0.2 });
  projects.forEach(function (p) { io.observe(p.media); });

  /* Replaying the build takes the windows down and builds them in again. */
  document.addEventListener('crew:replay', function () {
    if (!animateIn) return;
    projects.forEach(function (p) {
      if (p.rift) p.rift.finish();
      p.building = p.built = false;
      p.el.classList.remove('is-framed', 'is-in', 'is-live');
      io.unobserve(p.media);
      io.observe(p.media);
    });
  });
  /* Skipping the build shows the ones on screen at once. */
  document.addEventListener('crew:skip', function () {
    projects.forEach(function (p) {
      if (p.built || p.media.getBoundingClientRect().top > window.innerHeight) return;
      if (p.rift) p.rift.finish();
      p.el.classList.add('is-framed');
      land(p);
    });
  });

  /* ---------- the windows lean as they travel up the screen ---------- */
  var raf = 0;
  function queue() { if (!raf) raf = requestAnimationFrame(lean); }
  function lean() {
    raf = 0;
    if (!motion()) return;
    var vh = window.innerHeight;
    projects.forEach(function (p) {
      if (!p.inView) return;
      var r = p.media.getBoundingClientRect();
      var f = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);   // -1 leaving at the top, 1 entering below
      p.tilt.style.setProperty('--sp', f.toFixed(3));
    });
  }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  queue();

  /* ---------- and turn toward the pointer ---------- */
  projects.forEach(function (p) {
    p.media.addEventListener('pointermove', function (e) {
      if (!finePointer.matches || !motion()) return;
      var r = p.media.getBoundingClientRect();
      var x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
      p.tilt.style.setProperty('--rx', ((0.5 - y) * 9).toFixed(2) + 'deg');
      p.tilt.style.setProperty('--ry', ((x - 0.5) * 12).toFixed(2) + 'deg');
      p.tilt.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      p.tilt.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      p.el.classList.add('is-hover');
    });
    p.media.addEventListener('pointerleave', function () {
      ['--rx', '--ry', '--gx', '--gy'].forEach(function (k) { p.tilt.style.removeProperty(k); });
      p.el.classList.remove('is-hover');
    });
    p.frame.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });
})();
