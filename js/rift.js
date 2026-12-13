/* ==========================================================================
   Rift
   A pixel transition. An image breaks into square pixels that scatter into a
   cloud around it and turn gray; the next image condenses out of the cloud,
   its pixels landing in a ragged sweep and taking their colour as they land.
   Rift.jump() is the full-screen version, for long jumps down the page:
   squares sweep in to cover the screen, the page moves unseen, and they
   sweep away again.
   ========================================================================== */
(function () {
  'use strict';

  var GRAYS = ['#262c38', '#343b49', '#454d5d', '#5a6273', '#737c8e', '#949db0'];
  var ACCENTS = ['#fdb515', '#5b8cff'];
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function inOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function out(t) { return 1 - Math.pow(1 - t, 3); }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(i, j, seed) {
    var h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 2246822519)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  /* Smooth noise, so a sweep's front is ragged in patches, not just grainy. */
  function noise(x, y, seed) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function pick(rnd, accent) {
    return rnd() < (accent == null ? 0.03 : accent) ? ACCENTS[(rnd() * ACCENTS.length) | 0] : GRAYS[(rnd() * GRAYS.length) | 0];
  }

  /* Draws an image the way the page shows it: covering the box, centred
     across and anchored at the top, moved up by any scroll offset. */
  function snapshot(img, w, h, dpr, offsetY) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    var g = c.getContext('2d');
    g.fillStyle = '#0b0e15';
    g.fillRect(0, 0, c.width, c.height);
    if (img && img.naturalWidth) {
      var s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
      var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      try { g.drawImage(img, (c.width - dw) / 2, (offsetY || 0) * dpr, dw, dh); } catch (e) { /* not decodable */ }
    }
    return c;
  }

  /* ---------- the image transition ---------- */
  function Stage(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.parts = [];
    this.dust = [];
    this.raf = 0;
    this.dpr = 1;
    this.w = this.h = 0;
    this.tick = this.tick.bind(this);
  }

  Stage.prototype.fit = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    var W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    return dpr;
  };

  /* o.rect   where the image sits in the canvas, in CSS pixels
     o.from   snapshot of the image leaving, or null
     o.to     snapshot of the image arriving, or null
     o.dir    1 sweeps from the left, -1 from the right
     o.cell   pixel size, in CSS pixels
     o.onLand once the new image is whole (show the real one then)
     o.onDone once the last dust has settled */
  Stage.prototype.play = function (o) {
    this.finish();
    var dpr = this.dpr, r = o.rect, cs = o.cell || 16, dir = o.dir < 0 ? -1 : 1;
    var cols = Math.max(1, Math.ceil(r.w / cs)), rows = Math.max(1, Math.ceil(r.h / cs));
    var seed = (Math.random() * 1e9) | 0, rnd = rng(seed);
    var geo = {
      cx: r.x + r.w / 2, cy: r.y + r.h / 2, hw: r.w / 2, hh: r.h / 2,
      l: 2, t: 2, r: this.w - cs - 2, b: this.h - cs - 2
    };
    var ox = Math.round(r.x * dpr), oy = Math.round(r.y * dpr);
    var lead = o.from ? 250 : 0;
    var parts = [];
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var x = r.x + i * cs, y = r.y + j * cs;
        var X0 = Math.round(x * dpr), Y0 = Math.round(y * dpr);
        var X1 = Math.round(Math.min(x + cs, r.x + r.w) * dpr), Y1 = Math.round(Math.min(y + cs, r.y + r.h) * dpr);
        var u = (i + 0.5) / cols, v = (j + 0.5) / rows;
        var order = 0.72 * (dir > 0 ? u : 1 - u) + 0.28 * v;
        order = clamp(order * 0.8 + noise(i / 4.5, j / 4.5, seed) * 0.3 + rnd() * 0.1 - 0.08, 0, 1);
        var cell = { X: X0, Y: Y0, W: X1 - X0, H: Y1 - Y0, U: X0 - ox, V: Y0 - oy, cx: x + cs / 2, cy: y + cs / 2 };
        if (o.from) parts.push(mote(0, cell, order, rnd, geo, 0));
        if (o.to) parts.push(mote(1, cell, order, rnd, geo, lead));
      }
    }
    this.parts = parts;
    this.dust = [];
    this.from = o.from;
    this.to = o.to;
    this.cs = cs;
    this.geo = geo;
    this.rnd = rnd;
    this.onLand = o.onLand || null;
    this.onDone = o.onDone || null;
    this.t0 = 0;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  };

  function mote(kind, c, order, rnd, geo, lead) {
    var dx = (c.cx - geo.cx) / geo.hw, dy = (c.cy - geo.cy) / geo.hh;
    var a = Math.atan2(dy, dx) + (rnd() - 0.5) * 1.1;
    var reach = 1.05 + Math.pow(rnd(), 1.7) * 0.5;
    if (rnd() < 0.2) reach *= 0.45 + rnd() * 0.45;       // some hang over the image: a cloud, not a rim
    var m = {
      kind: kind, c: c, a: a,
      sx: clamp(geo.cx + Math.cos(a) * geo.hw * reach, geo.l, geo.r),
      sy: clamp(geo.cy + Math.sin(a) * geo.hh * reach, geo.t, geo.b),
      color: pick(rnd),
      alpha: 0.55 + rnd() * 0.45,
      z: (rnd() - 0.35) * 0.9,                            // how far it lifts toward you in flight
      size: 0.4 + rnd() * 0.4,
      linger: kind === 0 && rnd() < 0.05
    };
    if (kind === 0) { m.t0 = order * 430 + rnd() * 70; m.dur = 380 + rnd() * 300; }
    else { m.t0 = lead + order * 520 + rnd() * 80; m.dur = 440 + rnd() * 280; }
    return m;
  }

  Stage.prototype.addDust = function (x, y, size, color, alpha, now) {
    var a = Math.atan2(y - this.geo.cy, x - this.geo.cx) + (this.rnd() - 0.5) * 1.2;
    var speed = 5 + this.rnd() * 16;
    this.dust.push({
      x: x, y: y, size: size, color: color, alpha: alpha,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 4,
      born: now, life: 900 + this.rnd() * 1300
    });
  };

  Stage.prototype.tick = function (now) {
    this.raf = 0;
    if (!this.t0) this.t0 = now;
    var t = now - this.t0;
    var dt = this.last ? Math.min(now - this.last, 64) / 1000 : 0;
    this.last = now;
    var g = this.g, dpr = this.dpr, from = this.from, to = this.to;
    var cell = this.cs * dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);

    var moving = false, landed = true, parts = this.parts;
    for (var n = 0; n < parts.length; n++) {
      var m = parts[n], c = m.c, q = (t - m.t0) / m.dur, e, s, w, h, mx, my, size;
      if (m.kind === 0) {
        if (q >= 1) {
          if (m.linger) {
            m.linger = false;
            size = cell * m.size;
            this.addDust(m.sx + size / dpr / 2, m.sy + size / dpr / 2, size, m.color, m.alpha * 0.8, now);
          }
          continue;
        }
        moving = true;
        if (q <= 0) {
          g.globalAlpha = 1;
          g.drawImage(from, c.U, c.V, c.W, c.H, c.X, c.Y, c.W, c.H);
          continue;
        }
        e = inOut(q);
        size = cell * m.size;
        s = 1 + m.z * Math.sin(Math.PI * q);
        w = (c.W + (size - c.W) * e) * s;
        h = (c.H + (size - c.H) * e) * s;
        mx = c.X + c.W / 2 + (m.sx * dpr + size / 2 - c.X - c.W / 2) * e - w / 2;
        my = c.Y + c.H / 2 + (m.sy * dpr + size / 2 - c.Y - c.H / 2) * e - h / 2;
        var gray = clamp(q / 0.3, 0, 1), fade = m.linger ? 1 : 1 - clamp((q - 0.62) / 0.38, 0, 1);
        if (gray < 1) {
          g.globalAlpha = fade * (1 - gray);
          g.drawImage(from, c.U, c.V, c.W, c.H, mx, my, w, h);
        }
        g.globalAlpha = fade * gray * m.alpha;
        g.fillStyle = m.color;
        g.fillRect(mx, my, w, h);
      } else {
        if (q >= 1) {
          g.globalAlpha = 1;
          g.drawImage(to, c.U, c.V, c.W, c.H, c.X, c.Y, c.W, c.H);
          continue;
        }
        moving = true;
        landed = false;
        size = cell * m.size;
        if (q < 0) {
          var pre = 1 + (t - m.t0) / 420;                 // gathers in the cloud before it sets off
          if (pre <= 0) continue;
          var off = (1 - pre) * 12 * dpr;
          g.globalAlpha = pre * m.alpha * 0.9;
          g.fillStyle = m.color;
          g.fillRect(m.sx * dpr + Math.cos(m.a) * off, m.sy * dpr + Math.sin(m.a) * off, size, size);
          continue;
        }
        e = out(q);
        s = 1 + m.z * Math.sin(Math.PI * q);
        w = (size + (c.W - size) * e) * s;
        h = (size + (c.H - size) * e) * s;
        mx = m.sx * dpr + size / 2 + (c.X + c.W / 2 - m.sx * dpr - size / 2) * e - w / 2;
        my = m.sy * dpr + size / 2 + (c.Y + c.H / 2 - m.sy * dpr - size / 2) * e - h / 2;
        var color = clamp((q - 0.45) / 0.55, 0, 1);
        if (color > 0) {
          g.globalAlpha = color;
          g.drawImage(to, c.U, c.V, c.W, c.H, mx, my, w, h);
        }
        g.globalAlpha = (1 - color) * (m.alpha + (1 - m.alpha) * e);
        g.fillStyle = m.color;
        g.fillRect(mx, my, w, h);
      }
    }

    if (landed && this.onLand && to) {
      var land = this.onLand;
      this.onLand = null;
      land();
      /* A little dust lifts off the edges as the image settles. */
      var geo = this.geo, count = Math.min(46, Math.round(parts.length * 0.03));
      for (var k = 0; k < count; k++) {
        var a = this.rnd() * Math.PI * 2, reach = 0.98 + this.rnd() * 0.3;
        this.addDust(geo.cx + Math.cos(a) * geo.hw * reach, geo.cy + Math.sin(a) * geo.hh * reach,
          cell * (0.25 + this.rnd() * 0.35), pick(this.rnd), 0.35 + this.rnd() * 0.5, now);
      }
    }
    if (!moving && to && this.parts.length) {
      /* Every pixel is home and the real image is showing: from here on only dust is drawn. */
      this.parts = [];
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    var dust = this.dust;
    for (var d = dust.length - 1; d >= 0; d--) {
      var p = dust[d], age = (now - p.born) / p.life;
      if (age >= 1) { dust.splice(d, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.globalAlpha = p.alpha * (1 - age) * (1 - age);
      g.fillStyle = p.color;
      g.fillRect(p.x * dpr - p.size / 2, p.y * dpr - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;

    if (moving || dust.length) {
      this.raf = requestAnimationFrame(this.tick);
    } else {
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.parts = [];
      var done = this.onDone;
      this.onDone = null;
      if (done) done();
    }
  };

  /* Ends whatever is playing at once. */
  Stage.prototype.finish = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.parts = [];
    this.dust = [];
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    var land = this.onLand, done = this.onDone;
    this.onLand = this.onDone = null;
    if (land) land();
    if (done) done();
  };

  Stage.prototype.busy = function () { return !!this.raf; };

  /* ---------- the full-screen jump ---------- */
  var jumping = null;

  function scrollTarget(el) {
    var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var y = el.getBoundingClientRect().top + window.pageYOffset - pad;
    return clamp(Math.round(y), 0, document.documentElement.scrollHeight - window.innerHeight);
  }
  function instantScroll(y) {
    var html = document.documentElement, was = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    html.style.scrollBehavior = was;
  }

  /* Moves to el. Far jumps wipe the screen with pixels on the way; short
     ones, and everything with reduced motion, scroll as usual. */
  function jump(el, done) {
    if (!el) return;
    if (jumping) return;
    var y = scrollTarget(el), from = window.pageYOffset, dist = Math.abs(y - from);
    function arrive() {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      if (done) done();
    }
    if (document.documentElement.classList.contains('no-rift') || reducedMotion.matches || dist < window.innerHeight * 1.25 || !window.requestAnimationFrame) {
      window.scrollTo({ top: y, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      arrive();
      return;
    }
    jumping = wipe(y > from ? 1 : -1, function () {
      instantScroll(scrollTarget(el));
      arrive();
    }, function () { jumping = null; });
  }

  function wipe(dir, middle, end) {
    var canvas = document.createElement('canvas');
    canvas.className = 'rift-wipe';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var g = canvas.getContext('2d');
    var cs = w < 700 ? 30 : 40;
    var cols = Math.ceil(w / cs), rows = Math.ceil(h / cs);
    var seed = (Math.random() * 1e9) | 0, rnd = rng(seed);
    var cells = [];
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var v = (j + 0.5) / rows;
        var order = 0.78 * (dir > 0 ? v : 1 - v) + 0.22 * noise(i / 3.5, j / 3.5, seed) + rnd() * 0.12;
        cells.push({
          x: Math.round(i * cs * dpr), y: Math.round(j * cs * dpr),
          w: Math.round((i + 1) * cs * dpr) - Math.round(i * cs * dpr),
          h: Math.round((j + 1) * cs * dpr) - Math.round(j * cs * dpr),
          o: order / 1.12, color: pick(rnd, 0.012), alpha: 0.35 + rnd() * 0.45
        });
      }
    }
    var IN = 300, GROW = 170, HOLD = 70, OUT = 340, SHRINK = 200;
    var covered = IN + GROW, start = 0, moved = false, raf = 0;

    function draw(now) {
      if (!start) start = now;
      var t = now - start;
      g.clearRect(0, 0, canvas.width, canvas.height);
      if (t >= covered && !moved) {
        moved = true;
        g.fillStyle = '#06080d';
        g.fillRect(0, 0, canvas.width, canvas.height);
        middle();
        start += performance.now() - now;                 // the jump itself may take a moment: don't count it
      }
      var back = t - covered - HOLD;
      for (var n = 0; n < cells.length; n++) {
        var c = cells[n], k;
        if (back < 0) k = clamp((t - c.o * IN) / GROW, 0, 1);
        else k = 1 - clamp((back - c.o * OUT) / SHRINK, 0, 1);
        if (k <= 0) continue;
        var e = out(k), cw = c.w * e, ch = c.h * e;
        if (k < 1) {
          /* The front of the sweep is drawn in loose gray pixels. */
          g.globalAlpha = c.alpha;
          g.fillStyle = c.color;
        } else {
          g.globalAlpha = 1;
          g.fillStyle = '#06080d';
        }
        g.fillRect(c.x + (c.w - cw) / 2, c.y + (c.h - ch) / 2, Math.ceil(cw), Math.ceil(ch));
      }
      g.globalAlpha = 1;
      if (back < OUT + SHRINK) raf = requestAnimationFrame(draw);
      else { canvas.remove(); end(); }
    }
    raf = requestAnimationFrame(draw);
    return { cancel: function () { cancelAnimationFrame(raf); canvas.remove(); if (!moved) middle(); end(); } };
  }

  /* In-page links that go far take the pixel route. */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a || a.hasAttribute('data-no-rift')) return;
    var id = decodeURIComponent(a.getAttribute('href').slice(1));
    var el = id ? document.getElementById(id) : null;
    if (!el) return;
    var dist = Math.abs(scrollTarget(el) - window.pageYOffset);
    if (document.documentElement.classList.contains('no-rift') || reducedMotion.matches || dist < window.innerHeight * 1.25) return;   // the browser's smooth scroll is fine
    e.preventDefault();
    jump(el, function () {
      if (history.pushState) history.pushState(null, '', '#' + id);
    });
  });

  window.Rift = {
    Stage: Stage,
    snapshot: snapshot,
    jump: jump,
    isJumping: function () { return !!jumping; }
  };
})();
