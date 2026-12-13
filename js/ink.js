// Canvas path renderer from Cardin-Ia/animator dcfa0a3. The studio controls the clock.
export function draw(Dt, Zi, io) {
  const et = Dt.getContext('2d'),
    Vp = io;
  let e = Dt.width,
    t = Dt.height;
  (et.setTransform(1, 0, 0, 1, 0, 0),
    et.clearRect(0, 0, e, t),
    et.setTransform(e / 1e3, 0, 0, t / 1e3, e / 2, t / 2),
    (et.lineCap = 'round'),
    (et.lineJoin = 'round'));
  for (let n of Zi.paths) {
    let i = T4(n);
    io >= n.start && S4(n, i);
  }
  function T4(e) {
    let t = e.end - e.start;
    if (t <= 0) return io >= e.start ? 1 : 0;
    let n = (io - e.start) / t;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }
  function v4(e, t, n) {
    return e < t ? t : e > n ? n : e;
  }
  function S4(e, t) {
    let n = e.pts,
      i = n.length / 2;
    if (i < 2) return;
    let o = i - 1,
      r = t * o,
      s = Math.min(o, Math.floor(r));
    (et.save(),
      E4(e),
      e.opacity < 1 && (et.globalAlpha = e.opacity),
      e.glow > 0 && ((et.shadowBlur = e.glow * (Dt.width / 1e3)), (et.shadowColor = e.fill || e.color)),
      et.beginPath(),
      et.moveTo(n[0], n[1]));
    for (let l = 1; l <= s; l++) et.lineTo(n[2 * l], n[2 * l + 1]);
    let f = r - s;
    if (s < o && f > 0) {
      let l = n[2 * s],
        u = n[2 * s + 1],
        a = n[2 * s + 2],
        c = n[2 * s + 3];
      et.lineTo(l + (a - l) * f, u + (c - u) * f);
    }
    (e.fill && ((et.fillStyle = e.fill), et.fill()),
      e.thickness > 0 && ((et.lineWidth = e.thickness), (et.strokeStyle = e.color), et.stroke()),
      et.restore());
  }
  function E4(e) {
    if (e.bouncePeriod > 0) {
      let t = Math.abs(Math.sin((Math.PI * Vp) / e.bouncePeriod));
      et.translate(0, -e.bounceHeight * t);
    }
    if (e.swayPeriod > 0) {
      let t = e.swayDegrees * Math.sin((2 * Math.PI * Vp) / e.swayPeriod);
      (et.translate(e.pivotX, e.pivotY), et.rotate((t * Math.PI) / 180), et.translate(-e.pivotX, -e.pivotY));
    }
  }
}
