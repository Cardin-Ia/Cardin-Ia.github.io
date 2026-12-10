/* ==========================================================================
   The cursor crew
   A team of multiplayer cursors builds the page in front of the visitor, the
   way people work together in a design tool. Each cursor flies to a piece,
   drags a selection frame from its top-left corner to its bottom-right while
   the piece fills in, or clicks a text box and types it out with a caret.

   Markup:
     data-build          drag the piece out (default)
     data-build="type"   drag a text box, then type the text
     data-build="fade"   no cursor: fade up when it scrolls into view
     data-crew="cardin"  prefer that crew member for this piece

   The first screen builds on load; the rest builds as it scrolls into view.
   Escape (or Skip) finishes everything at once. Nothing runs with reduced
   motion unless the visitor presses Replay. Pieces are only clipped, never
   rewritten, so the text is always in the DOM for screen readers and search.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var CREW = [
    { id: 'cardin', label: 'cardin', face: 'C', c: '#fdb515', k: '#1a1300' },
    { id: 'lambda', label: 'lambda', face: 'λ', c: '#5b8cff', k: '#ffffff' },
    { id: 'map', label: 'map', face: 'm', c: '#f25c9a', k: '#ffffff' },
    { id: 'filter', label: 'filter', face: 'f', c: '#2bc48a', k: '#03140d' },
    { id: 'reduce', label: 'reduce', face: 'r', c: '#a27bff', k: '#ffffff' },
    { id: 'eval', label: 'eval', face: 'e', c: '#ff8a4c', k: '#1d0b00' }
  ];
  var IDLE_MS = 1900;       // a cursor rests this long before it fades out
  var MAX_WAIT = 3200;      // a queued piece fades in by itself after this
  var PREFER_WAIT = 1100;   // then any free cursor may take a preferred piece

  var ARROW = '<svg class="cc__arrow" viewBox="0 0 22 22" aria-hidden="true"><path class="cc__fill" d="M3 2.2v15.9l4.4-4.1 3 6.2 2.8-1.4-3-6.1h6.2z"/></svg>';
  var CROSS_D = 'M11 1.5V8M11 14v6.5M1.5 11H8M14 11h6.5';
  var CROSS = '<svg class="cc__cross" viewBox="0 0 22 22" aria-hidden="true"><path class="cc__halo" d="' + CROSS_D + '"/><path class="cc__ink" d="' + CROSS_D + '"/></svg>';
  var BEAM_D = 'M2.5 2.5c2 0 3.5.6 3.5 2.4v14.2c0 1.8-1.5 2.4-3.5 2.4M9.5 2.5c-2 0-3.5.6-3.5 2.4M9.5 21.5c-2 0-3.5-.6-3.5-2.4';
  var BEAM = '<svg class="cc__beam" viewBox="0 0 12 24" aria-hidden="true"><path class="cc__halo" d="' + BEAM_D + '"/><path class="cc__ink" d="' + BEAM_D + '"/></svg>';

  /* ---------- helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function linear(t) { return t; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function noop() {}
  function px(n) { return (Math.round(n * 10) / 10) + 'px'; }

  /* ---------- one shared animation clock ---------- */
  var ticks = new Set();
  var raf = 0;
  var gen = 0; // bumped by skip and replay, so stale work stops

  function frame(now) {
    raf = 0;
    ticks.forEach(function (fn) { fn(now); });
    if (ticks.size) raf = requestAnimationFrame(frame);
  }
  function addTick(fn) { ticks.add(fn); if (!raf) raf = requestAnimationFrame(frame); }

  function tween(ms, update, ease) {
    ease = ease || easeInOutCubic;
    var myGen = gen;
    return new Promise(function (resolve) {
      if (ms <= 0) { update(1, 1); resolve(); return; }
      var start = -1;
      function tick(now) {
        if (myGen !== gen) { ticks.delete(tick); resolve(); return; }
        if (start < 0) start = now;
        var t = Math.min(1, (now - start) / ms);
        update(ease(t), t);
        if (t >= 1) { ticks.delete(tick); resolve(); }
      }
      addTick(tick);
    });
  }
  function wait(ms) { return tween(ms, noop, linear); }

  /* ---------- state ---------- */
  var layer, hud, hudCount, hudFaces, navFaces;
  var members = [], byId = {}, pieces = [], queue = [], frames = [];
  var active = false, hudEnabled = false, builtCount = 0;
  var pace = 1, useGuides = true;
  var scrollRaf = 0, watchdog = 0, idleTimer = 0;
  var fontsReady = null;

  /* ---------- crew members ---------- */
  function Member(def, index) {
    this.def = def;
    this.index = index;
    this.busy = false;
    this.on = false;
    this.mode = 'arrow';
    this.x = -100;
    this.y = -100;
    this.anchor = null;
    this.idleTimer = 0;

    var el = document.createElement('div');
    el.className = 'cc';
    el.setAttribute('data-mode', 'arrow');
    el.style.setProperty('--c', def.c);
    el.style.setProperty('--k', def.k);
    el.innerHTML = '<div class="cc__icon">' + ARROW + CROSS + BEAM + '</div><span class="cc__tag">' + def.label + '</span>';
    layer.appendChild(el);
    this.el = el;

    this.gh = document.createElement('div');
    this.gh.className = 'cg cg--h';
    this.gv = document.createElement('div');
    this.gv.className = 'cg cg--v';
    this.caret = document.createElement('div');
    this.caret.className = 'ct';
    [this.gh, this.gv, this.caret].forEach(function (n) {
      n.style.setProperty('--c', def.c);
      layer.appendChild(n);
    });
  }
  Member.prototype.setPos = function (x, y) {
    this.x = x;
    this.y = y;
    this.el.style.transform = 'translate3d(' + px(x) + ',' + px(y) + ',0)';
  };
  Member.prototype.setMode = function (m) {
    if (m !== this.mode) { this.mode = m; this.el.setAttribute('data-mode', m); }
  };
  Member.prototype.show = function () { if (!this.on) { this.on = true; this.el.classList.add('is-on'); } };
  Member.prototype.hide = function () { if (this.on) { this.on = false; this.el.classList.remove('is-on'); } };
  Member.prototype.press = function () {
    var el = this.el;
    el.classList.add('is-press');
    setTimeout(function () { el.classList.remove('is-press'); }, 150);
  };
  Member.prototype.moveTo = function (target, speed) {
    var self = this;
    var sx = this.x, sy = this.y;
    var t0 = target();
    var dist = Math.hypot(t0.x - sx, t0.y - sy);
    var ms = clamp(230 + dist * 0.42, 260, 900) * pace * (speed || 1);
    var bend = (Math.random() < 0.5 ? -1 : 1) * Math.min(90, dist * rand(0.08, 0.2));
    this.anchor = null;
    return tween(ms, function (p) {
      var t = target();
      var dx = t.x - sx, dy = t.y - sy, len = Math.hypot(dx, dy) || 1;
      var cx = sx + dx / 2 - (dy / len) * bend;
      var cy = sy + dy / 2 + (dx / len) * bend;
      var q = 1 - p;
      self.setPos(q * q * sx + 2 * q * p * cx + p * p * t.x, q * q * sy + 2 * q * p * cy + p * p * t.y);
    }, easeInOutCubic);
  };
  /* Rest on a piece: the offset is kept relative to it, so it scrolls with the page. */
  Member.prototype.rest = function (el, dx, dy) { this.anchor = { el: el, dx: dx, dy: dy }; };
  Member.prototype.follow = function () {
    if (!this.anchor || this.busy) return;
    var r = this.anchor.el.getBoundingClientRect();
    this.setPos(r.left + this.anchor.dx, r.top + this.anchor.dy);
  };
  Member.prototype.guides = function (on, x, y) {
    if (!useGuides) return;
    if (!on) { this.gh.classList.remove('is-on'); this.gv.classList.remove('is-on'); return; }
    this.gh.classList.add('is-on');
    this.gv.classList.add('is-on');
    this.gh.style.transform = 'translate3d(0,' + px(y) + ',0)';
    this.gh.style.width = px(Math.max(0, x));
    this.gv.style.transform = 'translate3d(' + px(x) + ',0,0)';
    this.gv.style.height = px(Math.max(0, y));
  };

  /* Where a resting or hidden cursor starts its next trip from. */
  function launch(m) {
    if (m.on) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var x = m.x, y = m.y;
    if (m.anchor) {
      var r = m.anchor.el.getBoundingClientRect();
      x = r.left + m.anchor.dx;
      y = r.top + m.anchor.dy;
    }
    m.setPos(clamp(x, -70, vw + 70), clamp(y, -70, vh + 70));
    m.setMode('arrow');
    m.show();
  }

  /* Cursors enter from different edges, so the first screen fills from all sides. */
  function placeAtEntry() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var spots = [[-50, vh * 0.72], [vw + 50, vh * 0.32], [vw * 0.3, -50], [vw * 0.08, vh + 50], [vw * 0.56, vh + 50], [vw * 0.78, -50]];
    members.forEach(function (m, i) {
      var s = spots[i % spots.length];
      m.anchor = null;
      m.hide();
      m.setMode('arrow');
      m.setPos(s[0], s[1]);
    });
  }

  /* ---------- selection frames (pooled) ---------- */
  function Frame() {
    var el = document.createElement('div');
    el.className = 'cf';
    el.innerHTML = '<i></i><i></i><i></i><i></i><span class="cf__size"></span>';
    layer.appendChild(el);
    this.el = el;
    this.label = el.lastChild;
    this.w = -1;
    this.h = -1;
    this.free = true;
    this.timer = 0;
  }
  Frame.prototype.take = function (def, isText) {
    clearTimeout(this.timer);
    this.free = false;
    this.w = this.h = -1;
    this.el.style.setProperty('--c', def.c);
    this.el.style.setProperty('--k', def.k);
    this.el.classList.toggle('is-text', !!isText);
    return this;
  };
  Frame.prototype.set = function (x, y, w, h) {
    var s = this.el.style;
    s.transform = 'translate3d(' + px(x) + ',' + px(y) + ',0)';
    s.width = px(w);
    s.height = px(h);
    var W = Math.round(w), H = Math.round(h);
    if (W !== this.w || H !== this.h) {
      this.w = W;
      this.h = H;
      this.label.textContent = W + ' × ' + H;
      var tiny = W < 40 || H < 14;
      if (tiny !== this.tiny) { this.tiny = tiny; this.el.classList.toggle('is-tiny', tiny); }
    }
    if (!this.el.classList.contains('is-on')) this.el.classList.add('is-on');
  };
  Frame.prototype.release = function (delay) {
    var self = this;
    clearTimeout(this.timer);
    this.timer = setTimeout(function () {
      self.el.classList.remove('is-on');
      self.timer = setTimeout(function () { self.free = true; }, 320);
    }, delay || 0);
  };
  Frame.prototype.reset = function () {
    clearTimeout(this.timer);
    this.el.classList.remove('is-on');
    this.free = true;
  };
  function takeFrame(def, isText) {
    for (var i = 0; i < frames.length; i++) if (frames[i].free) return frames[i].take(def, isText);
    var f = new Frame();
    frames.push(f);
    return f.take(def, isText);
  }

  /* ---------- pieces ---------- */
  function collect() {
    var map = new Map();
    pieces = [];
    document.querySelectorAll('[data-build]').forEach(function (el, i) {
      var mode = el.getAttribute('data-build');
      var p = {
        el: el,
        i: i,
        mode: mode === 'type' ? 'type' : mode === 'fade' ? 'fade' : 'drag',
        prefer: el.getAttribute('data-crew'),
        state: 'idle',
        parent: null,
        queuedAt: 0,
        anim: null
      };
      pieces.push(p);
      map.set(el, p);
    });
    pieces.forEach(function (p) {
      var up = p.el.parentElement && p.el.parentElement.closest('[data-build]');
      if (up) p.parent = map.get(up) || null;
    });
  }

  function dequeue(p) {
    var k = queue.indexOf(p);
    if (k >= 0) queue.splice(k, 1);
  }

  function finish(p) {
    var el = p.el;
    el.style.clipPath = '';
    if (p.state === 'built') return;
    dequeue(p);
    p.state = 'built';
    el.classList.add('is-built');
    if (p.anim) { p.anim.cancel(); p.anim = null; }
    builtCount++;
    updateHud();
    el.dispatchEvent(new CustomEvent('crew:built', { bubbles: true }));
  }

  /* Tells the page a piece is being revealed now, and for how long, so its
     numbers can count up while the cursor draws it. */
  function reveal(p, ms) {
    p.el.dispatchEvent(new CustomEvent('crew:reveal', { bubbles: true, detail: { ms: ms } }));
  }

  function fadeIn(p, delay) {
    if (p.state === 'built') return;
    dequeue(p);
    p.state = 'building';
    reveal(p, 700 + (delay || 0));
    if (!p.el.animate) { finish(p); return; }
    var anim = p.el.animate(
      [
        { opacity: 0, transform: 'translateY(14px)', clipPath: 'none' },
        { opacity: 1, transform: 'translateY(0)', clipPath: 'none' }
      ],
      { duration: 700, delay: delay || 0, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' }
    );
    p.anim = anim;
    anim.onfinish = function () { finish(p); };
  }

  /* ---------- scheduling ---------- */
  function scan() {
    if (!active) return;
    var vh = window.innerHeight;
    var line = vh - Math.min(44, vh * 0.06); // build anything at least this far on screen
    var now = performance.now();
    var fresh = [];
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i];
      if (p.state === 'built' || p.state === 'building') continue;
      var r = p.el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;   // not rendered right now
      if (r.bottom < 0) { finish(p); continue; }      // already scrolled past it
      if (p.state === 'queued') continue;
      if (r.top < line && r.bottom > 0) fresh.push(p);
    }
    var fades = 0;
    fresh.forEach(function (p) {
      if (p.mode === 'fade') {
        fadeIn(p, 60 + fades++ * 90);
      } else {
        p.state = 'queued';
        p.queuedAt = now;
        queue.push(p);
      }
    });
    if (fresh.length) {
      pump();
      armWatchdog();
      setBusy(true);
    }
  }

  function takeFor(m, now) {
    var pick = -1;
    for (var j = 0; j < queue.length; j++) {
      var p = queue[j];
      if (p.parent && p.parent.state !== 'built') continue;
      var preferred = p.prefer && byId[p.prefer];
      if (preferred && p.prefer === m.def.id) { pick = j; break; }
      if (pick < 0 && (!preferred || now - p.queuedAt > PREFER_WAIT)) pick = j;
    }
    return pick < 0 ? null : queue.splice(pick, 1)[0];
  }

  function pump() {
    if (!active) return;
    var now = performance.now();
    var stagger = 0;
    members.forEach(function (m) {
      if (m.busy) return;
      var p = takeFor(m, now);
      if (!p) return;
      run(m, p, stagger);
      stagger += rand(40, 120);
    });
  }

  function run(m, p, delay) {
    var myGen = gen;
    m.busy = true;
    p.state = 'building';
    clearTimeout(m.idleTimer);
    face(m, true);
    var job = delay
      ? wait(delay).then(function () { if (myGen === gen) return build(m, p); })
      : build(m, p);
    job.catch(function (err) { if (window.console) console.error(err); }).then(function () {
      if (myGen !== gen) return;
      if (p.state !== 'built') finish(p);
      m.busy = false;
      face(m, false);
      m.idleTimer = setTimeout(function () { if (!m.busy && !hang.on) m.hide(); }, IDLE_MS);
      pump();
      settle();
    });
  }

  function build(m, p) {
    var r = p.el.getBoundingClientRect();
    if (r.bottom < -40 || r.top > window.innerHeight + 40) { finish(p); return Promise.resolve(); }
    launch(m);
    return p.mode === 'type' ? typeTask(m, p) : dragTask(m, p);
  }

  function armWatchdog() {
    if (watchdog) return;
    watchdog = setInterval(function () {
      var now = performance.now();
      queue.slice().forEach(function (p) {
        if (now - p.queuedAt > MAX_WAIT && (!p.parent || p.parent.state === 'built')) fadeIn(p, 0);
      });
      if (!queue.length) { clearInterval(watchdog); watchdog = 0; }
    }, 400);
  }

  function anyBusy() {
    for (var i = 0; i < members.length; i++) if (members[i].busy) return true;
    return queue.length > 0;
  }

  function settle() {
    if (anyBusy()) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (anyBusy()) return;
      setBusy(false);
      if (hudEnabled) { hudEnabled = false; showHud(false); }
    }, 700);
  }

  var busyState = false;
  function setBusy(on) {
    if (on) clearTimeout(idleTimer);
    if (on && hudEnabled) showHud(true);
    if (on === busyState) return;
    busyState = on;
    document.dispatchEvent(new CustomEvent('crew:state', { detail: { busy: on } }));
  }

  /* ---------- the two kinds of work ---------- */
  function dragTask(m, p) {
    var el = p.el;
    var myGen = gen;
    var fr = null;
    function alive() { return myGen === gen; }
    function corner() { var r = el.getBoundingClientRect(); return { x: r.left, y: r.top }; }

    return m.moveTo(corner).then(function () {
      if (!alive()) return;
      m.setMode('cross');
      m.press();
      fr = takeFrame(m.def, false);
      var c = corner();
      fr.set(c.x, c.y, 0, 0);
      return wait(90 * pace);
    }).then(function () {
      if (!alive()) return;
      var r0 = el.getBoundingClientRect();
      var ms = clamp(300 + Math.sqrt(r0.width * r0.height) * 0.72, 380, 900) * pace;
      reveal(p, ms);
      return tween(ms, function (q) {
        var r = el.getBoundingClientRect();
        var w = r.width * q, h = r.height * q;
        fr.set(r.left, r.top, w, h);
        if (p.state !== 'built') el.style.clipPath = 'inset(0px ' + px(r.width - w) + ' ' + px(r.height - h) + ' 0px)';
        m.setPos(r.left + w, r.top + h);
        m.guides(true, r.left + w, r.top + h);
      }, easeInOutQuad);
    }).then(function () {
      m.guides(false);
      if (!alive()) return;
      finish(p);
      m.setMode('arrow');
      var r = el.getBoundingClientRect();
      var dx = r.width + rand(4, 14), dy = r.height + rand(2, 10);
      return m.moveTo(function () { var b = el.getBoundingClientRect(); return { x: b.left + dx, y: b.top + dy }; }, 0.55)
        .then(function () { if (alive()) m.rest(el, dx, dy); });
    }).then(function () {
      if (fr) fr.release(160);
    });
  }

  function typeTask(m, p) {
    var el = p.el;
    var myGen = gen;
    var fr = null, L = null;
    function alive() { return myGen === gen; }
    function corner() { var r = el.getBoundingClientRect(); return { x: r.left, y: r.top }; }

    return m.moveTo(corner).then(function () {
      if (!alive()) return;
      m.setMode('cross');
      m.press();
      fr = takeFrame(m.def, true);
      var c = corner();
      fr.set(c.x, c.y, 0, 0);
      return wait(70 * pace);
    }).then(function () {
      if (!alive()) return;
      var r0 = el.getBoundingClientRect();
      var ms = clamp(220 + Math.sqrt(r0.width * r0.height) * 0.32, 260, 540) * pace;
      return tween(ms, function (q) {
        var r = el.getBoundingClientRect();
        var w = r.width * q, h = r.height * q;
        fr.set(r.left, r.top, w, h);
        m.setPos(r.left + w, r.top + h);
      }, easeInOutQuad);
    }).then(function () {
      if (!alive()) return;
      return Promise.race([fontsReady, wait(1200)]);
    }).then(function () {
      if (!alive()) return;
      L = measure(el);
      if (!L.chars.length) { finish(p); return; }
      var first = L.chars[0];
      m.setMode('beam');
      return m.moveTo(function () {
        var r = el.getBoundingClientRect();
        return { x: r.left + first.l - 2, y: r.top + (first.t + first.b) / 2 };
      }, 0.6);
    }).then(function () {
      if (!alive() || !L || !L.chars.length || p.state === 'built') return;
      m.press();
      var n = L.chars.length;
      var times = schedule(L);
      var total = times[n - 1];
      var first = L.chars[0];
      var typed = -1;
      el.style.clipPath = 'inset(0 100% 100% 0)';
      reveal(p, total);
      m.caret.classList.remove('is-blink');
      m.caret.classList.add('is-on');
      return tween(total, function (q, t) {
        var elapsed = t * total;
        while (typed + 1 < n && times[typed + 1] <= elapsed) typed++;
        var r = el.getBoundingClientRect();
        if (typed >= 0 && p.state !== 'built') el.style.clipPath = polygon(L, typed);
        placeCaret(m.caret, r, L, typed);
        fr.set(r.left, r.top, r.width, r.height);
        m.setPos(r.left + first.l - 2, r.top + (first.t + first.b) / 2);
      }, linear);
    }).then(function () {
      if (!alive()) return;
      finish(p);
      var caret = m.caret;
      caret.classList.add('is-blink');
      setTimeout(function () { caret.classList.remove('is-on', 'is-blink'); }, 900);
      m.setMode('arrow');
      /* Step off the text, to just past where the caret stopped. */
      var last = L.chars[L.chars.length - 1];
      var dx = last.r + rand(14, 26), dy = (last.t + last.b) / 2 + rand(2, 10);
      return m.moveTo(function () { var b = el.getBoundingClientRect(); return { x: b.left + dx, y: b.top + dy }; }, 0.5)
        .then(function () { if (alive()) m.rest(el, dx, dy); });
    }).then(function () {
      if (fr) fr.release(200);
    });
  }

  /* Character boxes for typing, relative to the element. Uses Ranges, so the
     DOM is never rewritten and kerning stays intact. */
  function measure(el) {
    var base = el.getBoundingClientRect();
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var range = document.createRange();
    var chars = [];
    var node;
    while ((node = walker.nextNode())) {
      var s = node.nodeValue;
      for (var k = 0; k < s.length; k++) {
        var len = 1;
        var code = s.charCodeAt(k);
        if (code >= 0xd800 && code <= 0xdbff && k + 1 < s.length) len = 2;
        var ch = s.substr(k, len);
        range.setStart(node, k);
        range.setEnd(node, k + len);
        var rects = range.getClientRects();
        if (rects.length) {
          var rc = rects[rects.length - 1];
          if (rc.width > 0.1) {
            chars.push({ ch: ch, l: rc.left - base.left, r: rc.right - base.left, t: rc.top - base.top, b: rc.bottom - base.top, line: 0 });
          }
        }
        k += len - 1;
      }
    }
    var lines = [];
    chars.forEach(function (c) {
      var line = lines[lines.length - 1];
      if (!line || c.t > (line.t + line.b) / 2) {
        line = { t: c.t, b: c.b };
        lines.push(line);
      } else {
        line.t = Math.min(line.t, c.t);
        line.b = Math.max(line.b, c.b);
      }
      c.line = lines.length - 1;
    });
    return { chars: chars, lines: lines, w: base.width, h: base.height };
  }

  /* Reveal every line above the caret, and the caret's line up to the caret. */
  function polygon(L, i) {
    var P = 14;
    var c = L.chars[i];
    var k = c.line;
    var line = L.lines[k];
    var top = k === 0 ? -P : (L.lines[k - 1].b + line.t) / 2;
    var bot = k === L.lines.length - 1 ? L.h + P : (line.b + L.lines[k + 1].t) / 2;
    var x = i === L.chars.length - 1 ? L.w + P : c.r + 0.5;
    var W = Math.max(L.w, x) + P;
    return 'polygon(' + [
      [-P, -P], [W, -P], [W, top], [x, top], [x, bot], [-P, bot]
    ].map(function (pt) { return px(pt[0]) + ' ' + px(pt[1]); }).join(',') + ')';
  }

  function placeCaret(caret, r, L, i) {
    var c = i >= 0 ? L.chars[i] : L.chars[0];
    var line = L.lines[c.line];
    var x = i >= 0 ? c.r + 1 : c.l - 1;
    /* Glyph boxes of big display type overshoot the text box; keep the caret inside it. */
    var top = Math.max(line.t, 0), bot = Math.min(line.b, L.h);
    var inset = (bot - top) * 0.05;
    var h = bot - top - inset * 2;
    caret.style.width = px(clamp(h * 0.035, 2, 4));
    caret.style.height = px(h);
    caret.style.transform = 'translate3d(' + px(r.left + x) + ',' + px(r.top + top + inset) + ',0)';
  }

  /* Human-ish typing: uneven gaps, quicker spaces, a beat after punctuation. */
  function schedule(L) {
    var n = L.chars.length;
    var base = clamp(1250 / n, 6, 56) * pace;
    var times = new Array(n);
    var acc = 0;
    for (var i = 0; i < n; i++) {
      var ch = L.chars[i].ch;
      var d = base * rand(0.55, 1.45);
      if (/[.,;:!?)\]]/.test(ch)) d += base * 2.2;
      else if (/\s/.test(ch)) d *= 0.6;
      acc += d;
      times[i] = acc;
    }
    return times;
  }

  /* ---------- the crew gathers round the email address ---------- */
  function gather(target) {
    var box = target.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) return;
    /* Arrow tips land on the card's edges, so every cursor points at it. */
    var spots = [
      function (r) { return { x: r.left + r.width * 0.2, y: r.bottom - 3 }; },
      function (r) { return { x: r.left + r.width * 0.52, y: r.bottom - 1 }; },
      function (r) { return { x: r.right + 3, y: r.top + r.height * 0.3 }; }
    ];
    var free = members.filter(function (m) { return !m.busy; }).slice(0, spots.length);
    var myGen = gen;
    free.forEach(function (m, i) {
      clearTimeout(m.idleTimer);
      m.busy = true;
      function spot() { return spots[i](target.getBoundingClientRect()); }
      wait(i * 130).then(function () {
        if (myGen !== gen) return;
        launch(m);
        return m.moveTo(spot, 0.9);
      }).then(function () {
        if (myGen !== gen) return;
        var r = target.getBoundingClientRect();
        m.rest(target, m.x - r.left, m.y - r.top);
        m.busy = false;
        m.idleTimer = setTimeout(function () { if (!m.busy && !hang.on) m.hide(); }, 4200);
        pump();
      });
    });
  }

  /* ---------- the end of the page: the crew hangs out ----------
     Once the contact section is on screen and the build is done, every cursor
     drifts in and idles around it: hovering the email, nudging the links,
     reading the heading. They head off again when the page scrolls away. */
  var hang = { on: false, token: 0, seen: false }, contactEl = null;
  /* Places to idle that never cover content: arrow tips sit just outside the
     email card and the outer buttons, or in the empty space beside the text. */
  var HANG_SPOTS = [
    { sel: '.email-card', at: function (r, a, b) { return { x: r.right + 8, y: r.top + r.height * (0.25 + 0.4 * a) }; } },
    { sel: '.email-card', at: function (r, a, b) { return { x: r.left - 52 - 24 * a, y: r.top + r.height * (0.15 + 0.5 * b) }; } },
    { sel: '.contact__links .btn:last-child', at: function (r, a, b) { return { x: r.right + 8, y: r.top + r.height * (0.2 + 0.4 * a) }; } },
    { sel: '.contact__links .btn:first-child', at: function (r, a, b) { return { x: r.left - 54 - 24 * a, y: r.top + r.height * (0.05 + 0.4 * b) }; } },
    { sel: '.contact__lede', text: true, at: function (r, a, b) { return { x: r.left - 80 - 90 * a, y: r.top + r.height * (0.05 + 0.7 * b) }; } },
    { sel: '.contact__lede', text: true, at: function (r, a, b) { return { x: r.right + 26 + 90 * a, y: r.top + r.height * (0.05 + 0.7 * b) }; } },
    { sel: '.contact__title', text: true, at: function (r, a, b) { return { x: r.right + 16 + 50 * a, y: r.top + r.height * (0.15 + 0.45 * b) }; } },
    { sel: '.contact__title', text: true, at: function (r, a, b) { return { x: r.left - 86 - 50 * a, y: r.top + r.height * (0.3 + 0.45 * b) }; } },
    { sel: '.contact__meta', text: true, at: function (r, a, b) { return { x: r.right + 24 + 70 * a, y: r.top - 4 }; } },
    { sel: '.contact__meta', text: true, at: function (r, a, b) { return { x: r.left - 100 - 70 * a, y: r.top - 4 }; } }
  ];
  var TIP_W = 92, TIP_H = 46;                 // the arrow and its name tag, down and right of the tip
  var pointer = { x: -9999, y: -9999 };
  function hangAllowed() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try { if (localStorage.getItem('crew:off') === '1') return false; } catch (e) { /* private mode */ }
    return true;
  }
  /* Text blocks are measured by their words, not their (wider) boxes. */
  function boxOf(el, text) {
    if (text && document.createRange) {
      var rg = document.createRange();
      rg.selectNodeContents(el);
      var r = rg.getBoundingClientRect();
      if (r.width) return r;
    }
    return el.getBoundingClientRect();
  }
  function spotPoint(spot) {
    var r = boxOf(spot.el, spot.def.text);
    return spot.def.at(r, spot.a, spot.b);
  }
  /* A spot is usable if the whole cursor fits on screen, clear of the content and the pointer. */
  function spotClear(p) {
    var vw = window.innerWidth, vh = window.innerHeight;
    if (p.x < 8 || p.y < 70 || p.x + TIP_W > vw - 8 || p.y + TIP_H > vh - 8) return false;
    if (Math.hypot(p.x - pointer.x, p.y - pointer.y) < 160) return false;
    var blocks = contactEl.querySelectorAll('.contact__title, .contact__lede, .email-card, .contact__links .btn, .contact__meta, .eyebrow');
    for (var i = 0; i < blocks.length; i++) {
      var t = /title|lede|meta|eyebrow/.test(blocks[i].className), r = boxOf(blocks[i], t);
      if (p.x < r.right + 4 && p.x + TIP_W > r.left - 4 && p.y < r.bottom + 4 && p.y + TIP_H > r.top - 4) return false;
    }
    return true;
  }
  function pickSpot(m) {
    var taken = members.map(function (o) { return o !== m && o.hangSpot != null ? o.hangSpot : -1; });
    var order = HANG_SPOTS.map(function (s, i) { return i; }).sort(function () { return Math.random() - 0.5; });
    for (var k = 0; k < order.length; k++) {
      var i = order[k];
      if (taken.indexOf(i) >= 0 || i === m.hangSpot) continue;
      var el = contactEl.querySelector(HANG_SPOTS[i].sel);
      if (!el) continue;
      for (var tries = 0; tries < 3; tries++) {
        var spot = { def: HANG_SPOTS[i], el: el, a: Math.random(), b: Math.random() };
        if (spotClear(spotPoint(spot))) { m.hangSpot = i; return spot; }
      }
    }
    return null;
  }
  function hangStep(m, token) {
    if (!hang.on || token !== hang.token) return;
    if (m.busy) { wait(900).then(function () { hangStep(m, token); }); return; }
    clearTimeout(m.idleTimer);
    var spot = pickSpot(m);
    if (!spot) {                                       // nowhere free (a small screen): stay out of the way
      m.hangSpot = null;
      m.anchor = null;
      m.hide();
      wait(2500).then(function () { hangStep(m, token); });
      return;
    }
    launch(m);
    m.setMode('arrow');
    m.moveTo(function () { return spotPoint(spot); }, rand(1.35, 1.9)).then(function () {
      if (!hang.on || token !== hang.token || m.busy) return;
      var r = spot.el.getBoundingClientRect();
      m.rest(spot.el, m.x - r.left, m.y - r.top);
      m.shy = m.shy || { x: 0, y: 0 };
      return wait(rand(1800, 3800));
    }).then(function () { hangStep(m, token); });
  }
  /* Resting cursors bob gently, and slide out of the way of the visitor's pointer. */
  function hangTick(now) {
    members.forEach(function (m) {
      if (!m.on || m.busy || !m.anchor || m.hangSpot == null) return;
      var r = m.anchor.el.getBoundingClientRect(), ph = m.index * 1.7;
      var bx = r.left + m.anchor.dx, by = r.top + m.anchor.dy;
      var cx = bx + 30, cy = by + 20;                // middle of the arrow and its tag
      var dx = cx - pointer.x, dy = cy - pointer.y, d = Math.hypot(dx, dy) || 1;
      var push = d < 110 ? (110 - d) * 1.1 : 0;
      m.shy = m.shy || { x: 0, y: 0 };
      m.shy.x += ((dx / d) * push - m.shy.x) * 0.18;
      m.shy.y += ((dy / d) * push - m.shy.y) * 0.18;
      m.setPos(bx + m.shy.x + Math.sin(now / 900 + ph) * 3.5, by + m.shy.y + Math.cos(now / 1150 + ph) * 2.6);
    });
  }
  function startHang() {
    if (hang.on || !hangAllowed() || anyBusy()) return;
    hang.on = true;
    root.classList.add('crew-hangout');                  // every face in the nav lights up
    var token = ++hang.token;
    addTick(hangTick);
    members.forEach(function (m, i) {
      wait(i * 240).then(function () { hangStep(m, token); });
    });
  }
  function stopHang() {
    if (!hang.on) return;
    hang.on = false;
    root.classList.remove('crew-hangout');
    hang.token++;
    ticks.delete(hangTick);
    members.forEach(function (m) {
      m.hangSpot = null;
      m.shy = { x: 0, y: 0 };
      if (m.busy) return;
      m.anchor = null;
      m.setMode('arrow');
      m.hide();
    });
  }
  function watchContact() {
    contactEl = document.getElementById('contact');
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; }
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { pointer.x = pointer.y = -9999; });
    if (!contactEl || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (entries) {
      hang.seen = entries[0].isIntersecting && entries[0].intersectionRatio >= 0.45;
      if (hang.seen) setTimeout(function () { if (hang.seen) startHang(); }, 500);
      else stopHang();
    }, { threshold: [0, 0.45, 0.7] }).observe(contactEl);
    /* If the crew was still building when the page reached the end, join in once it is done. */
    document.addEventListener('crew:state', function (e) {
      if (e.detail && !e.detail.busy && hang.seen) setTimeout(function () { if (hang.seen) startHang(); }, 400);
    });
  }

  /* ---------- presence faces and the progress pill ---------- */
  function faceHTML(def, i) {
    return '<span class="face" data-face="' + def.id + '" style="--c:' + def.c + ';--k:' + def.k + ';--i:' + i + '" title="' + def.label + '">' + def.face + '</span>';
  }
  function face(m, busy) {
    document.querySelectorAll('[data-face="' + m.def.id + '"]').forEach(function (f) { f.classList.toggle('is-busy', busy); });
  }

  function buildHud() {
    hud = document.createElement('div');
    hud.className = 'crew-hud';
    hud.innerHTML =
      '<span class="crew-hud__faces" aria-hidden="true"></span>' +
      '<span class="crew-hud__count">Building <b>0</b>/<b>0</b> layers</span>' +
      '<button class="crew-hud__skip" type="button" tabindex="-1">Skip <kbd>esc</kbd></button>';
    document.body.appendChild(hud);
    hudCount = hud.querySelectorAll('b');
    hudFaces = hud.querySelector('.crew-hud__faces');
    hud.querySelector('button').addEventListener('click', skip);
  }
  function showHud(on) {
    if (!hud) return;
    hud.classList.toggle('is-on', on);
    hud.querySelector('button').tabIndex = on ? 0 : -1;
  }
  function updateHud() {
    if (!hudCount) return;
    hudCount[0].textContent = builtCount;
    hudCount[1].textContent = pieces.length;
  }

  /* ---------- public controls ---------- */
  function resetVisuals() {
    stopHang();
    queue.length = 0;
    clearInterval(watchdog);
    watchdog = 0;
    members.forEach(function (m) {
      clearTimeout(m.idleTimer);
      m.busy = false;
      m.anchor = null;
      m.hide();
      m.setMode('arrow');
      m.guides(false);
      m.caret.classList.remove('is-on', 'is-blink');
      face(m, false);
    });
    frames.forEach(function (f) { f.reset(); });
  }

  function skip() {
    if (!active) return;
    gen++;
    resetVisuals();
    pieces.forEach(function (p) { if (p.state !== 'built') finish(p); });
    active = false;
    hudEnabled = false;
    showHud(false);
    setBusy(false);
    document.dispatchEvent(new CustomEvent('crew:skip'));
  }

  function replay() {
    gen++;
    resetVisuals();
    pieces.forEach(function (p) {
      if (p.anim) { p.anim.cancel(); p.anim = null; }
      p.state = 'idle';
      p.el.classList.remove('is-built');
      p.el.style.clipPath = '';
    });
    builtCount = 0;
    updateHud();
    root.classList.add('crew-on');
    root.classList.remove('crew-pending');
    active = true;
    hudEnabled = true;
    placeAtEntry();
    document.dispatchEvent(new CustomEvent('crew:replay'));
    requestAnimationFrame(function () { requestAnimationFrame(scan); });
  }

  function replayFromTop() {
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    replay();
  }

  /* ---------- wiring ---------- */
  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(function () {
      scrollRaf = 0;
      if (active) scan();
      if (!hang.on) members.forEach(function (m) { if (m.on) m.follow(); });
    });
  }

  function configure() {
    var small = window.innerWidth < 760 || !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    pace = small ? 0.85 : 1;
    useGuides = !small;
    return small ? 3 : CREW.length;
  }

  function init() {
    window.__crewReady = true;

    layer = document.createElement('div');
    layer.className = 'crew-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);

    var size = configure();
    CREW.slice(0, size).forEach(function (def, i) {
      var m = new Member(def, i);
      members.push(m);
      byId[def.id] = m;
    });

    buildHud();
    hudFaces.innerHTML = members.map(function (m, i) { return faceHTML(m.def, i); }).join('');
    navFaces = document.querySelector('.presence__faces');
    if (navFaces) {
      navFaces.innerHTML = CREW.map(faceHTML).join('');
      var presence = navFaces.closest('.presence');
      if (presence) presence.hidden = false;
    }

    collect();
    updateHud();

    fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();

    if (root.classList.contains('crew-pending')) {
      root.classList.add('crew-on');
      root.classList.remove('crew-pending');
      active = true;
      hudEnabled = true;
      placeAtEntry();
      Promise.race([fontsReady, new Promise(function (res) { setTimeout(res, 900); })]).then(scan);
    } else {
      pieces.forEach(function (p) { p.state = 'built'; p.el.classList.add('is-built'); });
      builtCount = pieces.length;
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    watchContact();
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !active || !anyBusy()) return;
      if (document.querySelector('dialog[open]') || root.classList.contains('menu-open')) return;
      skip();
    });
    document.addEventListener('crew:built', function (e) {
      if (active && e.target.hasAttribute && e.target.hasAttribute('data-gather')) {
        var t = e.target;
        setTimeout(function () { if (active) gather(t); }, 450);
      }
    });
    document.querySelectorAll('[data-replay]').forEach(function (b) { b.addEventListener('click', replay); });
    document.querySelectorAll('[data-replay-top]').forEach(function (b) { b.addEventListener('click', replayFromTop); });
  }

  window.Crew = {
    replay: replay,
    replayFromTop: replayFromTop,
    skip: skip,
    isBusy: function () { return active && anyBusy(); },
    isActive: function () { return active; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
