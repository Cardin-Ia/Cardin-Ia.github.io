/* ==========================================================================
   Project entrances
   Each project in the carousel arrives with its own transition, drawn on a
   canvas over its window, and each one fits the project:

     particles  Cardly       particles gather into the word "Cardly", then
                             morph into the screenshot, like a flashcard
                             turning from its term to its answer
     beacon     Pharos      a lighthouse beam sweeps across the harbor
     smoke      Airshed      moonlit smoke rises from a valley and parts
                             over the map
     ascii      Calyx        characters rain down, settle into an ASCII
                             flower and resolve into the garden
     karaoke    Nullverse    lyrics type out as code to a waveform, then
                             glitch into the studio
     mail       Cold Mail    envelopes fly in like new mail, land in a grid
                             and open into pieces of the screenshot
     drawn      Animator     its own code types itself out, then the picture
                             is drawn: a pencil sketches it, colour washes in
     built      MonkeyNotes  the page's HTML is typed while the page builds
                             itself block by block next to it
     market     FIC          a stock chart draws itself, the screenshot fills
                             in under the line, then the market rallies
     water      Eco Clean    a cursor drags through water and wipes the
                             screen clean; afterwards, ripples follow yours

   Entrances.play(name, o) starts one. o.canvas is the canvas, o.rect the
   screen's box in it (CSS pixels), o.dpr its pixel ratio, o.img the loaded
   screenshot and o.done(), called once the real image can show. It returns
   { stop() }. Entrances.ripples(o) keeps water live under the pointer.
   ========================================================================== */
