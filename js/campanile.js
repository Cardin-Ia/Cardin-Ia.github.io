/* ==========================================================================
   The Campanile, live
   Sather Tower against the real Berkeley sky. The sun and moon sit where
   they are right now (seen looking west toward the Golden Gate), the sky,
   fog and floodlights follow the time of day, the clock keeps Pacific time,
   and the bells toll the hour from 8 AM to 10 PM like the real carillon.
   Drag the scene or the timeline to travel through the day; click the tower
   to ring the bells.
   ========================================================================== */
(function () {
  'use strict';

  var scene = document.querySelector('[data-campanile]');
  if (!scene) return;

  var TZ = 'America/Los_Angeles';
  var LAT = 37.8721, LON = -122.2578;          // Sather Tower
  var RAD = Math.PI / 180;
  var DAY = 86400000;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function $(s) { return scene.querySelector(s); }
  var sunEl = $('[data-cp-sun]'), moonEl = $('[data-cp-moon]'), moonLit = $('[data-cp-moon-lit]');
  var glint = $('[data-cp-glint]'), tower = $('[data-cp-tower]'), rings = $('[data-cp-rings]');
  var falcon = $('[data-cp-falcon]'), falconWings = falcon && falcon.querySelector('path');
  var handH = $('[data-cp-hand="h"]'), handM = $('[data-cp-hand="m"]');
  var range = $('[data-cp-range]'), nowBtn = $('[data-cp-now]'), ringBtn = $('[data-cp-ring]');
  var timeEl = $('[data-cp-time]'), phaseEl = $('[data-cp-phase]'), modeEl = $('[data-cp-mode]');
  var riseEl = $('[data-cp-rise]'), setEl = $('[data-cp-set]'), moonText = $('[data-cp-moonlit]');
  var timeline = range && range.parentNode;

  /* ---------- Berkeley time ---------- */
  var partsFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric'
  });
  var clockFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });

  function zoned(ms) {
    var o = {};
    partsFmt.formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = +p.value; });
    return { y: o.year, mo: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
  }
  /* UTC instant of midnight in Berkeley on the day that contains `ms`. */
  function midnightOf(ms) {
    var z = zoned(ms);
    var offset = Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi, z.s) - Math.floor(ms / 1000) * 1000;
    return Date.UTC(z.y, z.mo - 1, z.d) - offset;
  }
  function liveMinutes() {
    var z = zoned(Date.now());
    return z.h * 60 + z.mi + z.s / 60;
  }
  function fmtMinutes(m) {
    m = Math.floor(((m % 1440) + 1440) % 1440);
    var h = Math.floor(m / 60), mm = m % 60;
    return ((h % 12) || 12) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (h < 12 ? 'AM' : 'PM');
  }

  /* ---------- where the sun and moon are (low-precision almanac formulas, about 1°) ---------- */
  function horizontal(ra, dec, d) {
    var H = ((280.46061837 + 360.98564736629 * d + LON) % 360) * RAD - ra;
    var lat = LAT * RAD;
    var alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
    var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) + Math.PI;
    return { alt: alt / RAD, az: ((az / RAD) % 360 + 360) % 360 };
  }
  function sunAt(ms) {
    var d = ms / DAY - 10957.5;                           // days since J2000.0
    var g = (357.529 + 0.98560028 * d) * RAD;
    var L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
    var e = (23.439 - 0.00000036 * d) * RAD;
    return horizontal(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), Math.asin(Math.sin(e) * Math.sin(L)), d);
  }
  function moonAt(ms) {
    var d = ms / DAY - 10957.5;
    var M = (134.963 + 13.064993 * d) * RAD;
    var F = (93.272 + 13.229350 * d) * RAD;
    var lon = (218.316 + 13.176396 * d) * RAD + 6.289 * RAD * Math.sin(M);
    var lat = 5.128 * RAD * Math.sin(F);
    var e = 23.4397 * RAD;
    var ra = Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon));
    var dec = Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon));
    return horizontal(ra, dec, d);
  }
  function moonPhase(ms) {                                // 0 new, 0.5 full
    var p = ((ms - 947182440000) / DAY / 29.530588853) % 1;
    return p < 0 ? p + 1 : p;
  }
  function moonName(p) {
    if (p < 0.03 || p > 0.97) return 'New moon';
    if (p < 0.22) return 'Waxing crescent';
    if (p < 0.28) return 'First quarter';
    if (p < 0.47) return 'Waxing gibbous';
    if (p < 0.53) return 'Full moon';
    if (p < 0.72) return 'Waning gibbous';
    if (p < 0.78) return 'Last quarter';
    return 'Waning crescent';
  }
  function sunTimes(start) {
    var out = { rise: null, set: null }, step = 600000;
    var f = function (t) { return sunAt(t).alt + 0.833; };
    var prev = f(start);
    for (var t = start + step; t <= start + DAY; t += step) {
      var cur = f(t);
      if ((prev < 0) !== (cur < 0)) {
        var a = t - step, b = t;
        for (var i = 0; i < 12; i++) {
          var m = (a + b) / 2;
          if ((f(a) < 0) === (f(m) < 0)) a = m; else b = m;
        }
        out[prev < 0 ? 'rise' : 'set'] = (a + b) / 2;
      }
      prev = cur;
    }
    return out;
  }

  /* ---------- the light: palettes keyed by the sun's altitude ---------- */
  var KEYS = [
    { e: -90, sky1: '#02050d', sky2: '#060d22', sky3: '#0f1a38', far: '#0a1024', far2: '#0c1329', mid: '#0a1124', water1: '#111c3a', water2: '#050a18', shore: '#04070f', tree: '#020409', tree2: '#060a12', bridge: '#3a1d1d', tw1: '#e9edf6', tw2: '#9aa3b8', tw3: '#394155', hole: '#140f12', fogc: '#465682', stars: 1, lights: 1, glow: 1, shine: 0 },
    { e: -18, sky1: '#02050d', sky2: '#060d22', sky3: '#0f1a38', far: '#0a1024', far2: '#0c1329', mid: '#0a1124', water1: '#111c3a', water2: '#050a18', shore: '#04070f', tree: '#020409', tree2: '#060a12', bridge: '#3a1d1d', tw1: '#e9edf6', tw2: '#9aa3b8', tw3: '#394155', hole: '#140f12', fogc: '#465682', stars: 1, lights: 1, glow: 1, shine: 0 },
    { e: -9, sky1: '#050b1f', sky2: '#16224a', sky3: '#3d3e6e', far: '#121a38', far2: '#141c3b', mid: '#111834', water1: '#2b2f5a', water2: '#070d20', shore: '#060a14', tree: '#03050b', tree2: '#080d18', bridge: '#4a2422', tw1: '#e4e7f2', tw2: '#959db4', tw3: '#3a4258', hole: '#181218', fogc: '#606896', stars: 0.75, lights: 1, glow: 0.9, shine: 0 },
    { e: -3.5, sky1: '#14234d', sky2: '#5a4a7c', sky3: '#e7866a', far: '#2c2a50', far2: '#2a2849', mid: '#22223f', water1: '#a06a78', water2: '#121a36', shore: '#0a0e1b', tree: '#05070d', tree2: '#0c1120', bridge: '#7a2e26', tw1: '#efd9cf', tw2: '#a98f95', tw3: '#4c4256', hole: '#221820', fogc: '#e4aaa0', stars: 0.2, lights: 0.8, glow: 0.55, shine: 0.35 },
    { e: 1, sky1: '#27427a', sky2: '#c47a7f', sky3: '#ffb36b', far: '#5c4c74', far2: '#4a3f66', mid: '#3a3357', water1: '#e39a74', water2: '#243058', shore: '#11152a', tree: '#06080f', tree2: '#111727', bridge: '#b2402c', tw1: '#ffd6b0', tw2: '#c3907e', tw3: '#6a4a48', hole: '#2a1c1f', fogc: '#ffceb2', stars: 0, lights: 0.35, glow: 0.15, shine: 0.85 },
    { e: 7, sky1: '#2f5c9c', sky2: '#86a6cf', sky3: '#f5cf9a', far: '#7b7898', far2: '#5f6386', mid: '#4b5374', water1: '#d9b48d', water2: '#2d4a78', shore: '#172031', tree: '#0a1110', tree2: '#15201d', bridge: '#c4462f', tw1: '#fbe6c9', tw2: '#cdb093', tw3: '#7a6553', hole: '#30262a', fogc: '#ffecd6', stars: 0, lights: 0, glow: 0, shine: 0.65 },
    { e: 20, sky1: '#1f5596', sky2: '#4f86c4', sky3: '#a8cbe8', far: '#7f97b6', far2: '#6a82a3', mid: '#4f6888', water1: '#8db6d9', water2: '#2c5d92', shore: '#1b2a30', tree: '#0c1714', tree2: '#182821', bridge: '#c8472f', tw1: '#f1ece2', tw2: '#c4bcae', tw3: '#6f6a62', hole: '#2c2a2e', fogc: '#ffffff', stars: 0, lights: 0, glow: 0, shine: 0.25 },
    { e: 90, sky1: '#1f5596', sky2: '#4f86c4', sky3: '#a8cbe8', far: '#7f97b6', far2: '#6a82a3', mid: '#4f6888', water1: '#8db6d9', water2: '#2c5d92', shore: '#1b2a30', tree: '#0c1714', tree2: '#182821', bridge: '#c8472f', tw1: '#f1ece2', tw2: '#c4bcae', tw3: '#6f6a62', hole: '#2c2a2e', fogc: '#ffffff', stars: 0, lights: 0, glow: 0, shine: 0.25 }
  ];
  var COLORS = ['sky1', 'sky2', 'sky3', 'far', 'far2', 'mid', 'water1', 'water2', 'shore', 'tree', 'tree2', 'bridge', 'tw1', 'tw2', 'tw3', 'hole'];
  var NUMBERS = ['stars', 'lights', 'glow', 'shine'];
  var rgbCache = {};
  function rgb(hex) {
    if (!rgbCache[hex]) rgbCache[hex] = [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); });
    return rgbCache[hex];
  }
  function mix(a, b, t) {
    var x = rgb(a), y = rgb(b);
    return [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * t); });
  }
  function palette(alt) {
    var i = 0;
    while (i < KEYS.length - 2 && alt >= KEYS[i + 1].e) i++;
    var a = KEYS[i], b = KEYS[i + 1];
    var t = Math.min(1, Math.max(0, (alt - a.e) / (b.e - a.e)));
    t = t * t * (3 - 2 * t);
    var out = {};
    COLORS.forEach(function (k) { out[k] = 'rgb(' + mix(a[k], b[k], t).join(' ') + ')'; });
    out.fogc = mix(a.fogc, b.fogc, t).join(', ');
    NUMBERS.forEach(function (k) { out[k] = +(a[k] + (b[k] - a[k]) * t).toFixed(3); });
    return out;
  }
  /* Morning fog, a clear afternoon, and the evening marine layer rolling in through the Gate. */
  var FOG = [[0, 0.28], [300, 0.4], [420, 0.6], [600, 0.34], [780, 0.14], [960, 0.16], [1080, 0.32], [1230, 0.46], [1440, 0.28]];
  function fogAt(m) {
    for (var i = 0; i < FOG.length - 1; i++) {
      if (m <= FOG[i + 1][0]) {
        var t = (m - FOG[i][0]) / (FOG[i + 1][0] - FOG[i][0]);
        t = t * t * (3 - 2 * t);
        return FOG[i][1] + (FOG[i + 1][1] - FOG[i][1]) * t;
      }
    }
    return FOG[0][1];
  }
  function phaseName(alt, m, noonMin) {
    var am = m < noonMin;
    if (alt < -12) return 'Night';
    if (alt < -0.833) return am ? 'Dawn' : 'Dusk';
    if (alt < 4) return am ? 'Sunrise' : 'Sunset';
    if (alt < 12) return am ? 'Early morning' : 'Golden hour';
    if (Math.abs(m - noonMin) < 75) return 'Midday';
    return am ? 'Morning' : 'Afternoon';
  }

  /* ---------- state ---------- */
  var mode = 'live';
  var minutes = liveMinutes();
  var dayStart = midnightOf(Date.now());
  var day = null;                     // sunrise, sunset, solar noon, moon phase for dayStart
  var geo = { W: 1, H: 1, s: 1, ox: 0, oy: 0, tx: 0, ty: 0, tw: 1, th: 1 };
  var inView = false, ticker = 0, raf = 0, sweep = null, lastVars = {};
  var falconAlpha = 0, lastHourRung = -1;

  function refreshDay() {
    var times = sunTimes(dayStart);
    var noon = times.rise && times.set ? (times.rise + times.set) / 2 : dayStart + DAY / 2;
    var ph = moonPhase(dayStart + DAY / 2);
    day = { start: dayStart, rise: times.rise, set: times.set, noonMin: (noon - dayStart) / 60000, phase: ph };
    if (riseEl) riseEl.textContent = times.rise ? clockFmt.format(new Date(times.rise)) : '–';
    if (setEl) setEl.textContent = times.set ? clockFmt.format(new Date(times.set)) : '–';
    if (moonText) moonText.textContent = moonName(ph) + ' · ' + Math.round((1 - Math.cos(2 * Math.PI * ph)) * 50) + '%';
    if (timeline && times.rise && times.set) {
      timeline.style.setProperty('--rise', ((times.rise - dayStart) / DAY * 100).toFixed(2) + '%');
      timeline.style.setProperty('--set', ((times.set - dayStart) / DAY * 100).toFixed(2) + '%');
    }
    drawMoonPhase(ph);
  }

  function drawMoonPhase(p) {
    if (!moonLit) return;
    var r = 10, k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * r;
    var waxing = p < 0.5;
    var limb = waxing ? 1 : 0;                              // lit limb on the right while waxing
    var term = (waxing ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1));
    moonLit.setAttribute('d', 'M0 -' + r + 'A' + r + ' ' + r + ' 0 0 ' + limb + ' 0 ' + r +
      'A' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + term + ' 0 -' + r + 'Z');
  }

  /* ---------- layout: map the landscape's 1200×520 drawing onto the card ---------- */
  function layout() {
    var W = scene.clientWidth, H = scene.clientHeight;
    if (!W || !H) return;
    var s = Math.max(W / 1200, H / 520);
    geo = {
      W: W, H: H, s: s,
      ox: (1200 * s - W) / 2, oy: 520 * s - H,
      tx: tower ? tower.offsetLeft : W * 0.7, ty: tower ? tower.offsetTop : 0,
      tw: tower ? tower.offsetWidth : 80, th: tower ? tower.offsetHeight : H
    };
    geo.horizon = 330 * s - geo.oy;
    geo.shore = 438 * s - geo.oy;
    geo.gate = 532 * s - geo.ox;
    geo.deg = 8.5 * s;                        // pixels per degree of sky
    scene.style.setProperty('--cp-horizon', geo.horizon.toFixed(1) + 'px');
    render();
  }

  /* ---------- drawing a moment ---------- */
  function setVar(name, value) {
    if (lastVars[name] === value) return;
    lastVars[name] = value;
    scene.style.setProperty(name, value);
  }
  function skyPoint(body) {                   // looking west: azimuth 270° sits on the Golden Gate
    var daz = body.az - 270;
    if (daz > 180) daz -= 360;
    if (daz < -180) daz += 360;
    return { x: geo.gate + daz * geo.deg, y: geo.horizon - body.alt * geo.deg };
  }
  function place(el, x, y, alpha) {
    el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    el.style.opacity = alpha.toFixed(3);
  }

  function handAngles(m) { return { h: ((m / 60) % 12) * 30, m: (m % 60) * 6 }; }
  function setHands(hourDeg, minDeg) {
    if (handH) handH.setAttribute('transform', 'rotate(' + hourDeg.toFixed(2) + ' 54 286)');
    if (handM) handM.setAttribute('transform', 'rotate(' + minDeg.toFixed(2) + ' 54 286)');
  }
  function handsAt(m) { var a = handAngles(m); setHands(a.h, a.m); }

  function render() {
    if (!day || day.start !== dayStart) refreshDay();
    var t = dayStart + minutes * 60000;
    var sun = sunAt(t), moon = moonAt(t);
    var pal = palette(sun.alt);

    COLORS.forEach(function (k) { setVar('--cp-' + k, pal[k]); });
    setVar('--cp-fogc', pal.fogc);
    setVar('--cp-stars', String(pal.stars));
    setVar('--cp-lights', String(pal.lights));
    setVar('--cp-glow', String(pal.glow));
    setVar('--cp-shine', String(pal.shine));
    setVar('--cp-fog', fogAt(minutes).toFixed(3));

    var sp = skyPoint(sun);
    place(sunEl, sp.x, sp.y, sun.alt > -1.5 ? 1 : 0);
    if (glint) {
      var g = sun.alt > -0.5 && sun.alt < 14 && sp.x > -40 && sp.x < geo.W + 40 ? (1 - Math.max(0, sun.alt) / 14) * pal.shine : 0;
      glint.style.transform = 'translate3d(' + sp.x.toFixed(1) + 'px,' + geo.horizon.toFixed(1) + 'px,0)';
      glint.style.height = Math.max(0, geo.shore - geo.horizon).toFixed(1) + 'px';
      glint.style.opacity = g.toFixed(3);
    }
    var mp = skyPoint(moon);
    var lit = (1 - Math.cos(2 * Math.PI * day.phase)) / 2;
    place(moonEl, mp.x, mp.y, moon.alt > -1 && lit > 0.03 ? Math.min(1, (moon.alt + 1) / 4) * (0.45 + 0.55 * pal.stars) : 0);

    falconAlpha = Math.max(0, Math.min(1, (sun.alt + 3) / 6));
    if (!sweep) handsAt(minutes);

    var label = fmtMinutes(minutes);
    if (timeEl && timeEl.textContent !== label) timeEl.textContent = label;
    var concert = mode === 'live' && isConcert(minutes);
    var phase = concert ? 'Carillon concert' : phaseName(sun.alt, minutes, day.noonMin);
    if (phaseEl && phaseEl.textContent !== phase) phaseEl.textContent = phase;
    scene.classList.toggle('is-concert', concert);
    scene.classList.toggle('is-night', pal.stars > 0.5);
    if (range) {
      if (+range.value !== Math.round(minutes) % 1440) range.value = String(Math.round(minutes) % 1440);
      range.setAttribute('aria-valuetext', label + ', ' + phase.toLowerCase());
    }
    if (timeline) timeline.style.setProperty('--live', (liveMinutes() / 1440).toFixed(4));
  }

  /* The real carillon plays at 7:50 AM, noon and 6 PM. */
  function isConcert(m) {
    return (m >= 470 && m < 485) || (m >= 720 && m < 735) || (m >= 1080 && m < 1095);
  }

  function setMinutes(m) {
    minutes = ((m % 1440) + 1440) % 1440;
    requestRender();
  }
  var pending = 0;
  function requestRender() {
    if (pending) return;
    pending = requestAnimationFrame(function () { pending = 0; render(); });
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    scene.classList.toggle('is-live', next === 'live');
    if (nowBtn) nowBtn.hidden = next === 'live';
    if (modeEl) modeEl.textContent = next === 'live' ? 'Live from Berkeley' : 'Time travel';
  }

  function backToNow() {
    var from = minutes, to = liveMinutes();
    var diff = ((to - from + 2160) % 1440) - 720;        // shortest way round the clock
    if (reduce.matches || Math.abs(diff) < 1) { setMode('live'); minutes = to; render(); return; }
    var t0 = performance.now(), dur = 900;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur);
      k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setMinutes(from + diff * k);
      if (k < 1) requestAnimationFrame(step);
      else { setMode('live'); minutes = liveMinutes(); render(); }
    })(t0);
  }

  /* ---------- live clock ---------- */
  function tick() {
    if (mode === 'live') {
      var now = Date.now();
      var start = midnightOf(now);
      if (start !== dayStart) dayStart = start;
      minutes = liveMinutes();
      render();
      var z = zoned(now);
      if (z.mi === 0 && z.s < 30 && z.h !== lastHourRung) {
        lastHourRung = z.h;
        if (z.h >= 8 && z.h <= 22) ring(false, (z.h % 12) || 12);   // the tower tolls 8 AM to 10 PM
      }
    }
  }
  function syncLoops() {
    var run = inView && !document.hidden;
    if (run && !ticker) { tick(); ticker = setInterval(tick, 1000); }
    if (!run && ticker) { clearInterval(ticker); ticker = 0; }
    if (run && !reduce.matches && falcon && !raf) raf = requestAnimationFrame(fly);
    if ((!run || reduce.matches) && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (falcon && reduce.matches) falcon.style.opacity = '0';
  }

  /* ---------- a peregrine circling the tower (they have nested up there since 2017) ---------- */
  function fly(now) {
    raf = requestAnimationFrame(fly);
    if (falconAlpha <= 0) { if (falcon.style.opacity !== '0') falcon.style.opacity = '0'; return; }
    var T = now / 1000;
    var cx = geo.tx + geo.tw * (56 / 120), cy = geo.ty + geo.th * (150 / 640);
    var ax = Math.max(48, Math.min(150, geo.W * 0.11)), ay = ax * 0.3;
    var th = T * 0.34;
    var x = cx + ax * Math.sin(th);
    var depth = Math.cos(th);                                       // > 0: passing in front of the tower
    var y = cy + ay * depth + Math.sin(T * 0.8) * 5 - ax * 0.12;
    var dir = Math.cos(th) >= 0 ? 1 : -1;                           // which way it's heading
    var s = 0.86 + 0.16 * depth;
    var burst = Math.sin(T * 0.9) > 0.55;                           // glide, with short bursts of flapping
    var flap = burst ? 0.35 + 0.65 * Math.abs(Math.cos(T * 11)) : 1;
    falcon.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' +
      (dir * s).toFixed(3) + ',' + s.toFixed(3) + ') rotate(' + (depth * -8).toFixed(1) + 'deg)';
    if (falconWings) falconWings.setAttribute('transform', 'scale(1 ' + flap.toFixed(3) + ')');
    falcon.style.opacity = falconAlpha.toFixed(3);
    falcon.classList.toggle('is-behind', depth < 0);
  }

  /* ---------- the bells ---------- */
  var audio = null, master = null, ringTimer = 0, pulseTimers = new Set();
  function strike(ctx, freq, when, out, level) {
    // A bell's partials: hum, prime, minor third, fifth, nominal and a few bright overtones.
    [[0.5, 0.42, 3.6], [1, 0.7, 2.8], [1.183, 0.38, 2.2], [1.506, 0.22, 1.8], [2, 0.42, 1.5], [2.514, 0.12, 0.9], [3.011, 0.1, 0.7], [4.166, 0.05, 0.45]]
      .forEach(function (p) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq * p[0];
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(p[1] * level, when + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, when + p[2]);
        o.connect(g);
        g.connect(out || master);
        o.start(when);
        o.stop(when + p[2] + 0.05);
      });
  }

  /* Scores use note:beats, with one beat by default and a dash for a rest.
     Each song has a title, beat in ms, lead and optional bass and counterline. */
  function repeatPhrase(phrase, count) {
    return (phrase + ' ').repeat(count).trim();
  }

  function tookHerToTheO() {
    // Two-bar piano figures. The bass changes to C under the fourth note.
    var riff = 'B4 G5 F#5 B4 C5 F#5 E5 C5';
    var turn = 'B4 G5 F#5 B4 C5 C5 E5 C5';
    var echo = 'B4 G5 F#5 B4 C5 F#5 F#5 E5';
    var answer = 'B4 G5 F#5 B4 C5 F#5 E5:.5 D5:.5 C5';
    var space = 'B4:2 F#5 B4 C5:2 E5 C5';
    var fall = 'B4 G5 F#5 B4 C5 E5 D5 C5';
    var low = 'B3 G4 F#4 B3 C4 F#4 E4 C4';
    var refrain = [riff, turn, riff, echo, riff, turn, answer, riff].join(' ');

    var lead = [
      [riff, echo, riff, turn].join(' '),                       // Intro
      refrain,
      [space, riff, turn, echo, low, space, riff, answer, riff, turn, fall, echo].join(' '),
      refrain,
      [riff, echo, space, turn, low, riff, turn, fall, space, low, riff, echo,
        answer, turn, riff, space, fall, 'B4 G5 F#5 B4 C5 E5 -:2'].join(' '),
      refrain,
      [riff, turn, echo, fall, space, low, 'B3 G4 F#4 B3 C4:2 E4 C4', 'B3:3'].join(' ')
    ].join(' ');

    var bass = 'E3:1.5 E3 E3:.5 C3:2 C3:2.5 C3:.5';
    var half = 'E3:3 C3:5';
    var drop = 'E3:1.5 E3:1.5 C3:2 -:3';
    var hookBass = repeatPhrase([bass, bass, bass, drop].join(' '), 2);
    var bassLine = [
      '-:16', half, drop, hookBass,
      half, bass, drop, half, repeatPhrase(bass, 3), drop, bass, half, bass, drop,
      hookBass,
      repeatPhrase([bass, half, bass, drop].join(' '), 4), bass, 'E3:3 C3:2 -:3',
      hookBass,
      bass, drop, repeatPhrase(half, 3), '-:16 E3:3'
    ].join(' ');

    // A quieter bell follows the rap cadence, picking up two beats before the piano resets.
    var hook = [
      'G4 D4 C4 B3 B3:.5 B3:.5 B3 C4:.5 C4:.5 D4:.5 E4:.5',
      'F#4:.5 G4:.5 B3 C4 B3 C4 E4 B3 D4',
      'B3:.5 B3:.5 D4:.5 D4:.5 B3 D4:.5 B3:.5 F#4 B3 C4:.5 C4:.5 B3',
      'D4:.5 D4:.5 C4 C4 D4 C4 B3:.5 A3:.5 B3:.5 D4:.5 C4',
      'E4:.5 E4:.5 E4 B3 B3 G4:.5 G4:.5 B3 C4 B3:.5 D4:.5',
      'G4:.5 F#4:.5 B3 C4 B3 D4 F#4 C4 D4',
      'C4:.5 B3:.5 D4:.5 E4:.5 E4 B3:.5 B3:.5 A3 B3 C4:.5 C4:.5 B3',
      'B3 C4:.5 C4:.5 C4 D4 C4 B3:.5 A3:.5 C4:.5 D4:.5 B3'
    ].join(' ');
    var verseOne = [
      'E4:.5 D4:.5 D4:.5 E4:.5 A3:1.5 D4:.5 C4 E4 C4:.5 C4:.5 G4:.5 E4:.5',
      'C4 D4:.5 D4:.5 F#4 B3 C4 D4:.5 F#4:.5 A4:.5 G4:.5 B3',
      'G4:.5 D4:.5 B3 A3 C4:.5 D4:.5 C4 G4:1.5 C4:.5 B3',
      'D4:.5 D4:.5 G4 C4 B3:.5 C4:.5 C4 A3 B3 C4:.5 A3:.5',
      'G4:.5 C4:.5 B3:.5 B3:.5 D4 C4:.5 C4:.5 B3 D4 C4:.5 B3:.5 E4',
      '-:.5 C4:.5 B3:.5 C4:.5 B3 C4 C4:.5 B3:.5 B3:.5 C4:.5 C4:.5 C4:.5 B3',
      '-:.5 B3:.5 B3 F#4 B3:.5 C4:.5 C4 B3 B3:.5 D4:.5 B3',
      'D4 B3 A3 B3:.5 C4:.5 C4:.5 B3:.5 C4:.5 G4:.5 A3 B3',
      'D4 E4 B3 A3:.5 B3:.5 B3 F#4 B3:.5 C4:.5 B3:.5 C4:.5',
      'C4 C4:.5 B3:.5 B3:.5 G4:.5 A3:.5 B3:.5 B3 B3:.5 A3:.5 C4 E4',
      'B3 B3:.5 B3:.5 G4:.5 B3:.5 C4 C4:.5 E4:.5 D4 B3:.5 B3:.5 C4',
      'D4:.5 B3:.5 E4 C4:.5 G4:.5 F#4:.5 B3:.5 C4 B3:.5 C4:.5 E4 -'
    ].join(' ');
    var verseTwo = [
      'A3 G3:.5 E4:.5 B3 B3:.5 C4:.5 B3:.5 B3:.5 C4 B3 F#4:.5 B3:.5',
      'A3:.5 B3:.5 C4 B3 B3:.5 C4:.5 D4 B3 E4 F#4',
      '-:.5 B3:.5 D4:.5 C4:.5 E4 B3:.5 B3:.5 C4 B3 - B3:.5 B3:.5',
      'B3 B3:.5 A3:.5 B3 A3:.5 B3:.5 B3:.5 B3:.5 F#4 B3:.5 C4:.5 B3',
      'E4 G4:.5 F#4:.5 E4 B3 C4:.5 B3:.5 B3 B3:.5 C4:.5 B3',
      'B3 B3:.5 G4:.5 B3 - B3:.5 B3:.5 B3 B3:.5 B3:.5 C4',
      'B3:.5 B3:.5 D4 G4 E4 B3 A3:.5 B3:.5 C4 D4',
      'D4:.5 E4:.5 G4 E4 C4:.5 B3:.5 A3 B3 C4 -',
      'C4:1.5 E4:.5 E4 F#4 G4:2 F#4 E4',
      'E4:.5 G4:.5 B3 C4:.5 D4:.5 B3 C4 E4:.5 D4:.5 C4 B3',
      'G4 B3:.5 B3:.5 D4 B3:.5 A3:.5 C4 D4 C4:.5 B3:.5 A3',
      'A3 B3 C4:.5 E4:.5 F#4 E4 D4:.5 C4:.5 D4 -',
      'B3:.5 C4:.5 B3 G4:1.5 E4:.5 D4 C4 B3:.5 A3:.5 B3',
      'E4:.5 E4:.5 F#4 G4 B3 C4:.5 C4:.5 E4 F#4 E4',
      'E4 D4:.5 B3:.5 B3 C4 B3:1.5 A3:.5 B3 G3',
      'B3 G4 F#4:.5 E4:.5 B3 C4 - E4:.5 D4:.5 C4',
      'C4:.5 D4:.5 E4 F#4:.5 G4:.5 E4 D4:.5 D4:.5 E4 C4 B3',
      'G4 E4 D4 B3:.5 C4:.5 B3:2 -:2'
    ].join(' ');
    var tag = 'C4 B3:.5 A3:.5 B3:.5 D4:.5 C4 B3:2 -:2';
    var voice = ['-:30', hook, verseOne, hook, verseTwo, hook,
      tag, '-:8', tag, 'G4 D4 C4 B3:2 -:3', tag, '-:21'].join(' ');
    return ['Took Her to the O (King Von)', 60000 / 160, lead, bassLine, voice];
  }

  function loveSosa() {
    // Open with the vocal pickup, then give the spoken intro to the lower bells.
    var pickup = 'G4 F#4:.5 E4:.375 F#4:1.125 E4 F#4';
    var down = 'G4:.5 F#4:.5 E4:.5 F#4:.5 E4 D4';
    var up = 'G4:.5 G4:.5 E4:.5 F#4:.5 E4 F#4';
    var reply = 'G4:.5 G4:.5 E4:.5 F#4:.5 E4 D4';
    var intro = [
      pickup, down, up,
      'B3:2 D4 F#4 E4:2 D4 B3',
      'B3 D4 B3:2 G3:2 B3:2',
      'F#4 E4:2 D4 B3 D4:.5 E4:.5 F#4:2',
      'G4:2 F#4 E4 D4:2 B3:2',
      'B3 B3:.5 D4:.5 F#4 E4 D4:2 F#4:2',
      'G4 F#4 E4:.5 D4:.5 B3 D4 E4 B3:2',
      'D4:2 F#4 E4:.5 F#4:.5 B4:2 A4 F#4',
      'G4:1.5 F#4:.5 E4 D4 G4 F#4 E4:2',
      'B3:.5 B3:.5 D4 F#4:2 B3 D4 E4 F#4',
      'G4:2 B4:1.5 A4:.5 G4 F#4 E4 D4',
      'B4 F#4 B4 D5:2 E5:.5 D5:.5 B4 F#4',
      'G4 B4 D5:2 C#5 B4 G4:2',
      'B4 F#4:.5 B4:.5 D5 E5 F#5:2 E5 D5',
      'G4 B4 G4:.5 B4:.5 D5 E5 D5 C#5:2',
      'F#4 B4 D5 F#5:2 E5 D5 B4',
      'G4 D5:.5 B4:.5 G4 B4 F#4 G4 E4:2',
      'G4:.5 F#4:.5 E4:.5 F#4:.5 E4 D4 G4 F#4 E4 F#4',
      'G4 G4:.5 F#4:.5 E4 F#4 E4 D4 B3 -'
    ].join(' ');

    // Each chorus spans sixteen bars. The last response leaves room for the pickup.
    var hook = [
      pickup, down, up, reply,
      'G4 F#4:.5 F#4:.5 E4 F#4', 'G4:.5 G4:.5 F#4:.5 F#4:.5 E4 D4',
      'G4:.5 G4:.5 F#4:.5 E4:.5 E4 G4', reply,
      'A4:.5 F#4:.5 F#4 E4 G4', 'F#4:.5 E4:.5 F#4:.5 F#4:.5 E4 D4',
      'G4 G4:.5 F#4:.5 E4 G4', 'G4:.5 G4:.5 F#4:.5 F#4:.5 E4 D4',
      'A4:.5 G4:.5 E4:.5 F#4:.5 E4 B4', up,
      'G4:.5 G4:.5 G4:.5 F#4:.5 E4:.5 F#4:.5 G4',
      'G4:.5 F#4:.5 E4:.5 F#4:.5 E4:.5 D4:.5'
    ].join(' ');
    var verseOne = [
      'D4 G4 F#4:.5 E4:.5 F#4 E4 G4 F#4:2',
      'E4:.5 F#4:.5 G4 E4 F#4 D4 B3:.5 D4:.5 E4 D4',
      'B3 D4 F#4:.5 F#4:.5 E4 G4:.5 G4:.5 F#4 E4 D4',
      'E4 F#4 D4:.5 F#4:.5 E4 C#4 G4:.5 F#4:.5 E4 D4',
      'D4 F#4:.5 E4:.5 F#4 E4 B3 G4:.5 F#4:.5 F#4:.5 E4:.5 D4',
      'D4 G4:.5 F#4:.5 E4:.5 F#4:.5 E4 B4 G4:.5 F#4:.5 F#4 E4',
      'D4:.5 F#4:.5 G4 F#4 E4 G4 B4 G4:.5 F#4:.5 E4',
      'B4 G4:.5 F#4:.5 F#4:.5 F#4:.5 E4 G4:.5 D4:.5 G4 A4:.5 F#4:.5 E4',
      'D4:.5 E4:.5 G4 E4:.5 F#4:.5 E4 F#4 A4:.5 F#4:.5 F#4 E4',
      'D4 B3:.5 G4:.5 G4:.5 E4:.5 F#4 E4 F#4 B4:.5 G4:.5 E4',
      'D4 A4 F#4:.5 B4:.5 F#4 E4:.5 F#4:.5 B4 A4:.5 F#4:.5 E4',
      'C#4 A4:.5 E4:.5 F#4:.5 F#4:.5 B3 D4 A4:.5 F#4:.5 E4:.5 F#4:.5 E4'
    ].join(' ');
    var verseTwo = [
      'D4 G4:.5 F#4:.5 E4:.5 F#4:.5 E4 B3 D4 F#4 E4',
      'D4:.5 E4:.5 G4 F#4 E4 G4:.5 G4:.5 F#4:.5 F#4:.5 E4 D4',
      'B3 F#4 G4:.5 A4:.5 B4 A4:.5 G4:.5 E4:.5 F#4:.5 E4:2',
      'D4 G4:.5 G4:.5 F#4 E4 B4:.5 G4:.5 F#4 E4 D4',
      'E4 F#4:.5 G4:.5 F#4:.5 E4:.5 D4 B3 D4:.5 F#4:.5 G4 E4',
      'D4:.5 D4:.5 G4 F#4:.5 E4:.5 F#4 E4 B4:.5 A4:.5 F#4 E4',
      'B3:.5 D4:.5 E4 F#4:.5 G4:.5 A4:.5 B4:.5 G4 F#4:.5 E4:.5 F#4 D4',
      'G4:.5 F#4:.5 E4:.5 F#4:.5 E4:.5 D4:.5 B3 G4:.5 G4:.5 F#4:.5 E4:.5 D4 -'
    ].join(' ');
    var outro = [
      up, down, 'G4:2 F#4 E4 D4:2 B3:2',
      'F#4 E4 D4:2 B3:2 G3:2', 'G3 B3 D4:2 B3:4.5'
    ].join(' ');

    // The bass drops to B three beats into the hook. Leave more space in the verses.
    var bass = 'G3:3 B2:3 B2:3 G3:2 B2:1.5 B2:1.5 B2:2';
    var sparse = 'G3:3 B2:6 G3:2 B2:5';
    var hookBass = repeatPhrase(bass, 4);
    var keys = '-:1 D5 B4 F#4:1.5 B4:.5 D5:2 B4';
    var keysG = '- G4 B4 D5:1.5 B4:.5 G4:2 D5';
    var chimes = [keysG, keys, '-:2 D5 B4 -:2 F#5 E5', '- G4:2 D5 B4 G4 -:2'].join(' ');
    var hookKeys = [chimes, keysG, keys, '-:2 B4 D5 F#5:2 E5 D5', 'G4:2 B4 D5 -:2 B4:2'].join(' ');

    return ['Love Sosa (Chief Keef)', 60000 / 132,
      [intro, hook, verseOne, hook, verseTwo, hook, outro].join(' '),
      [bass, repeatPhrase(sparse, 4), '-:13', repeatPhrase(bass, 4),
        hookBass, repeatPhrase([sparse, bass].join(' '), 3),
        hookBass, repeatPhrase([bass, sparse].join(' '), 2),
        hookBass, sparse, 'G3:3 B2:6 G3:3 B2:4.5'].join(' '),
      ['-:13', '-:16', chimes, '-:16', keys, keysG, chimes, keys, keysG, '-:16',
        hookKeys, chimes, '-:32', chimes, hookKeys, '-:16', chimes, keysG, keys,
        hookKeys, keysG, keys, '-:16.5'].join(' ')];
  }

  var SONGS = [
    ['Westminster Quarters', 520, 'G#5:1 F#5:1 E5:1 B4:2 E5:1 G#5:1 F#5:1 B4:2 E5:1 F#5:1 G#5:1 E5:2 G#5:1 E5:1 F#5:1 B4:2 B4:1 F#5:1 G#5:1 E5:3'],
    ['Ode to Joy', 330, 'E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 E5:1.5 D5:.5 D5:2 E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 D5:1.5 C5:.5 C5:2'],
    ['Für Elise', 200, 'E6:1 D#6:1 E6:1 D#6:1 E6:1 B5:1 D6:1 C6:1 A5:3 C5:1 E5:1 A5:1 B5:3 E5:1 G#5:1 B5:1 C6:3 E5:1 E6:1 D#6:1 E6:1 D#6:1 E6:1 B5:1 D6:1 C6:1 A5:4'],
    ['Pachelbel’s Canon', 560, 'F#5:1 E5:1 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1 D5:1 C#5:1 B4:1 A4:1 G4:1 F#4:1 G4:1 E4:1 D4:2'],
    ['Greensleeves', 260, 'A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1 D5:2 B4:1 G4:1.5 A4:.5 B4:1 C5:2 A4:1 A4:1.5 G#4:.5 A4:1 B4:2 G#4:1 E4:3'],
    ['Amazing Grace', 300, 'D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 G4:2 E4:1 D4:2 D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 D5:4'],
    ['Toccata and Fugue in D minor (Bach)', 400, 'A5:.25 G5:.25 A5:2.5 G5:.25 F5:.25 E5:.25 D5:.25 C#5:1 D5:2.5 A4:.25 G4:.25 A4:2.5 E4:.5 F4:.5 C#4:.5 D4:3'],
    ['Funeral March (Chopin)', 420, 'A#4:1 A#4:.75 A#4:.25 A#4:2 C#5:1 C5:.75 C5:.25 A#4:1 A#4:.75 A4:.25 A#4:3'],
    ['Dies Irae', 380, 'F5:1 E5:1 F5:1 D5:1 E5:1 C5:1 D5:2 F4:1 E4:1 F4:1 D4:1 E4:1 C4:1 D4:3'],
    ['In the Hall of the Mountain King (Grieg)', 230, 'B4:1 C#5:1 D5:1 E5:1 F#5:1 D5:1 F#5:2 F5:1 C#5:1 F5:2 E5:1 C5:1 E5:2 B4:1 C#5:1 D5:1 E5:1 F#5:1 D5:1 F#5:1 B5:1 A5:1 F#5:1 D5:1 F#5:1 A5:3'],
    tookHerToTheO(),
    loveSosa(),
    ['Jingle Bells', 260, 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2']
  ];
  var NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function hz(n) {
    var m = /^([A-G]#?)(\d)$/.exec(n);
    return 440 * Math.pow(2, (NAMES[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
  }
  function parse(song) {
    var notes = [], duration = 0;
    var levels = [1, 0.55, 0.42];   // Lead, bass, counterline
    song.slice(2).forEach(function (part, voice) {
      var beats = 0, strikes = 0;
      part.split(' ').forEach(function (token) {
        var q = token.split(':');
        if (q[0] !== '-') {
          notes.push({ f: hz(q[0]), at: beats * song[1] / 1000, level: levels[voice],
            pulse: voice === 0 && strikes++ % 2 === 0 });
        }
        beats += q.length === 1 ? 1 : Number(q[1]);
      });
      duration = Math.max(duration, beats * song[1] / 1000);
      if (voice === 0) notes[notes.length - 1].pulse = true;
    });
    notes.sort(function (a, b) { return a.at - b.at; });
    return { notes: notes, duration: duration };
  }
  /* A shuffled playlist: every song plays before any repeats, and never the same one twice in a row. */
  var playlist = [], lastSong = -1;
  function nextSong() {
    if (!playlist.length) {
      playlist = SONGS.map(function (x, i) { return i; });
      for (var i = playlist.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), k = playlist[i]; playlist[i] = playlist[j]; playlist[j] = k; }
      if (lastSong < 0) {
        // A link can cue the first ring by title. Otherwise start with Westminster.
        var first = selected;
        playlist.splice(playlist.indexOf(first), 1);
        playlist.unshift(first);
      } else if (playlist[0] === lastSong) playlist.push(playlist.shift());
    }
    lastSong = playlist.shift();
    return lastSong;
  }
  var songLabel = $('[data-cp-song]'), stopBtn = $('[data-cp-stop]'), progress = $('[data-cp-progress]');
  var songBus = null, playing = false;
  var cue = new URLSearchParams(location.search).get('bell');
  var volume = 0.75, selected = Math.max(0, SONGS.findIndex(function(song){
    return song[0].split(' (')[0] === cue;
  }));
  var tracks = SONGS.map(function(song){return Object.assign(parse(song),{title:song[0]});});
  var offset = 0, started = 0, repeat = false, shuffle = false;
  function clock() { return songBus ? audio.currentTime : performance.now()/1000; }
  function position() { return playing ? Math.max(0, Math.min(tracks[selected].duration, clock()-started)) : offset; }
  function changed(){ document.dispatchEvent(new Event('carillon')); }
  function startAudio(manual) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audio) {
        audio = new AC();
        master = audio.createGain();
        master.gain.value = volume * 0.16;
        master.connect(audio.destination);
      }
      if (audio.state === 'suspended') audio.resume();
      if (manual) return;
      songBus = audio.createGain();
      songBus.connect(master);
    } catch (e) { songBus = null; }   // The bells can still swing without audio.
  }

  function pulse() {
    if (!rings) return;
    var r = document.createElement('i');
    rings.appendChild(r);
    setTimeout(function () { r.remove(); }, 2600);
  }
  function pulseAfter(delay) {
    var id = setTimeout(function () {
      pulseTimers.delete(id);
      pulse();
    }, delay);
    pulseTimers.add(id);
  }

  function stopRinging(silent) {
    offset = 0;
    playing = false;
    clearTimeout(ringTimer);
    pulseTimers.forEach(clearTimeout);
    pulseTimers.clear();
    if (songBus) {
      var old = songBus;
      songBus = null;
      old.gain.setTargetAtTime(0, audio.currentTime, 0.04);
      setTimeout(function () { old.disconnect(); }, 400);
    }
    scene.classList.remove('is-ringing');
    if (stopBtn) {
      if (document.activeElement === stopBtn && ringBtn) ringBtn.focus({ preventScroll: true });
      stopBtn.hidden = true;
    }
    if (songLabel) songLabel.classList.remove('is-on');
    if (progress) progress.textContent = '';
    if(silent !== true) changed();
  }
  if (stopBtn) stopBtn.addEventListener('click', stopRinging);

  function mmss(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function ring(withSound, strikes, index, at) {
    if (!withSound && (playing || offset)) return;   // An hourly toll must not cut a song short.
    stopRinging(true);
    scene.classList.add('is-ringing');
    if (!withSound) {
      for (var i = 0; i < strikes; i++) pulseAfter(i * 1400);
      ringTimer = setTimeout(stopRinging, (strikes + 1) * 1400);
      return;
    }

    playing = true;
    if (index == null) selected = nextSong();
    else { selected = lastSong = index; playlist = playlist.filter(function(i){return i!==index;}); }
    var score = tracks[selected], next = 0, lastSecond = -1;
    offset = at || 0;
    while(next < score.notes.length && score.notes[next].at < offset) next++;
    if (songLabel) {
      songLabel.textContent = 'Now ringing: ' + score.title;
      songLabel.classList.add('is-on');
    }
    if (stopBtn) stopBtn.hidden = false;
    startAudio();

    // Schedule just ahead of the audio clock. Skipping a long cover only leaves
    // a small number of already scheduled bells on the fading bus.
    var start = started = clock() + 0.04 - offset;
    changed();
    var length = Math.round(score.duration);
    function schedule() {
      var elapsed = clock() - start;
      if (elapsed >= score.duration + (repeat || shuffle ? 0 : 1.4)) {
        if(repeat) ring(true,0,selected);
        else if(shuffle) ring(true);
        else stopRinging();
        return;
      }
      while (next < score.notes.length && score.notes[next].at < elapsed + 2) {
        var note = score.notes[next++], delay = note.at - elapsed;
        if (delay < -0.05) continue;     // Skip missed strikes after a sleeping tab.
        if (songBus) strike(audio, note.f, start + note.at, songBus, note.level);
        if (note.pulse) pulseAfter(Math.max(0, delay * 1000));
      }
      var second = Math.max(0, Math.min(length, Math.floor(elapsed)));
      if (progress && length >= 60 && second !== lastSecond) {
        progress.textContent = mmss(second) + ' / ' + mmss(length);
        lastSecond = second;
      }
      ringTimer = setTimeout(schedule, 200);
    }
    schedule();
  }

  /* ---------- building the tower, stone by stone ---------- */
  var built = false, assembleTimer = 0;
  function prepare() {
    if (reduce.matches) return;
    built = false;
    clearTimeout(assembleTimer);
    scene.classList.remove('is-assembling');
    scene.classList.add('is-unbuilt');
    sweep = { m: 0 };
    handsAt(0);
  }
  function assemble() {
    if (built) return;
    built = true;
    scene.classList.remove('is-unbuilt');
    if (reduce.matches) { sweep = null; render(); return; }
    void scene.offsetWidth;
    scene.classList.add('is-assembling');
    assembleTimer = setTimeout(function () { scene.classList.remove('is-assembling'); }, 2600);
    // Then the clock winds itself from twelve o'clock to the right time.
    var t0 = performance.now() + 650, dur = 1600;
    sweep = { m: 0 };
    (function step(now) {
      var k = Math.max(0, Math.min(1, (now - t0) / dur));
      k = 1 - Math.pow(1 - k, 3);
      var a = handAngles(minutes);
      setHands(a.h * k, (a.m + 360) * k);
      if (k < 1) requestAnimationFrame(step);
      else { sweep = null; handsAt(minutes); }
    })(performance.now());
  }

  /* ---------- input ---------- */
  var drag = null;
  scene.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || e.target.closest('button, input, a, .cp-ui, #tower-live')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: minutes, moved: false, tower: !!e.target.closest('[data-cp-tower]'), type: e.pointerType };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dx) < 6) return;
      if (drag.type !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      drag.moved = true;
      scene.classList.add('is-scrubbing');
      try { scene.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      setMode('scrub');
    }
    setMinutes(drag.m + dx / Math.max(1, geo.W) * 720);   // the card's width is twelve hours
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && drag.tower && e.type === 'pointerup') ring(true);
    scene.classList.remove('is-scrubbing');
    drag = null;
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  if (range) range.addEventListener('input', function () { setMode('scrub'); setMinutes(+range.value); });
  if (nowBtn) nowBtn.addEventListener('click', backToNow);
  if (ringBtn) ringBtn.addEventListener('click', function () { ring(true); });

  /* ---------- the sky's small things: stars and city lights ---------- */
  function makeStars() {
    var box = $('[data-cp-stars]');
    if (!box) return;
    var html = '';
    for (var g = 0; g < 3; g++) {
      html += '<b>';
      for (var i = 0; i < 34; i++) {
        var size = Math.random() < 0.12 ? 2 : Math.random() < 0.5 ? 1.5 : 1;
        html += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;top:' + (Math.pow(Math.random(), 1.4) * 100).toFixed(2) +
          '%;width:' + size + 'px;height:' + size + 'px;opacity:' + (0.35 + Math.random() * 0.65).toFixed(2) + '"></i>';
      }
      html += '</b>';
    }
    box.innerHTML = html;
  }
  function makeLights() {
    var near = $('[data-cp-near]');
    if (!near) return;
    var svg = '';
    for (var i = 0; i < 150; i++) {
      var x = Math.random() * 1240 - 20, y = 433 + Math.pow(Math.random(), 0.8) * 22;
      svg += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.7 + Math.random() * 0.8).toFixed(2) + '"' +
        (Math.random() < 0.25 ? ' class="w"' : '') + '/>';
    }
    near.innerHTML = svg;
  }

  /* ---------- start ---------- */
  makeStars();
  makeLights();
  scene.classList.add('is-live');
  layout();

  var Crew = window.Crew;
  var crewOn = !!(Crew && Crew.isActive && Crew.isActive());
  if (!reduce.matches) {
    prepare();
    if (!crewOn) {
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) {
          if (en[0].isIntersecting) { io.disconnect(); assemble(); }
        }, { threshold: 0.35 });
        io.observe(scene);
      } else assemble();
    }
  }
  document.addEventListener('crew:reveal', function (e) { if (e.target === scene) prepare(); });
  document.addEventListener('crew:built', function (e) {
    if (e.target === scene) setTimeout(assemble, 120);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { inView = en[0].isIntersecting; syncLoops(); }, { rootMargin: '80px' }).observe(scene);
  } else { inView = true; syncLoops(); }
  document.addEventListener('visibilitychange', syncLoops);
  reduce.addEventListener && reduce.addEventListener('change', syncLoops);

  var resizeRaf = 0;
  function scheduleLayout() {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(layout);
  }
  // The mobile scene grows when its model loads or the song title wraps.
  if ('ResizeObserver' in window) new ResizeObserver(scheduleLayout).observe(scene);
  else window.addEventListener('resize', scheduleLayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

  window.Campanile = {
    ring: function () { ring(true); },
    now: backToNow,
    sky: function(value){
      if(value!=null){ setMode('scrub'); setMinutes(value); }
      var m = mode === 'live' ? liveMinutes() : minutes;
      var t = dayStart + m * 60000, sun = sunAt(t);
      return {sun:sun, moon:moonAt(t), colors:palette(sun.alt), minutes:m, time:fmtMinutes(m), live:mode==='live'};
    },
    tracks:tracks,
    get state(){return {playing:playing,index:selected,time:position(),volume:volume,repeat:repeat,shuffle:shuffle};},
    play:function(index){ ring(true,0,index == null ? selected : index,index == null ? offset : 0); },
    pause:function(){var t = position(); stopRinging(true); offset = t; changed();},
    stop:stopRinging,
    seek:function(t){ if(playing) ring(true,0,selected,t); else {offset=t;changed();} },
    volume:function(v){ volume=v; if(master)master.gain.setTargetAtTime(v*0.16,audio.currentTime,0.02); },
    repeat:function(){repeat=!repeat; if(repeat) shuffle=false; changed();},
    shuffle:function(){shuffle=!shuffle; if(shuffle) repeat=false; changed();},
    key:function(midi){startAudio(true); if(master)strike(audio,440*Math.pow(2,(midi-69)/12),audio.currentTime,master,0.75); pulse();},
    record:function(notes){
      var take={title:'My recording',notes:notes,duration:notes[notes.length-1].at+1.5};
      tracks[SONGS.length]=take;
      ring(true,0,SONGS.length);
    }
  };
})();