(function () {
  'use strict';

  var GOLD = [253, 181, 21], BLUE = [91, 140, 255], VIOLET = [167, 139, 250], WHITE = [238, 242, 250];
  var MONO = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  var SANS = 'Geist, "Inter", system-ui, sans-serif';

  /* ---------- helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function outCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function inOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function outBack(t) { var c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function prog(t, start, dur) { return clamp((t - start) / dur, 0, 1); }
  function rgb(c, a) { return a == null ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* The screenshot as the window shows it: covering the box, top-anchored. */
  function snapshot(img, w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    var g = c.getContext('2d');
    g.fillStyle = '#0b0e15';
    g.fillRect(0, 0, c.width, c.height);
    var iw = img && (img.naturalWidth || img.videoWidth), ih = img && (img.naturalHeight || img.videoHeight);
    if (iw) {
      var s = Math.max(c.width / iw, c.height / ih);
      var dw = iw * s, dh = ih * s;
      try { g.drawImage(img, (c.width - dw) / 2, 0, dw, dh); } catch (e) { /* not decodable */ }
    }
    return c;
  }
  function pixels(c) {
    try { return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; } catch (e) { return null; }
  }
  function colorAt(data, w, h, x, y) {
    if (!data) return [120, 130, 150];
    var i = (clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1)) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  }

  /* The common frame: geometry in device pixels, a clock, and stop(). */
  function setup(o) {
    var dpr = o.dpr || 1;
    var g = o.canvas.getContext('2d');
    var E = {
      g: g, dpr: dpr,
      X: o.rect.x * dpr, Y: o.rect.y * dpr, W: o.rect.w * dpr, H: o.rect.h * dpr,
      CW: o.canvas.width, CH: o.canvas.height
    };
    E.shot = snapshot(o.img, E.W, E.H);
    return E;
  }
  function run(o, frame) {
    var raf = 0, t0 = 0, stopped = false;
    function tick(now) {
      raf = 0;
      if (stopped) return;
      if (!t0) t0 = now;
      var more = frame(now - t0, now);
      if (more) raf = requestAnimationFrame(tick);
      else { stopped = true; if (o.done) o.done(); }
    }
    raf = requestAnimationFrame(tick);
    return {
      stop: function () {
        if (stopped) return;
        stopped = true;
        if (raf) cancelAnimationFrame(raf);
        if (o.done) o.done();
      }
    };
  }
  function clear(E) {
    E.g.setTransform(1, 0, 0, 1, 0, 0);
    E.g.globalAlpha = 1;
    E.g.clearRect(0, 0, E.CW, E.CH);
  }
  function backdrop(E, color) {
    E.g.fillStyle = color || '#0b0e15';
    E.g.fillRect(E.X, E.Y, E.W, E.H);
  }
  function fadeShot(E, a) {
    if (a <= 0) return;
    E.g.globalAlpha = clamp(a, 0, 1);
    E.g.drawImage(E.shot, E.X, E.Y);
    E.g.globalAlpha = 1;
  }

  /* A tiny code editor, for the entrances that are written live. */
  function tokens(line, kind) {
    var out = [], m;
    var re = kind === 'html'
      ? /(<\/?[a-z0-9!]+)|(\s[a-z-]+=)|("[^"]*")|(>)|([^<"\s>]+|\s+)/gi
      : /(\/\/.*$)|("[^"]*")|(\b(?:fn|let|case|True|False|list)\b)|(\b[A-Z][A-Za-z]*\b)|(\b\d+\b)|([A-Za-z_]+|[^A-Za-z_\d"]+|\d+)/g;
    while ((m = re.exec(line))) {
      var c = '#d7deeb';
      if (kind === 'html') {
        if (m[1]) c = '#f25c9a'; else if (m[2]) c = '#fdb515'; else if (m[3]) c = '#7ee0a8'; else if (m[4]) c = '#f25c9a';
      } else {
        if (m[1]) c = '#6b7590'; else if (m[2]) c = '#7ee0a8'; else if (m[3]) c = '#f25c9a'; else if (m[4]) c = '#fdb515'; else if (m[5]) c = '#ff9b6a';
      }
      out.push([m[0], c]);
      if (!m[0].length) re.lastIndex++;
    }
    return out;
  }
  function editor(E, box, lines, kind, typed, alpha, caretOn) {
    var g = E.g, d = E.dpr;
    var fs = clamp(box.w / 34, 8.5 * d, 14 * d);
    var lh = fs * 1.55, pad = fs * 1.1, gutter = fs * 2.6;
    g.save();
    g.globalAlpha = alpha;
    g.beginPath();
    if (g.roundRect) g.roundRect(box.x, box.y, box.w, box.h, 10 * d); else g.rect(box.x, box.y, box.w, box.h);
    g.fillStyle = 'rgba(11, 14, 21, 0.94)';
    g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    g.lineWidth = d;
    g.stroke();
    g.clip();
    g.font = '500 ' + fs + 'px ' + MONO;
    g.textBaseline = 'top';
    var left = typed, caret = null;
    for (var i = 0; i < lines.length; i++) {
      var y = box.y + pad + i * lh;
      if (y > box.y + box.h) break;
      g.fillStyle = '#4b5468';
      g.fillText(String(i + 1), box.x + pad * 0.6, y);
      if (left <= 0) continue;
      var x = box.x + pad * 0.6 + gutter;
      var toks = tokens(lines[i], kind);
      for (var k = 0; k < toks.length && left > 0; k++) {
        var text = toks[k][0].slice(0, left);
        left -= text.length;
        g.fillStyle = toks[k][1];
        g.fillText(text, x, y);
        x += g.measureText(text).width;
      }
      if (left <= 0) caret = [x, y];
      else left -= 1;                         // the newline
    }
    if (caretOn && caret) {
      g.fillStyle = '#fdb515';
      g.fillRect(caret[0] + d, caret[1] - fs * 0.1, Math.max(1.5 * d, fs * 0.12), fs * 1.2);
    }
    g.restore();
  }
  function totalChars(lines) { return lines.reduce(function (n, l) { return n + l.length + 1; }, 0); }

  /* ---------- Cardly: stardust swirls into the word, then bursts into the screenshot ---------- */
  function glowSprite(c, d) {
    var r = Math.round(10 * d), cv = document.createElement('canvas');
    cv.width = cv.height = r * 2;
    var sg = cv.getContext('2d'), gr = sg.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, rgb(c, 0.95));
    gr.addColorStop(0.45, rgb(c, 0.32));
    gr.addColorStop(1, rgb(c, 0));
    sg.fillStyle = gr;
    sg.fillRect(0, 0, r * 2, r * 2);
    return cv;
  }
  function particles(o) {
    var E = setup(o), g = E.g, d = E.dpr;
    var cs = Math.max(3 * d, Math.round(E.W / 118));
    var cols = Math.ceil(E.W / cs), rows = Math.ceil(E.H / cs);
    var data = pixels(E.shot), rnd = rng(7);
    var cx = E.X + E.W / 2, cy = E.Y + E.H * 0.52;

    /* Points inside the word. */
    var T = document.createElement('canvas');
    T.width = Math.round(E.W); T.height = Math.round(E.H);
    var tg = T.getContext('2d');
    var size = E.H * 0.36;
    tg.font = '700 ' + size + 'px ' + SANS;
    var tw = tg.measureText('Cardly').width;
    if (tw > E.W * 0.78) { size *= E.W * 0.78 / tw; tg.font = '700 ' + size + 'px ' + SANS; }
    tg.textAlign = 'center';
    tg.textBaseline = 'middle';
    tg.fillStyle = '#fff';
    tg.fillText('Cardly', E.W / 2, E.H * 0.52);
    var td = pixels(T), pts = [];
    var step = Math.max(2, Math.round(cs * 0.5));
    for (var y = 0; y < T.height; y += step) for (var x = 0; x < T.width; x += step) {
      if (td && td[(y * T.width + x) * 4 + 3] > 120) pts.push([x, y]);
    }
    if (!pts.length) pts.push([E.W / 2, E.H / 2]);

    var tones = [GOLD, WHITE, VIOLET, BLUE, GOLD, [255, 214, 120]];
    var sprites = tones.map(function (c) { return glowSprite(c, d); });
    var R = Math.max(E.W, E.H);
    var ps = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var tp = pts[(rnd() * pts.length) | 0];
      var wx = E.X + tp[0] + (rnd() - 0.5) * step, wy = E.Y + tp[1] + (rnd() - 0.5) * step;
      var aw = Math.atan2(wy - cy, wx - cx), rw = Math.hypot(wx - cx, wy - cy);
      var k = (rnd() * tones.length) | 0;
      ps.push({
        aw: aw, rw: rw,
        a0: aw - (1.6 + rnd() * 2.2),                       // every particle swirls the same way in
        r0: (0.55 + rnd() * 0.6) * R,
        wx: wx, wy: wy,
        tx: E.X + i * cs, ty: E.Y + j * cs,
        k: k, c0: tones[k],
        c1: colorAt(data, E.shot.width, E.shot.height, i * cs + cs / 2, j * cs + cs / 2),
        sz: 0.7 + rnd() * 1.1,
        glow: rnd() < 0.34,
        d1: 120 + rnd() * 520,                              // when it joins the swirl
        d2: 1600 + clamp((i / cols) * 0.75 + rnd() * 0.25, 0, 1) * 700,   // when it bursts to the page
        ph: rnd() * 6.28
      });
    }
    if (o.canvas) o.canvas.dataset.particles = ps.length;
    var dust = [];                                          // faint background stars
    for (var q = 0; q < 70; q++) dust.push({ x: E.X + rnd() * E.W, y: E.Y + rnd() * E.H, s: (0.6 + rnd()) * d, ph: rnd() * 6.28 });

    /* Particles draw onto their own sheet, which fades a little each frame: the trails. */
    var sheet = document.createElement('canvas');
    sheet.width = E.CW; sheet.height = E.CH;
    var sh = sheet.getContext('2d');
    var bloom = document.createElement('canvas');
    bloom.width = Math.max(1, Math.round(E.CW / 6)); bloom.height = Math.max(1, Math.round(E.CH / 6));
    var bg = bloom.getContext('2d');

    var WORD = 1500, END = 1600 + 700 + 700 + 500;
    return run(o, function (t) {
      /* fade the trails: long while swirling, short once the page forms */
      sh.globalCompositeOperation = 'destination-out';
      sh.fillStyle = 'rgba(0,0,0,' + (t < 1600 ? 0.2 : 0.42) + ')';
      sh.fillRect(0, 0, E.CW, E.CH);

      var add = [], over = [];
      for (var n = 0; n < ps.length; n++) {
        var p = ps[n], e1 = prog(t, p.d1, 1050);
        if (e1 <= 0) continue;
        var e = inOutCubic(e1);
        var ang = lerp(p.a0, p.aw, e), rad = lerp(p.r0, p.rw, outCubic(e1));
        var x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad * lerp(0.72, 1, e);   // a flattened, galaxy-like swirl
        var shimmer = t > WORD - 200 ? Math.sin(t / 90 + p.ph) * cs * 0.18 : 0;
        x += shimmer; y += Math.cos(t / 110 + p.ph) * shimmer;
        var e2 = prog(t, p.d2, 700);
        if (e2 > 0) {
          var ee = inOutCubic(e2), kick = Math.sin(Math.PI * e2) * cs * 5.5;
          var ox = x - cx, oy = y - cy, ol = Math.hypot(ox, oy) || 1;
          x = lerp(x, p.tx, ee) + ox / ol * kick;
          y = lerp(y, p.ty, ee) + oy / ol * kick;
          (ee < 0.55 ? add : over).push([p, x, y, ee]);
        } else {
          add.push([p, x, y, 0, 0.35 + 0.65 * e1]);
        }
      }
      /* glowing motes, added light on light */
      sh.globalCompositeOperation = 'lighter';
      var dot = Math.max(1, 1.3 * d);
      for (var a1 = 0; a1 < add.length; a1++) {
        var q1 = add[a1], pp = q1[0];
        var tw2 = 0.55 + 0.45 * Math.sin(t / 120 + pp.ph);
        var al = (q1[4] == null ? 1 - q1[3] * 0.6 : q1[4]) * tw2;
        if (pp.glow) {                                        // one in three glows
          var sz = cs * pp.sz * 0.95;
          sh.globalAlpha = al * 0.42;
          sh.drawImage(sprites[pp.k], q1[1] - sz, q1[2] - sz, sz * 2, sz * 2);
        } else {                                              // the rest are fine specks
          sh.globalAlpha = al * 0.7;
          sh.fillStyle = rgb(pp.c0);
          sh.fillRect(q1[1], q1[2], dot, dot);
        }
      }
      /* settled pixels take the screenshot's colours */
      sh.globalCompositeOperation = 'source-over';
      for (var b1 = 0; b1 < over.length; b1++) {
        var q2 = over[b1], p2 = q2[0], f = (q2[3] - 0.55) / 0.45;
        sh.globalAlpha = 1;
        sh.fillStyle = rgb([lerp(p2.c0[0], p2.c1[0], f), lerp(p2.c0[1], p2.c1[1], f), lerp(p2.c0[2], p2.c1[2], f)]);
        var s2 = lerp(cs * 0.55, cs + 0.6, f);
        sh.fillRect(q2[1], q2[2], s2, s2);
      }
      sh.globalAlpha = 1;

      clear(E);
      backdrop(E, '#05070d');
      g.save();
      g.beginPath(); g.rect(E.X, E.Y, E.W, E.H); g.clip();
      for (var u = 0; u < dust.length; u++) {                // twinkling stardust
        var dd = dust[u];
        g.globalAlpha = (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t / 260 + dd.ph))) * (1 - prog(t, 2000, 600));
        g.fillStyle = '#c9d4ff';
        g.fillRect(dd.x, dd.y, dd.s, dd.s);
      }
      g.globalAlpha = 1;
      g.restore();
      g.save();
      g.beginPath(); g.rect(E.X, E.Y, E.W, E.H); g.clip();       // everything stays inside the window
      g.drawImage(sheet, 0, 0);
      /* bloom: a small blurred copy added back on top */
      bg.clearRect(0, 0, bloom.width, bloom.height);
      bg.drawImage(sheet, 0, 0, bloom.width, bloom.height);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.3 * (1 - prog(t, 2300, 500));
      g.imageSmoothingEnabled = true;
      g.drawImage(bloom, 0, 0, E.CW, E.CH);
      g.globalAlpha = 1;
      g.restore();
      g.globalCompositeOperation = 'lighter';
      /* a shockwave as the word locks in */
      var sw = prog(t, WORD, 900);
      if (sw > 0 && sw < 1) {
        g.strokeStyle = rgb(GOLD, 0.55 * (1 - sw));
        g.lineWidth = (2 + 6 * (1 - sw)) * d;
        g.beginPath();
        g.ellipse(cx, cy, outCubic(sw) * E.W * 0.6, outCubic(sw) * E.H * 0.55, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      fadeShot(E, prog(t, END - 380, 380));
      return t < END;
    });
  }

  /* ---------- Cold Mail: new mail flies in and opens ---------- */
  function mail(o) {
    var E = setup(o), g = E.g, d = E.dpr, rnd = rng(11);
    var cols = E.W > 520 * d ? 12 : 8, rows = Math.round(cols * (E.H / E.W) * 1.25);
    var tw = E.W / cols, th = E.H / rows;
    var tiles = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var k = j * cols + i;
      tiles.push({
        i: i, j: j,
        delay: k * (1050 / (cols * rows)) + rnd() * 70,
        sx: E.CW + rnd() * 60 * d, sy: E.Y + rnd() * E.H, rot: (rnd() - 0.5) * 0.9,
        bend: (rnd() - 0.5) * E.H * 0.5
      });
    }
    var FLY = 520, OPEN = 170, FLIP = 230;
    var END = tiles[tiles.length - 1].delay + FLY + OPEN + FLIP + 120;
    function envelope(x, y, w, h, flap) {
      g.fillStyle = '#e6ebf3';
      g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(30, 40, 60, 0.35)';
      g.lineWidth = Math.max(1, d * 0.8);
      g.strokeRect(x, y, w, h);
      g.beginPath();                                   // the folds
      g.moveTo(x, y + h); g.lineTo(x + w / 2, y + h * 0.52); g.lineTo(x + w, y + h);
      g.stroke();
      g.fillStyle = '#cfd7e4';                         // the flap, folding open
      g.beginPath();
      g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w / 2, y + h * 0.55 * flap);
      g.closePath();
      g.fill();
      g.stroke();
      if (flap > 0.3) {
        g.fillStyle = '#fdb515';                       // a wax-gold seal
        g.beginPath();
        g.arc(x + w / 2, y + h * 0.5 * flap, Math.min(w, h) * 0.1, 0, Math.PI * 2);
        g.fill();
      }
    }
    return run(o, function (t) {
      clear(E);
      backdrop(E, '#0b0e15');
      var flying = [];
      for (var n = 0; n < tiles.length; n++) {
        var p = tiles[n], lt = t - p.delay;
        if (lt <= 0) continue;
        var x = E.X + p.i * tw, y = E.Y + p.j * th;
        if (lt < FLY) { flying.push([p, lt / FLY, x, y]); continue; }
        var o2 = lt - FLY;
        if (o2 < OPEN) { envelope(x + 1, y + 1, tw - 2, th - 2, 1 - 2 * outCubic(o2 / OPEN)); continue; }
        var f = clamp((o2 - OPEN) / FLIP, 0, 1), sx = Math.abs(Math.cos(f * Math.PI));
        if (f < 0.5) envelope(x + (tw - tw * sx) / 2 + 1, y + 1, Math.max(1, tw * sx - 2), th - 2, -1);
        else g.drawImage(E.shot, p.i * tw, p.j * th, tw, th, x + (tw - tw * sx) / 2, y, Math.max(1, tw * sx), th);
      }
      /* Envelopes in flight are drawn last, so they pass over the grid. */
      for (var q = 0; q < flying.length; q++) {
        var a = flying[q], pp = a[0], e = outCubic(a[1]);
        var cx = (1 - e) * (1 - e) * pp.sx + 2 * (1 - e) * e * (a[2] + E.W * 0.3) + e * e * a[2];
        var cy = (1 - e) * (1 - e) * pp.sy + 2 * (1 - e) * e * (a[3] + pp.bend) + e * e * a[3];
        var sc = 0.55 + 0.45 * e;
        g.save();
        g.translate(cx + tw / 2, cy + th / 2);
        g.rotate(pp.rot * (1 - e));
        g.scale(sc, sc);
        g.globalAlpha = clamp(a[1] * 4, 0, 1);
        envelope(-tw / 2 + 1, -th / 2 + 1, tw - 2, th - 2, 0);
        g.restore();
      }
      /* The unread count ticks up in the corner while mail arrives. */
      var landed = 0;
      for (var m = 0; m < tiles.length; m++) if (t - tiles[m].delay > FLY) landed++;
      if (landed < tiles.length) {
        var fs = 12 * d, label = landed + ' new';
        g.font = '600 ' + fs + 'px ' + SANS;
        var lw = g.measureText(label).width + fs * 1.4;
        g.fillStyle = '#fdb515';
        g.beginPath();
        if (g.roundRect) g.roundRect(E.X + E.W - lw - 10 * d, E.Y + 10 * d, lw, fs * 1.9, fs); else g.rect(E.X + E.W - lw - 10 * d, E.Y + 10 * d, lw, fs * 1.9);
        g.fill();
        g.fillStyle = '#140f00';
        g.textBaseline = 'middle';
        g.fillText(label, E.X + E.W - lw - 10 * d + fs * 0.7, E.Y + 10 * d + fs * 0.97);
      }
      return t < END;
    });
  }

  /* ---------- Animator: its code types itself, then the picture is drawn ---------- */
  var ANIMATOR = [
    '// Jellyfish bobbing in the deep sea',
    'fn draw(shape_slider: Int) -> List(Path) {',
    '  let reach = 120 + shape_slider * 2',
    '  list.flatten([',
    '    deep(0),',
    '    jelly(Point(-230, -120), 95, 300, reach, 34, 0),',
    '    jelly(Point(190, -230), 75, 190, reach * 4 / 5, 28, 10),',
    '    jelly(Point(90, 170), 60, 330, reach * 3 / 5, 24, 20),',
    '    bubbles(0),',
    '  ])',
    '}'
  ];
  /* Orders sketch points into one wandering line, nearest neighbour first, so a pencil can follow it. */
  function pencilPath(pts, cols, rows) {
    var B = 6, bc = Math.ceil(cols / B), br = Math.ceil(rows / B), buckets = [];
    for (var i = 0; i < bc * br; i++) buckets.push([]);
    pts.forEach(function (p) { buckets[((p.y / B) | 0) * bc + ((p.x / B) | 0)].push(p); });
    var out = [], left = pts.length;
    var cur = pts.reduce(function (m, p) { return p.x + p.y * 1.4 < m.x + m.y * 1.4 ? p : m; }, pts[0]);
    while (cur) {
      var bx = (cur.x / B) | 0, by = (cur.y / B) | 0, list = buckets[by * bc + bx];
      list.splice(list.indexOf(cur), 1);
      out.push(cur);
      if (--left <= 0) break;
      var best = null, bd = Infinity;
      for (var r = 0; r < Math.max(bc, br) && !best; r++) {
        for (var yy = by - r; yy <= by + r; yy++) {
          if (yy < 0 || yy >= br) continue;
          for (var xx = bx - r; xx <= bx + r; xx++) {
            if (xx < 0 || xx >= bc || (Math.abs(xx - bx) !== r && Math.abs(yy - by) !== r)) continue;
            var l = buckets[yy * bc + xx];
            for (var j = 0; j < l.length; j++) {
              var dx = l[j].x - cur.x, dy = l[j].y - cur.y, dd = dx * dx + dy * dy;
              if (dd < bd) { bd = dd; best = l[j]; }
            }
          }
        }
      }
      cur = best;
    }
    return out;
  }
  /* A yellow pencil whose graphite tip sits on (x, y), shaded as a hexagonal rod lit from the upper left. */
  function pencil(g, x, y, k, alpha, sway) {
    if (alpha <= 0.01) return;
    var L = 150 * k, R = 8 * k, cone = 26 * k, fer = 15 * k, era = 13 * k, ang = -0.85 + sway;
    function across(x0, stops) {                             // a gradient around the rod's girth
      var gr = g.createLinearGradient(x0, -R, x0, R);
      stops.forEach(function (st) { gr.addColorStop(st[0], st[1]); });
      return gr;
    }
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);

    /* Its shadow on the page: tight under the point, soft and far under the raised end. */
    g.save();
    g.rotate(ang + 0.12);
    var sh = g.createLinearGradient(0, 0, L + fer + era, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.filter = 'blur(' + (5 * k) + 'px)';
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(L * 0.5, R * 1.6 + 10 * k); g.lineTo(L + fer + era, R * 2 + 24 * k); g.lineTo(L + fer + era, 22 * k); g.lineTo(L * 0.5, 4 * k);
    g.closePath(); g.fill();
    g.restore();

    g.rotate(ang);

    /* Painted body: three visible faces of the hexagon. */
    g.fillStyle = across(0, [[0, '#ffe58a'], [0.16, '#ffd23f'], [0.34, '#f6b819'], [0.36, '#e9a30c'], [0.64, '#d68f06'], [0.66, '#b87404'], [1, '#7d4d02']]);
    g.fillRect(cone, -R, L - cone, 2 * R);
    g.fillStyle = 'rgba(255,255,255,0.55)';                 // a hard specular streak
    g.fillRect(cone + 4 * k, -R * 0.78, L - cone - 6 * k, R * 0.14);
    g.fillStyle = 'rgba(40,24,0,0.35)';                       // the facet edges
    g.fillRect(cone, -R * 0.31, L - cone, Math.max(0.6, k * 0.6));
    g.fillRect(cone, R * 0.31, L - cone, Math.max(0.6, k * 0.6));
    g.fillStyle = 'rgba(60,35,0,0.6)';                        // gold-foil lettering, hinted
    for (var q = 0; q < 6; q++) g.fillRect(cone + L * 0.42 + q * 5.5 * k, -R * 0.12, 3.2 * k, R * 0.22);

    /* Sharpened wood, with the scalloped edge where the paint was cut. */
    g.save();
    g.beginPath();
    g.moveTo(cone * 0.32, -R * 0.3);
    g.lineTo(cone, -R);
    var sc = 3;
    for (var i = 0; i < sc; i++) {
      var y0 = -R + (2 * R / sc) * i, y1 = y0 + 2 * R / sc;
      g.quadraticCurveTo(cone + 5 * k, (y0 + y1) / 2, cone, y1);
    }
    g.lineTo(cone * 0.32, R * 0.3);
    g.closePath();
    var wood = g.createLinearGradient(0, -R, 0, R);
    wood.addColorStop(0, '#fbe3bf'); wood.addColorStop(0.45, '#e9c08b'); wood.addColorStop(1, '#a87644');
    g.fillStyle = wood;
    g.fill();
    g.clip();
    g.strokeStyle = 'rgba(140,90,40,0.35)'; g.lineWidth = 0.7 * k;   // grain
    for (var w = -2; w <= 2; w++) { g.beginPath(); g.moveTo(cone * 0.3, w * R * 0.2); g.lineTo(cone + 4 * k, w * R * 0.32); g.stroke(); }
    g.restore();

    /* Graphite point, polished where it catches the light. */
    g.beginPath();
    g.moveTo(-0.5 * k, 0); g.lineTo(cone * 0.34, -R * 0.32); g.lineTo(cone * 0.34, R * 0.32); g.closePath();
    var lead = g.createLinearGradient(0, -R * 0.32, 0, R * 0.32);
    lead.addColorStop(0, '#8b9099'); lead.addColorStop(0.4, '#3b3f46'); lead.addColorStop(1, '#14161a');
    g.fillStyle = lead; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.moveTo(1 * k, -0.3 * k); g.lineTo(cone * 0.3, -R * 0.24); g.lineTo(cone * 0.3, -R * 0.12); g.closePath(); g.fill();

    /* Metal ferrule with crimped rings. */
    g.fillStyle = across(0, [[0, '#ffffff'], [0.2, '#e3e7ee'], [0.5, '#9aa1ad'], [0.75, '#6c727d'], [1, '#3c4048']]);
    g.fillRect(L, -R * 1.04, fer, R * 2.08);
    g.fillStyle = 'rgba(30,34,40,0.55)';
    [0.22, 0.38, 0.62, 0.78].forEach(function (f) { g.fillRect(L + fer * f, -R * 1.04, Math.max(0.8, 0.9 * k), R * 2.08); });
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(L, -R * 0.82, fer, R * 0.12);

    /* Rounded eraser. */
    g.beginPath();
    if (g.roundRect) g.roundRect(L + fer - 0.5 * k, -R * 0.98, era, R * 1.96, [0, 5 * k, 5 * k, 0]); else g.rect(L + fer, -R * 0.98, era, R * 1.96);
    g.fillStyle = across(0, [[0, '#ffc4cf'], [0.3, '#f591a6'], [0.7, '#d9607c'], [1, '#93324c']]);
    g.fill();

    /* A faint rim of light along the top edge sells the roundness. */
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(0.6, 0.8 * k);
    g.beginPath(); g.moveTo(cone + 2 * k, -R + 0.5 * k); g.lineTo(L + fer, -R + 0.5 * k); g.stroke();
    g.restore();
  }
  function drawn(o) {
    var E = setup(o), g = E.g, d = E.dpr, rnd = rng(5);
    var n = totalChars(ANIMATOR);

    /* Sketch lines: the strongest edges in the picture, traced in order. */
    var cs = Math.max(2 * d, Math.round(E.W / 300));
    var cols = Math.ceil(E.W / cs), rows = Math.ceil(E.H / cs);
    var small = document.createElement('canvas');
    small.width = cols; small.height = rows;
    var sg = small.getContext('2d');
    sg.drawImage(E.shot, 0, 0, cols, rows);
    var sd = pixels(small), lum = new Float32Array(cols * rows);
    for (var i = 0; i < cols * rows; i++) lum[i] = sd ? sd[i * 4] * 0.3 + sd[i * 4 + 1] * 0.59 + sd[i * 4 + 2] * 0.11 : 0;
    var edges = [], mags = [];
    for (var y = 1; y < rows - 1; y++) for (var x = 1; x < cols - 1; x++) {
      var k = y * cols + x;
      var gx = lum[k + 1 - cols] + 2 * lum[k + 1] + lum[k + 1 + cols] - lum[k - 1 - cols] - 2 * lum[k - 1] - lum[k - 1 + cols];
      var gy = lum[k - 1 + cols] + 2 * lum[k + cols] + lum[k + 1 + cols] - lum[k - 1 - cols] - 2 * lum[k - cols] - lum[k + 1 - cols];
      var mg = Math.sqrt(gx * gx + gy * gy);
      mags.push(mg);
      edges.push({ x: x, y: y, m: mg, c: sd ? [sd[k * 4], sd[k * 4 + 1], sd[k * 4 + 2]] : WHITE });
    }
    /* Only the artwork is sketched: the canvas right of the code pane, below the toolbar. */
    edges = edges.filter(function (e) { return e.x > cols * 0.43 && e.y > rows * 0.125; });
    mags = edges.map(function (e) { return e.m; }).sort(function (a, b) { return a - b; });
    var cut = mags[Math.floor(mags.length * 0.8)] || 1;
    edges = edges.filter(function (e) { return e.m >= cut; });
    edges.forEach(function (e) { e.jx = (rnd() - 0.5) * 0.7; e.jy = (rnd() - 0.5) * 0.7; });   // a hand, not a grid
    edges.forEach(function (e) {
      /* Graphite: mostly pale gray, with a hint of the picture's colour. */
      var lift = Math.max(e.c[0], e.c[1], e.c[2]) || 1, sc = clamp(230 / lift, 1, 3.2);
      e.c = [lerp(Math.min(255, e.c[0] * sc), 214, 0.6), lerp(Math.min(255, e.c[1] * sc), 218, 0.6), lerp(Math.min(255, e.c[2] * sc), 228, 0.6)];
    });
    var path = pencilPath(edges, cols, rows);
    /* The sketch builds up on its own sheet, so each frame only adds new strokes. */
    var paper = document.createElement('canvas');
    paper.width = E.CW; paper.height = E.CH;
    var pg = paper.getContext('2d');
    pg.lineCap = 'round'; pg.lineJoin = 'round';
    pg.lineWidth = Math.max(1, cs * 0.45);
    var inked = 0;
    function pt(e) { return [E.X + (e.x + 0.5 + e.jx) * cs, E.Y + (e.y + 0.5 + e.jy) * cs]; }
    function ink(upTo) {
      for (; inked < upTo; inked++) {
        var e = path[inked], prev = path[inked - 1];
        var p1 = pt(e);
        pg.strokeStyle = rgb(e.c, 0.55 + 0.45 * rnd());
        pg.beginPath();
        if (prev && Math.abs(prev.x - e.x) <= 3 && Math.abs(prev.y - e.y) <= 3) {
          var p0 = pt(prev);
          pg.moveTo(p0[0], p0[1]);
        } else {
          pg.moveTo(p1[0] - cs * 0.2, p1[1]);
        }
        pg.lineTo(p1[0], p1[1]);
        pg.stroke();
      }
    }
    /* Colour blooms in from a few points, like paint on wet paper. */
    var blooms = [];
    for (var b = 0; b < 9; b++) blooms.push({ x: E.X + rnd() * E.W, y: E.Y + rnd() * E.H, at: 3150 + rnd() * 380 });

    var TYPE = 1150, RUN = 1300, SKETCH = 1450, DRAW = 1650, WASH = 3150, END = 4150;
    var box = { x: E.X + E.W * 0.06, y: E.Y + E.H * 0.1, w: E.W * 0.88, h: E.H * 0.8 };
    return run(o, function (t) {
      clear(E);
      backdrop(E, '#05070d');
      var codeA = t < RUN ? 1 : 1 - prog(t, RUN, 450) * 0.82;
      if (codeA > 0.02) {
        g.save();
        if (t > RUN) {
          var sh = outCubic(prog(t, RUN, 450));
          g.translate(box.x, box.y);
          g.scale(1 - sh * 0.08, 1 - sh * 0.08);
          g.translate(-box.x, -box.y);
        }
        editor(E, box, ANIMATOR, 'code', Math.floor(n * prog(t, 0, TYPE)), codeA, t < RUN + 200 && Math.floor(t / 260) % 2 === 0);
        g.restore();
      }
      if (t > RUN - 120 && t < RUN + 520) {                 // ▶ Run
        var ra = 1 - Math.abs(prog(t, RUN - 120, 640) * 2 - 1);
        var fs = 12 * d;
        g.globalAlpha = ra;
        g.font = '600 ' + fs + 'px ' + SANS;
        var rw = g.measureText('▶  Run').width + fs * 1.6;
        g.fillStyle = '#2bc48a';
        g.beginPath();
        if (g.roundRect) g.roundRect(box.x + box.w - rw - 10 * d, box.y + 10 * d, rw, fs * 2, fs); else g.rect(box.x + box.w - rw - 10 * d, box.y + 10 * d, rw, fs * 2);
        g.fill();
        g.fillStyle = '#03140d';
        g.textBaseline = 'middle';
        g.fillText('▶  Run', box.x + box.w - rw - 10 * d + fs * 0.8, box.y + 10 * d + fs);
        g.globalAlpha = 1;
      }
      if (t > SKETCH) {
        var drew = inOutCubic(prog(t, SKETCH, DRAW));
        ink(Math.floor(path.length * drew));
        g.globalAlpha = 1 - prog(t, WASH + 300, 600);
        g.drawImage(paper, 0, 0);
        g.globalAlpha = 1;
        /* The pencil rides the end of the line, then lifts away. */
        var at = path[Math.max(0, inked - 1)];
        if (at) {
          var tip = pt(at), off = outCubic(prog(t, SKETCH + DRAW, 600));
          var wob = Math.sin(t / 37) * 1.5 * d;
          pencil(g, tip[0] + off * E.W * 0.25 + wob, tip[1] - off * E.H * 0.35, d * clamp(E.W / (560 * d), 0.7, 1.3), 1 - off, Math.sin(t / 90) * 0.06);
        }
      }
      if (t > WASH) {
        g.save();
        g.beginPath();
        var R = Math.hypot(E.W, E.H);
        blooms.forEach(function (bl) {
          var r = outCubic(prog(t, bl.at, 700)) * R * 0.55;
          if (r > 0) { g.moveTo(bl.x + r, bl.y); g.arc(bl.x, bl.y, r, 0, Math.PI * 2); }
        });
        g.clip();
        g.drawImage(E.shot, E.X, E.Y);
        g.restore();
      }
      fadeShot(E, prog(t, END - 220, 220));
      return t < END;
    });
  }

  /* ---------- MonkeyNotes: the HTML is typed while the page builds ---------- */
  var MONKEY = [
    '<header>monkey<b>notes</b></header>',
    '<aside class="lectures">',
    '<h1>Why caches exist</h1>',
    '<div class="stats">wpm acc pace</div>',
    '<progress class="pace">',
    '<p class="type">Main memory is…</p>',
    '<footer>pace caret · live</footer>'
  ];
  /* Where each line's element sits in the screenshot (fractions of it). */
  var MONKEY_BLOCKS = [
    [0, 0, 1, 0.095], [0, 0.095, 0.275, 0.31], [0.28, 0.095, 1, 0.2], [0.28, 0.2, 1, 0.31],
    [0.28, 0.31, 1, 0.345], [0.28, 0.345, 1, 0.66], [0, 0.88, 1, 1]
  ];
  function built(o) {
    var E = setup(o), g = E.g, d = E.dpr;
    var n = totalChars(MONKEY), TYPE = 1900;
    var ends = [], acc = 0;
    MONKEY.forEach(function (l) { acc += l.length + 1; ends.push(TYPE * acc / n); });
    var BG = TYPE + 150, OUT = TYPE + 250, END = TYPE + 900;
    var box = { x: E.X + E.W * 0.035, y: E.Y + E.H * 0.42, w: E.W * 0.5, h: E.H * 0.52 };
    return run(o, function (t) {
      clear(E);
      backdrop(E, '#14171f');
      /* the page's own background arrives once the markup is done */
      if (t > BG) { g.globalAlpha = prog(t, BG, 400) * 0.999; g.drawImage(E.shot, E.X, E.Y); g.globalAlpha = 1; }
      MONKEY_BLOCKS.forEach(function (bk, i) {
        var at = ends[i], lt = t - at;
        if (lt < -160) return;
        var x = E.X + bk[0] * E.W, y = E.Y + bk[1] * E.H, w = (bk[2] - bk[0]) * E.W, h = (bk[3] - bk[1]) * E.H;
        var grow = outBack(prog(lt, -160, 300));
        var gw = w * clamp(grow, 0, 1.04), gh = h;
        g.strokeStyle = 'rgba(253, 181, 21, ' + (0.9 * (1 - prog(lt, 300, 500))) + ')';
        g.setLineDash([5 * d, 4 * d]);
        g.lineWidth = 1.2 * d;
        g.strokeRect(x + 1, y + 1, Math.max(0, gw - 2), gh - 2);
        g.setLineDash([]);
        var fill = prog(lt, 60, 340);
        if (fill > 0) {
          g.globalAlpha = fill;
          g.drawImage(E.shot, bk[0] * E.W, bk[1] * E.H, w, h, x, y, w, h);
          g.globalAlpha = 1;
        }
        if (lt > -160 && lt < 380) {                       // the element's tag, design-tool style
          var tag = MONKEY[i].match(/<([a-z0-9]+)/)[1], fs = 10 * d;
          g.font = '600 ' + fs + 'px ' + MONO;
          var lw = g.measureText(tag).width + fs;
          g.globalAlpha = 1 - prog(lt, 200, 180);
          g.fillStyle = '#fdb515';
          g.fillRect(x, Math.max(E.Y, y - fs * 1.6), lw, fs * 1.6);
          g.fillStyle = '#140f00';
          g.textBaseline = 'middle';
          g.fillText(tag, x + fs / 2, Math.max(E.Y, y - fs * 1.6) + fs * 0.8);
          g.globalAlpha = 1;
        }
      });
      var out = inOutCubic(prog(t, OUT, 520));
      if (out < 1) {
        g.save();
        g.translate(0, out * E.H * 0.25);
        editor(E, box, MONKEY, 'html', Math.floor(n * prog(t, 0, TYPE)), 1 - out, Math.floor(t / 260) % 2 === 0);
        g.restore();
      }
      return t < END;
    });
  }

  /* ---------- FIC: the stock chart draws in, then the market rallies ---------- */
  function market(o) {
    var E = setup(o), g = E.g, d = E.dpr, rnd = rng(3);
    var N = 46, pts = [], v = 0.18;
    for (var i = 0; i <= N; i++) {
      v += (rnd() - 0.38) * 0.09;                          // a walk that drifts up
      v = clamp(v, 0.05, 0.62 + i / N * 0.3);
      pts.push(v);
    }
    pts[N] = Math.max(pts[N], 0.86);
    var DRAW = 1350, RALLY = DRAW + 150, END = DRAW + 1000;
    var base = 182.4;
    function py(val, rise) { return E.Y + E.H * (0.92 - val * 0.8) * (1 - rise); }
    return run(o, function (t) {
      clear(E);
      g.save();
      g.beginPath();
      g.rect(E.X, E.Y, E.W, E.H);
      g.clip();
      var more = marketFrame(t);
      g.restore();
      return more;
    });
    function marketFrame(t) {
      backdrop(E, '#070b12');
      var head = prog(t, 0, DRAW) * N, rise = inOutCubic(prog(t, RALLY, 650));
      var hi = Math.floor(head), fr = head - hi;
      /* grid */
      g.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      g.lineWidth = d;
      for (var r = 1; r < 5; r++) { g.beginPath(); g.moveTo(E.X, E.Y + E.H * r / 5); g.lineTo(E.X + E.W, E.Y + E.H * r / 5); g.stroke(); }
      for (var c = 1; c < 8; c++) { g.beginPath(); g.moveTo(E.X + E.W * c / 8, E.Y); g.lineTo(E.X + E.W * c / 8, E.Y + E.H); g.stroke(); }
      function xAt(k) { return E.X + E.W * k / N; }
      var path = [];
      for (var k = 0; k <= hi && k <= N; k++) path.push([xAt(k), py(pts[k], rise)]);
      if (hi < N) path.push([xAt(hi + fr), py(lerp(pts[hi], pts[hi + 1], fr), rise)]);
      /* the screenshot fills in under the line */
      g.save();
      g.beginPath();
      g.moveTo(E.X, E.Y + E.H);
      path.forEach(function (p) { g.lineTo(p[0], p[1]); });
      g.lineTo(path[path.length - 1][0], E.Y + E.H);
      g.closePath();
      g.clip();
      g.globalAlpha = 0.55 + rise * 0.45;
      g.drawImage(E.shot, E.X, E.Y);
      g.globalAlpha = 1;
      var grad = g.createLinearGradient(0, E.Y, 0, E.Y + E.H);
      grad.addColorStop(0, 'rgba(43, 196, 138, ' + (0.28 * (1 - rise)) + ')');
      grad.addColorStop(1, 'rgba(43, 196, 138, 0)');
      g.fillStyle = grad;
      g.fillRect(E.X, E.Y, E.W, E.H);
      g.restore();
      if (rise >= 1) { fadeShot(E, 1); return t < END; }
      /* candles */
      var cw = E.W / N * 0.5;
      for (var q = 1; q <= hi && q <= N; q++) {
        var up = pts[q] >= pts[q - 1];
        var y0 = py(pts[q - 1], rise), y1 = py(pts[q], rise);
        g.globalAlpha = 0.85 * (1 - rise);
        g.fillStyle = up ? '#2bc48a' : '#f05a5a';
        g.fillRect(xAt(q) - cw / 2, Math.min(y0, y1), cw, Math.max(1.5 * d, Math.abs(y1 - y0)));
        g.fillRect(xAt(q) - d / 2, Math.min(y0, y1) - 4 * d, d, Math.abs(y1 - y0) + 8 * d);
      }
      g.globalAlpha = 1 - rise;
      /* the line, with a glowing head and its price */
      g.strokeStyle = '#2bc48a';
      g.lineWidth = 2.4 * d;
      g.lineJoin = 'round';
      g.beginPath();
      path.forEach(function (p, m) { if (m) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.stroke();
      var hd = path[path.length - 1];
      g.fillStyle = 'rgba(43, 196, 138, 0.25)';
      g.beginPath(); g.arc(hd[0], hd[1], 9 * d, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#eafff5';
      g.beginPath(); g.arc(hd[0], hd[1], 3.5 * d, 0, Math.PI * 2); g.fill();
      var val = lerp(pts[Math.min(hi, N)], pts[Math.min(hi + 1, N)], fr);
      var price = (base * (1 + val * 0.9)).toFixed(2), pct = ((val - pts[0]) * 90).toFixed(1);
      var fs = 11 * d, label = '$' + price + '  ▲ ' + pct + '%';
      g.font = '600 ' + fs + 'px ' + MONO;
      var lw = g.measureText(label).width + fs * 1.2;
      var lx = clamp(hd[0] - lw - 12 * d, E.X + 4 * d, E.X + E.W - lw - 4 * d), ly = clamp(hd[1] - fs * 2.6, E.Y + 4 * d, E.Y + E.H - fs * 2);
      g.fillStyle = 'rgba(7, 11, 18, 0.9)';
      g.fillRect(lx, ly, lw, fs * 1.9);
      g.strokeStyle = 'rgba(43, 196, 138, 0.6)';
      g.lineWidth = d;
      g.strokeRect(lx, ly, lw, fs * 1.9);
      g.fillStyle = '#7ee0a8';
      g.textBaseline = 'middle';
      g.fillText(label, lx + fs * 0.6, ly + fs * 0.95);
      /* ticker tape along the bottom */
      var tape = 'CHSFIC  ▲ 2.4%   AAPL ▲ 1.1%   NVDA ▲ 3.8%   MSFT ▼ 0.4%   TSLA ▲ 5.2%   SPY ▲ 0.9%   ';
      g.font = '600 ' + (10 * d) + 'px ' + MONO;
      g.fillStyle = 'rgba(0, 0, 0, 0.6)';
      g.fillRect(E.X, E.Y + E.H - 18 * d, E.W, 18 * d);
      g.fillStyle = '#7ee0a8';
      var off = -(t * 0.09 * d) % g.measureText(tape).width;
      g.fillText(tape + tape + tape, E.X + off, E.Y + E.H - 9 * d);
      g.globalAlpha = 1;
      return true;
    }
  }

  /* ---------- Eco Clean: water, wiped clean by a moving cursor ---------- */
  function Water(E, w, h) {
    this.w = w; this.h = h;
    this.a = new Float32Array(w * h);
    this.b = new Float32Array(w * h);
    this.out = document.createElement('canvas');
    this.out.width = w; this.out.height = h;
    this.og = this.out.getContext('2d');
    this.img = this.og.createImageData(w, h);
    var s = document.createElement('canvas');
    s.width = w; s.height = h;
    s.getContext('2d').drawImage(E.shot, 0, 0, w, h);
    this.src = pixels(s) || new Uint8ClampedArray(w * h * 4);
    this.clean = new Float32Array(w * h);
  }
  /* Re-reads the picture from a scrolling screenshot, so ripples move with the page under them. */
  Water.prototype.resample = function (img, viewW) {
    if (img && img.tagName === 'VIDEO') {                    // a playing clip: take its current frame
      if (!img.videoWidth) return;
      if (!this.rs) { this.rs = document.createElement('canvas'); this.rs.width = this.w; this.rs.height = this.h; }
      try { this.rs.getContext('2d').drawImage(img, 0, 0, this.w, this.h); } catch (e) { return; }
      this.src = pixels(this.rs) || this.src;
      return;
    }
    if (!img || !img.naturalWidth) return;
    var m = /matrix\(([^)]+)\)/.exec(getComputedStyle(img).transform), ty = m ? parseFloat(m[1].split(',')[5]) || 0 : 0;
    if (!this.rs) { this.rs = document.createElement('canvas'); this.rs.width = this.w; this.rs.height = this.h; }
    var g = this.rs.getContext('2d'), k = this.w / img.naturalWidth;
    g.fillStyle = '#0b0e15';
    g.fillRect(0, 0, this.w, this.h);
    try { g.drawImage(img, 0, ty * (this.w / viewW), this.w, img.naturalHeight * k); } catch (e) { return; }
    this.src = pixels(this.rs) || this.src;
  };
  Water.prototype.drop = function (x, y, r, power) {
    var w = this.w, h = this.h;
    for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) {
      var X = (x + i) | 0, Y = (y + j) | 0;
      if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1 || i * i + j * j > r * r) continue;
      this.a[Y * w + X] -= power * (1 - (i * i + j * j) / (r * r + 1));
    }
  };
  Water.prototype.wipe = function (x, y, r) {
    var w = this.w, h = this.h;
    for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) {
      var X = (x + i) | 0, Y = (y + j) | 0;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      var q = 1 - Math.sqrt(i * i + j * j) / r;
      if (q > 0) this.clean[Y * w + X] = Math.min(1, this.clean[Y * w + X] + q * 0.9);
    }
  };
  Water.prototype.step = function (damp) {
    var w = this.w, h = this.h, a = this.a, b = this.b, energy = 0;
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var i = y * w + x;
      var v = ((a[i - 1] + a[i + 1] + a[i - w] + a[i + w]) / 2 - b[i]) * damp;
      b[i] = v;
      energy += v < 0 ? -v : v;
    }
    this.a = b; this.b = a;
    return energy / (w * h);
  };
  /* Renders the water: light bends through the ripples, and anything not
     yet wiped stays murky. */
  Water.prototype.render = function (cleanAll, onlyWaves) {
    var w = this.w, h = this.h, a = this.a, src = this.src, out = this.img.data, cl = this.clean;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = y * w + x;
      var dx = x > 0 && x < w - 1 ? a[i - 1] - a[i + 1] : 0;
      var dy = y > 0 && y < h - 1 ? a[i - w] - a[i + w] : 0;
      var sx = clamp((x + dx * 0.9) | 0, 0, w - 1), sy = clamp((y + dy * 0.9) | 0, 0, h - 1);
      var s = (sy * w + sx) * 4, o = i * 4;
      var c = Math.max(cleanAll, cl[i]), m = 1 - c;
      var shine = (dx - dy) * 0.9;
      var r = src[s], g = src[s + 1], bl = src[s + 2];
      var gray = (r + g + bl) / 3;
      out[o] = clamp(lerp(r, gray * 0.35 + 30, m * 0.75) + shine, 0, 255);
      out[o + 1] = clamp(lerp(g, gray * 0.45 + 70, m * 0.75) + shine, 0, 255);
      out[o + 2] = clamp(lerp(bl, gray * 0.5 + 110, m * 0.75) + shine * 1.2, 0, 255);
      /* Over a live page, still water is see-through, so only the ripples are redrawn. */
      out[o + 3] = onlyWaves ? clamp(((dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy)) * 26 + (a[i] < 0 ? -a[i] : a[i]) * 9, 0, 255) : 255;
    }
    this.og.putImageData(this.img, 0, 0);
  };
  function cursorGlyph(g, x, y, d, label) {
    g.save();
    g.translate(x, y);
    g.scale(d, d);
    g.fillStyle = '#2bc48a';
    g.strokeStyle = '#fff';
    g.lineWidth = 1.4;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(0, 16); g.lineTo(4.4, 12); g.lineTo(7.4, 18.2); g.lineTo(10.2, 16.8); g.lineTo(7.2, 10.8); g.lineTo(13.2, 10.8);
    g.closePath();
    g.fill();
    g.stroke();
    g.font = '600 11px ' + SANS;
    var w = g.measureText(label).width + 12;
    g.fillStyle = '#2bc48a';
    g.beginPath();
    if (g.roundRect) g.roundRect(12, 18, w, 19, 9.5); else g.rect(12, 18, w, 19);
    g.fill();
    g.fillStyle = '#03140d';
    g.textBaseline = 'middle';
    g.fillText(label, 18, 28);
    g.restore();
  }
  function water(o) {
    var E = setup(o), g = E.g, d = E.dpr;
    var w = Math.min(300, Math.round(E.W / d / 2.2)), h = Math.round(w * E.H / E.W);
    var W = new Water(E, w, h);
    var r = Math.round(w * 0.13);
    /* The cursor sweeps back and forth down the screen, like a squeegee. */
    function path(u) {
      var rowsN = 3.2, y = 0.12 + u * 0.8, x = 0.5 - Math.cos(u * Math.PI * rowsN) * 0.44;
      return [x, y + Math.sin(u * 23) * 0.02];
    }
    var SWEEP = 1900, END = SWEEP + 900, lastP = null;
    return run(o, function (t) {
      clear(E);
      var u = prog(t, 120, SWEEP), p = path(inOutCubic(u) * 0.999);
      var px = p[0] * w, py = p[1] * h;
      if (u > 0 && u < 1) {
        var steps = lastP ? Math.ceil(Math.hypot(px - lastP[0], py - lastP[1]) / 2) : 1;
        for (var s = 1; s <= steps; s++) {
          var ix = lastP ? lerp(lastP[0], px, s / steps) : px, iy = lastP ? lerp(lastP[1], py, s / steps) : py;
          W.wipe(ix, iy, r);
          if (s === steps) W.drop(ix, iy, 3, 34);
        }
        lastP = [px, py];
      }
      if (t < 200) W.drop(w * 0.06, h * 0.12, 4, 50);
      W.step(0.965);
      W.render(prog(t, SWEEP, 500));
      g.imageSmoothingEnabled = true;
      g.drawImage(W.out, E.X, E.Y, E.W, E.H);
      if (u > 0 && u < 1) cursorGlyph(g, E.X + px / w * E.W, E.Y + py / h * E.H, d, 'eco clean');
      /* a few sparkles where it's already clean */
      var sp = prog(t, SWEEP + 100, 700);
      if (sp > 0 && sp < 1) {
        for (var k = 0; k < 7; k++) {
          var sx = E.X + E.W * ((k * 0.37 + 0.11) % 1), sy = E.Y + E.H * ((k * 0.53 + 0.2) % 1);
          var tw = Math.sin((sp * 1.4 - k * 0.09) * Math.PI);
          if (tw <= 0) continue;
          var R = 7 * d * tw;
          g.fillStyle = 'rgba(255, 255, 255, ' + (0.85 * tw) + ')';
          g.beginPath();
          g.moveTo(sx, sy - R); g.lineTo(sx + R * 0.2, sy - R * 0.2); g.lineTo(sx + R, sy); g.lineTo(sx + R * 0.2, sy + R * 0.2);
          g.lineTo(sx, sy + R); g.lineTo(sx - R * 0.2, sy + R * 0.2); g.lineTo(sx - R, sy); g.lineTo(sx - R * 0.2, sy - R * 0.2);
          g.closePath();
          g.fill();
        }
      }
      fadeShot(E, prog(t, END - 200, 200));
      return t < END;
    });
  }

  /* After the entrance: the clean screen ripples under the visitor's pointer.
     Stops by itself once the water is still. */
  function ripples(o) {
    var E = setup(o), g = E.g;
    var w = Math.min(300, Math.round(E.W / E.dpr / 2.2)), h = Math.round(w * E.H / E.W);
    var W = new Water(E, w, h), raf = 0, idle = 0, stopped = false, last = null, n = 0;
    var pan = !!(o.img && (o.img.tagName === 'VIDEO' || (o.img.closest && o.img.closest('[data-pan]'))));
    if (pan) W.resample(o.img, o.rect.w);
    function frame() {
      raf = 0;
      if (stopped) return;
      var e = W.step(0.97);
      if (pan && (n++ % 2 === 0)) W.resample(o.img, o.rect.w);
      W.render(1, true);
      clear(E);
      g.drawImage(W.out, E.X, E.Y, E.W, E.H);
      idle = e < 0.02 ? idle + 1 : 0;
      if (idle > 20) { stop(); return; }
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      clear(E);
      if (o.done) o.done();
    }
    return {
      poke: function (fx, fy) {
        if (stopped) return;
        var x = fx * w, y = fy * h;
        if (last) {
          var steps = Math.ceil(Math.hypot(x - last[0], y - last[1]) / 3);
          for (var s = 1; s <= steps; s++) W.drop(lerp(last[0], x, s / steps), lerp(last[1], y, s / steps), 2, 16);
        } else W.drop(x, y, 3, 30);
        last = [x, y];
        idle = 0;
        if (!raf) raf = requestAnimationFrame(frame);
      },
      lift: function () { last = null; },
      stop: stop,
      alive: function () { return !stopped; }
    };
  }

  /* ---------- Airshed: moonlit smoke rises from a valley, curls, and parts over the map ----------
     Decoration only: cool greys and moonlight, no data colours, nothing that reads as a reading or a fire. */
  function noiseField(seed) {
    var r = rng(seed), N = 64, grid = new Float32Array(N * N);
    for (var i = 0; i < N * N; i++) grid[i] = r();
    return function (x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      var a = grid[((yi & 63) * N + (xi & 63))], b2 = grid[((yi & 63) * N + ((xi + 1) & 63))];
      var c = grid[(((yi + 1) & 63) * N + (xi & 63))], dd = grid[(((yi + 1) & 63) * N + ((xi + 1) & 63))];
      return lerp(lerp(a, b2, u), lerp(c, dd, u), v);
    };
  }
  /* A puff of smoke with real texture: fractal noise inside a soft round falloff. */
  function smokeSprite(seed, d, tint, flat) {
    var S = Math.round(80 * Math.min(d, 2)), cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var sg = cv.getContext('2d'), img = sg.createImageData(S, S), px = img.data, n = noiseField(seed);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var nx = x / S * 6, ny = y / S * 6, f = 0, amp = 0.55, fr = 1;
      for (var o = 0; o < 4; o++) { f += n(nx * fr + seed, ny * fr) * amp; amp *= 0.5; fr *= 2.03; }
      var dx = (x / S - 0.5) * 2, dy = (y / S - 0.5) * 2 * (flat || 1), rr = Math.sqrt(dx * dx + dy * dy);
      var fall = clamp(1 - rr, 0, 1); fall = fall * fall * (3 - 2 * fall);
      var al = clamp((f - 0.32) * 1.9, 0, 1) * fall;
      var k = (y * S + x) * 4;
      px[k] = tint[0]; px[k + 1] = tint[1]; px[k + 2] = tint[2]; px[k + 3] = al * 255;
    }
    sg.putImageData(img, 0, 0);
    return cv;
  }
  function smoke(o) {
    var E = setup(o), g = E.g, d = E.dpr, rnd = rng(31);
    var X = E.X, Y = E.Y, W = E.W, H = E.H;
    var LIT = [226, 233, 246], SHADE = [24, 32, 52], RIM = [255, 255, 255], FOG = [150, 166, 196];
    var lit = [], shade = [], rim = [];
    for (var v = 0; v < 3; v++) {
      lit.push(smokeSprite(11 + v * 7, d, LIT));
      shade.push(smokeSprite(11 + v * 7, d, SHADE));
      rim.push(smokeSprite(11 + v * 7, d, RIM));
    }
    var fogSprite = smokeSprite(97, d, FOG, 2.6);
    var moon = { x: X + W * 0.8, y: Y + H * 0.2 };
    var layers = [
      { z: 0.3, base: 0.6, amp: 0.2, col: [42, 54, 80], rim: 0.35, seed: rnd() * 9 },
      { z: 0.62, base: 0.71, amp: 0.24, col: [25, 33, 52], rim: 0.5, seed: rnd() * 9 },
      { z: 1, base: 0.84, amp: 0.27, col: [11, 15, 26], rim: 0.6, seed: rnd() * 9 }
    ];
    function ridge(L, fx) {
      var vv = Math.pow(Math.abs(fx - 0.5) * 2, 1.7);
      var nn = Math.sin(fx * 9 + L.seed) * 0.025 + Math.sin(fx * 23 + L.seed * 2) * 0.012 + Math.sin(fx * 61 + L.seed) * 0.004;
      return Y + H * (L.base - L.amp * vv + nn);
    }
    var stars = [];
    for (var q = 0; q < 90; q++) stars.push({ x: X + rnd() * W, y: Y + rnd() * H * 0.55, s: (0.5 + rnd() * 1.1) * d, ph: rnd() * 6.28 });
    var wisps = [], spots = [0.33, 0.45, 0.56, 0.66, 0.41, 0.6];
    for (var w = 0; w < 6; w++) {
      var L = layers[[0, 1, 2, 1, 0, 2][w]];
      wisps.push({ L: L, fx: spots[w], start: 120 + w * 150 + rnd() * 100, dir: rnd() < 0.5 ? -1 : 1, ph: rnd() * 6.28,
        rise: (0.52 + rnd() * 0.2) * H * (0.5 + 0.5 * L.z), size: (15 + rnd() * 7) * d * (0.42 + 0.58 * L.z), spin: (rnd() - 0.5) * 1.6 });
    }
    var fogs = [];
    for (var fq = 0; fq < 9; fq++) fogs.push({ L: layers[fq % 3], fx: rnd(), sp: (0.01 + rnd() * 0.02) * (rnd() < 0.5 ? -1 : 1), w: (0.35 + rnd() * 0.3) * W });

    /* the scene draws to its own layer, so the map can show through a widening opening */
    var scene = document.createElement('canvas');
    scene.width = E.CW; scene.height = E.CH;
    var sc = scene.getContext('2d');
    var EMIT = 1600, LIFE = 2100, EVERY = 30, REVEAL = 2000, END = 3900;

    function puffs(c, wp, t, fade) {
      var cx = X + W * wp.fx;
      var depthFade = 0.35 + 0.65 * wp.L.z;                      // far wisps sink into the haze
      for (var k = 0; k * EVERY < EMIT; k++) {
        var birth = wp.start + k * EVERY, age = t - birth;
        if (age <= 0 || age >= LIFE) continue;
        var a = age / LIFE, by = ridge(wp.L, wp.fx) - 2 * d;
        var lift = t > REVEAL ? Math.pow(prog(t, REVEAL, 1600), 1.6) * H * 0.25 : 0;
        var y = by - wp.rise * (1 - Math.pow(1 - a, 1.8)) - lift;
        var sway = Math.sin(a * 6 + wp.ph + t / 700) * W * 0.018 * a;
        var shear = wp.dir * a * a * W * 0.13;
        var curl = Math.max(0, a - 0.35) / 0.65, ang = wp.ph + wp.dir * curl * 5.2 + k * 0.05;
        var r = curl * W * 0.075 * (0.5 + 0.5 * wp.L.z);
        var x = cx + sway + shear + Math.cos(ang) * r;
        y += Math.sin(ang) * r * 0.6;
        var sz = wp.size * (0.8 + a * 3.8);
        var al = Math.sin(Math.PI * Math.min(1, a * 1.15)) * depthFade * fade;
        if (al <= 0.01) continue;
        var rot = wp.ph + k * 1.7 + a * wp.spin * 3;             // every puff turns as it rises: it billows
        var vi = k % 3;
        c.save();
        c.translate(x, y); c.rotate(rot);
        c.globalAlpha = al * 0.5;                                  // its shadow side, away from the moon
        c.drawImage(shade[vi], -sz * 0.9, -sz * 0.75, sz * 2, sz * 2);
        c.globalAlpha = al * 0.46;
        c.drawImage(lit[vi], -sz, -sz, sz * 2, sz * 2);
        c.restore();
        /* a moonlit rim on the side facing the moon */
        var mx = moon.x - x, my = moon.y - y, ml = Math.hypot(mx, my) || 1;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.translate(x + mx / ml * sz * 0.35, y + my / ml * sz * 0.35); c.rotate(rot);
        c.globalAlpha = al * 0.1 * (1 - wp.L.z * 0.3);
        c.drawImage(rim[vi], -sz * 0.7, -sz * 0.7, sz * 1.4, sz * 1.4);
        c.restore();
      }
    }

    return run(o, function (t) {
      var c = sc;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, E.CW, E.CH);
      /* night sky, stars and a haloed moon */
      var sky = c.createLinearGradient(0, Y, 0, Y + H);
      sky.addColorStop(0, '#04070f'); sky.addColorStop(0.5, '#0d1526'); sky.addColorStop(1, '#1c2740');
      c.fillStyle = sky; c.fillRect(X, Y, W, H);
      for (var si = 0; si < stars.length; si++) {
        var st = stars[si];
        c.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t / 300 + st.ph));
        c.fillStyle = '#dbe4ff'; c.fillRect(st.x, st.y, st.s, st.s);
      }
      c.globalAlpha = 1;
      var halo = c.createRadialGradient(moon.x, moon.y, 0, moon.x, moon.y, W * 0.22);
      halo.addColorStop(0, 'rgba(215, 226, 255, 0.35)'); halo.addColorStop(0.12, 'rgba(190, 205, 245, 0.16)'); halo.addColorStop(1, 'rgba(190, 205, 245, 0)');
      c.fillStyle = halo; c.fillRect(X, Y, W, H);
      c.fillStyle = '#eef2ff'; c.beginPath(); c.arc(moon.x, moon.y, W * 0.018, 0, Math.PI * 2); c.fill();

      /* the camera pushes in slowly; nearer layers move more, which gives the depth */
      var push = inOutCubic(prog(t, 0, END));
      var zoom = 1 + push * 0.06, ocx = X + W * 0.5, ocy = Y + H * 0.7;
      for (var li = 0; li < layers.length; li++) {
        var Ly = layers[li];
        c.save();
        c.translate(ocx, ocy); c.scale(1 + (zoom - 1) * Ly.z, 1 + (zoom - 1) * Ly.z); c.translate(-ocx, -ocy);
        c.translate(-push * W * 0.025 * Ly.z, push * H * 0.01 * Ly.z);
        for (var wi = 0; wi < wisps.length; wi++) if (wisps[wi].L === Ly) puffs(c, wisps[wi], t, 1);
        /* the ridge, lit along its top edge by the moon */
        c.globalAlpha = 1;
        var rg = c.createLinearGradient(0, Y + H * (Ly.base - Ly.amp), 0, Y + H);
        rg.addColorStop(0, rgb(Ly.col.map(function (v2) { return v2 * 1.25; })));
        rg.addColorStop(1, rgb(Ly.col.map(function (v2) { return v2 * 0.6; })));
        c.fillStyle = rg;
        c.beginPath();
        c.moveTo(X - W * 0.1, Y + H * 1.1);
        for (var sx = 0; sx <= 90; sx++) { var f = sx / 90; c.lineTo(X - W * 0.1 + f * W * 1.2, ridge(Ly, -0.083 + f * 1.166)); }
        c.lineTo(X + W * 1.1, Y + H * 1.1);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(200, 215, 255, ' + (0.18 * Ly.rim) + ')';
        c.lineWidth = 1.2 * d;
        c.beginPath();
        for (var sx2 = 0; sx2 <= 90; sx2++) { var f2 = sx2 / 90, yy = ridge(Ly, -0.083 + f2 * 1.166); if (sx2) c.lineTo(X - W * 0.1 + f2 * W * 1.2, yy); else c.moveTo(X - W * 0.1, yy); }
        c.stroke();
        /* low fog drifting along the valley floor in front of the ridge */
        for (var fi = 0; fi < fogs.length; fi++) {
          var fg = fogs[fi];
          if (fg.L !== Ly) continue;
          var fx2 = ((fg.fx + fg.sp * t / 1000) % 1 + 1) % 1, fxp = X - W * 0.2 + fx2 * W * 1.4;
          var fy = ridge(Ly, clamp((fxp - X) / W, 0, 1)) + H * 0.03;
          c.globalAlpha = 0.22 * (0.5 + 0.5 * Ly.z);
          c.drawImage(fogSprite, fxp - fg.w / 2, fy - fg.w * 0.16, fg.w, fg.w * 0.38);
        }
        c.restore();
      }

      /* compose: the map underneath, the scene parting over it from the valley outward */
      clear(E);
      var rv = prog(t, REVEAL, 1700);
      if (rv > 0) g.drawImage(E.shot, X, Y);
      if (rv > 0) {
        var m = inOutCubic(rv), R = Math.hypot(W, H) * 0.75;
        var cut = c.createRadialGradient(X + W * 0.5, Y + H * 0.66, R * Math.max(0, m - 0.25), X + W * 0.5, Y + H * 0.66, R * m + 1);
        cut.addColorStop(0, 'rgba(0,0,0,1)'); cut.addColorStop(1, 'rgba(0,0,0,0)');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = cut; c.fillRect(X, Y, W, H);
        c.globalCompositeOperation = 'source-over';
      }
      g.save();
      g.beginPath(); g.rect(X, Y, W, H); g.clip();
      g.drawImage(scene, 0, 0);
      g.restore();
      g.globalAlpha = 1;
      fadeShot(E, prog(t, END - 260, 260));
      return t < END;
    });
  }

  /* ---------- Calyx: a rain of characters settles into the card as ASCII, then resolves into it ---------- */
  function ascii(o) {
    var E = setup(o), g = E.g, d = E.dpr, rnd = rng(19);
    var X = E.X, Y = E.Y, W = E.W, H = E.H;
    var cw = Math.max(6 * d, Math.round(W / 86)), ch = Math.round(cw * 1.55);
    var cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
    var RAMP = ' .,:;-=+*#%@', RAIN = 'ｱｲｳｴｵｶｷｸｹｺ0123456789<>/\\{}[]=+*#@$%&';
    /* what each cell becomes: a character by brightness, in the card's own colour */
    var small = document.createElement('canvas');
    small.width = cols; small.height = rows;
    var sg = small.getContext('2d');
    sg.drawImage(E.shot, 0, 0, cols, rows);
    var px = pixels(small);
    var cells = [], maxL = 0.05;
    for (var q = 0; px && q < rows * cols; q++) maxL = Math.max(maxL, (px[q * 4] * 0.3 + px[q * 4 + 1] * 0.59 + px[q * 4 + 2] * 0.11) / 255);
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var k = (r * cols + c) * 4;
      var col = px ? [px[k], px[k + 1], px[k + 2]] : [200, 200, 220];
      var lum = clamp((col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11) / 255 / maxL, 0, 1);   // the card's own range
      var lift = Math.max(col[0], col[1], col[2]) || 1, sc = clamp(240 / lift, 1, 3.2);
      cells.push({ ch: RAMP[Math.min(RAMP.length - 1, Math.round(Math.pow(lum, 0.5) * (RAMP.length - 1)))],
        col: [Math.min(255, col[0] * sc), Math.min(255, col[1] * sc), Math.min(255, col[2] * sc)], lum: lum });
    }
    /* each column has a falling head; cells above it have settled */
    var heads = [];
    for (var c2 = 0; c2 < cols; c2++) heads.push({ start: rnd() * 700, speed: (0.9 + rnd() * 0.9) * rows / 1100, trail: 5 + (rnd() * 9 | 0) });
    var SETTLE = 300, RESOLVE = 2000, END = 3300;
    var font = '600 ' + Math.round(ch * 0.82) + 'px ' + MONO;
    return run(o, function (t) {
      clear(E);
      g.save();
      g.beginPath(); g.rect(X, Y, W, H); g.clip();
      g.fillStyle = '#04060b'; g.fillRect(X, Y, W, H);
      g.font = font; g.textBaseline = 'top';
      var sweep = prog(t, RESOLVE, 1000);                     // left to right, cells give way to the picture
      for (var c = 0; c < cols; c++) {
        var hd = heads[c], head = (t - hd.start) * hd.speed;  // in rows
        var x = X + c * cw;
        var gone = sweep > 0 && (c / cols) < inOutCubic(sweep) * 1.15 - 0.1;
        for (var r = 0; r < rows; r++) {
          var cell = cells[r * cols + c], y = Y + r * ch;
          if (r > head) continue;                              // not reached yet
          var since = (head - r) / hd.speed;                   // ms since the head passed this row
          if (gone) {
            g.globalAlpha = 1;
            g.drawImage(E.shot, c * cw, r * ch, cw, ch, x, y, cw, ch);
            continue;
          }
          if (head - r < hd.trail && since < SETTLE + 400) {   // the bright falling trail
            var near = 1 - (head - r) / hd.trail;
            g.globalAlpha = 0.25 + 0.75 * near;
            g.fillStyle = near > 0.9 ? '#ffffff' : 'rgb(' + (180 + 70 * near | 0) + ',' + (220 + 30 * near | 0) + ',255)';
            g.fillText(RAIN[(r * 7 + c * 13 + (t / 60 | 0)) % RAIN.length], x, y);
          } else {                                             // settled into the card's ASCII
            var a = clamp((since - SETTLE) / 500, 0, 1);
            if (cell.ch === ' ') continue;
            g.globalAlpha = 0.45 + 0.55 * a;
            g.fillStyle = cell.lum < 0.08 ? 'rgb(70, 78, 102)' : rgb(cell.col);
            g.fillText(a < 1 && ((t / 70 + r + c) | 0) % 3 === 0 ? RAIN[(r + c * 3 + (t / 50 | 0)) % RAIN.length] : cell.ch, x, y);
          }
        }
      }
      g.restore();
      g.globalAlpha = 1;
      fadeShot(E, prog(t, END - 260, 260));
      return t < END;
    });
  }

  /* ---------- Nullverse: lyrics type themselves out as code to a waveform, then glitch into the studio ---------- */
  function karaoke(o) {
    var E = setup(o), g = E.g, d = E.dpr, rnd = rng(23);
    var X = E.X, Y = E.Y, W = E.W, H = E.H;
    var RED = '#ff4d5e', BLUE_ = '#8fc6ff', PINK = '#ff9db0', PALE = '#f1f3fa', DIM = '#7b8199';
    /* the words of the studio's own demo: a public domain song from 1918 */
    var LINES = [
      { at: 160, dur: 480, t: [['after', BLUE_], ['.', DIM], ['youve', PINK], ['(', DIM], ['gone', PALE], [')', DIM]] },
      { at: 760, dur: 560, t: [['if ', RED], ['(', DIM], ['andLeft', BLUE_], [') ', DIM], ['meCrying', PINK], ['()', DIM]] },
      { at: 1430, dur: 520, t: [['return ', RED], ['noDenying', PALE], [';', DIM]] }
    ];
    var size = Math.round(H * 0.15), font = '600 ' + size + 'px ' + MONO, lh = size * 1.55;
    g.font = font;
    var cw = g.measureText('M').width;
    LINES.forEach(function (L) { L.n = L.t.reduce(function (n, p) { return n + p[0].length; }, 0); });
    var bars = [];
    for (var b = 0; b < 72; b++) bars.push(0.25 + 0.75 * rnd());
    var HIT = 2120, END = 3300, SL = 26, slices = [];
    for (var q = 0; q < SL; q++) slices.push({ from: (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.9), at: HIT + rnd() * 320 });
    return run(o, function (t) {
      clear(E);
      g.save();
      g.beginPath(); g.rect(X, Y, W, H); g.clip();
      g.fillStyle = '#07070c'; g.fillRect(X, Y, W, H);
      /* which line is being typed, and how far */
      var cur = 0;
      for (var i = 0; i < LINES.length; i++) if (t >= LINES[i].at) cur = i;
      var typed = LINES[cur].n * prog(t, LINES[cur].at, LINES[cur].dur);
      var beat = Math.pow(1 - ((t % 330) / 330), 3);
      var glow = g.createRadialGradient(X + W / 2, Y + H * 0.45, 0, X + W / 2, Y + H * 0.45, W * 0.6);
      glow.addColorStop(0, 'rgba(255, 60, 80, ' + (0.13 + beat * 0.1) + ')'); glow.addColorStop(1, 'rgba(255, 60, 80, 0)');
      g.fillStyle = glow; g.fillRect(X, Y, W, H);
      /* the camera leans in and follows the word being typed */
      var slide = cur ? 1 - outCubic(prog(t, LINES[cur].at, 260)) : 0;
      g.save();
      g.translate(X + W * 0.5, Y + H * 0.46);
      g.rotate(-0.05 + Math.sin(t / 700) * 0.012);
      g.scale(1 + beat * 0.018, 1 + beat * 0.018);
      var follow = Math.max(0, typed * cw - W * 0.52);
      g.translate(-W * 0.38 - follow, slide * lh);
      g.font = font; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255, 60, 80, 0.13)';
      g.fillRect(-W, -size * 0.72 - slide * lh, W * 4, size * 1.44);
      for (var li = 0; li <= cur; li++) {
        var L = LINES[li], left = li === cur ? Math.floor(typed) : L.n, x = 0, y = (li - cur) * lh;
        g.globalAlpha = li === cur ? 1 : 0.28;
        for (var k = 0; k < L.t.length && left > 0; k++) {
          var part = L.t[k][0].slice(0, left);
          left -= part.length;
          g.fillStyle = L.t[k][1];
          g.fillText(part, x, y);
          x += part.length * cw;
        }
        if (li === cur) {
          g.fillStyle = RED;
          g.shadowColor = RED; g.shadowBlur = 22 * d;
          g.fillRect(x + cw * 0.12, y - size * 0.52, cw * 0.55, size * 1.02);
          g.shadowBlur = 0;
        }
      }
      g.restore();
      /* the song underneath */
      g.globalAlpha = 1;
      var bw = W * 0.8 / bars.length, done = prog(t, 0, HIT);
      for (var w = 0; w < bars.length; w++) {
        var on = w / bars.length < done, near = Math.max(0, 1 - Math.abs(w / bars.length - done) * 14);
        var bh = H * 0.055 * bars[w] * (0.7 + near * (0.8 + beat));
        g.fillStyle = on ? RED : 'rgba(255, 255, 255, 0.2)';
        g.fillRect(X + W * 0.1 + w * bw, Y + H * 0.88 - bh / 2, bw * 0.55, bh);
      }
      /* the last beat tears the scene into the picture, slice by slice */
      if (t > HIT) {
        var sh = H / SL;
        for (var z = 0; z < SL; z++) {
          var e = outCubic(prog(t, slices[z].at, 520));
          if (e <= 0) continue;
          var off = slices[z].from * W * (1 - e), sy = Math.round(z * sh), hh = Math.ceil(sh) + 1;
          var split = (1 - e) * 26 * d;
          g.globalAlpha = 1;
          g.drawImage(E.shot, 0, sy, W, hh, X + off, Y + sy, W, hh);
          if (split > 0.6) {                                // a colour ghost on either side while it lands
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = 0.35 * (1 - e) + 0.08;
            g.fillStyle = '#ff2b4d'; g.fillRect(X + off - split, Y + sy, split, hh);
            g.fillStyle = '#25d6ff'; g.fillRect(X + off + W, Y + sy, split, hh);
            g.globalCompositeOperation = 'source-over';
          }
        }
        var flash = 1 - prog(t, HIT, 240);
        if (flash > 0) { g.globalAlpha = flash * 0.22; g.fillStyle = '#ffd9de'; g.fillRect(X, Y, W, H); }
      }
      g.restore();
      g.globalAlpha = 1;
      fadeShot(E, prog(t, END - 300, 300));
      return t < END;
    });
  }

  function beacon(o) {
    var e = setup(o), g = e.g;
    return run(o, function (ms) {
      var t = prog(ms, 0, 900), w = e.W, h = e.H;
      var x = lerp(-0.45, 1.35, t) * w;
      g.clearRect(0, 0, e.CW, e.CH);
      g.save();
      g.translate(e.X, e.Y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      g.fillStyle = '#061329';
      g.fillRect(0, 0, w, h);
      g.save();
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(x, 0);
      g.lineTo(x - 0.28 * h, h);
      g.lineTo(0, h);
      g.clip();
      g.drawImage(e.shot, 0, 0, w, h);
      g.restore();
      g.transform(1, 0, -0.28, 1, 0, 0);
      var light = g.createLinearGradient(x - w * 0.31, 0, x + w * 0.31, 0);
      light.addColorStop(0, 'transparent');
      light.addColorStop(0.48, '#ffca6840');
      light.addColorStop(0.5, '#fff1c1');
      light.addColorStop(0.52, '#ffca6890');
      light.addColorStop(1, 'transparent');
      g.fillStyle = light;
      g.fillRect(0, 0, w * 1.3, h);
      g.restore();
      return t < 1;
    });
  }

  var KINDS = { beacon: beacon, particles: particles, ascii: ascii, karaoke: karaoke, smoke: smoke, mail: mail, drawn: drawn, built: built, market: market, water: water };
  window.Entrances = {
    play: function (name, o) { return (KINDS[name] || particles)(o); },
    ripples: ripples,
    has: function (name) { return !!KINDS[name]; }
  };
})();
