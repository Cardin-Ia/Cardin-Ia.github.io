// Calyx playground: an original flower grown from a curve into a point cloud,
// shown as glowing particles or as ASCII. Loads Three.js only when first opened.
const RAMP = ' .,:;-=+*#%@';

const SOURCE = (petals, curl) => `// One petal: a curve swept from the centre outward
function petal(u, v, k) {            // u along the petal, v across it
  const width = Math.sin(u * Math.PI) ** 0.8;  // narrow at both ends
  const angle = (k / ${petals}) * Math.PI * 2 + (v - 0.5) * width * 0.9;
  const r = u;
  return new THREE.Vector3(
    Math.cos(angle) * r,
    u * u * ${curl.toFixed(2)},             // petals cup upward
    Math.sin(angle) * r);
}

// Sample every petal into one point cloud
for (let k = 0; k < ${petals}; k++)
  for (let i = 0; i < perPetal; i++)
    points.push(petal(Math.random(), Math.random(), k));`;

export function calyxLab({ el, signal }) {
  el.innerHTML = `<div class="row calyx-row">
   <label>Petals <input type="range" min="3" max="12" step="1" value="6"><b>6</b></label>
   <label>Hue <input type="range" min="0" max="360" step="1" value="330"></label>
   <label>Glow <input type="range" min="0.4" max="2" step="0.1" value="1"></label>
   <label>Curl <input type="range" min="0" max="1" step="0.05" value="0.45"></label>
   <div class="seg" role="group" aria-label="View"><button class="pill primary" aria-pressed="true">Particles</button><button class="pill" aria-pressed="false">ASCII</button></div>
   <button class="pill" data-spin>Pause</button></div>
  <div class="edit-grid"><div class="editor calyx-code"><pre aria-label="Code that builds the flower"></pre></div>
  <div class="output calyx-out"><canvas aria-label="A flower made of points; drag to turn it" role="img"></canvas><pre class="calyx-ascii" hidden aria-hidden="true"></pre></div></div>
  <div class="trace"><span>01 · Curve</span><span>02 · Sample points</span><span>03 · Glow on the GPU</span></div>
  <p role="status"></p><small>Drag the flower to turn it. Everything runs in your browser with Three.js and WebGL.</small>`;
  const $ = (q) => el.querySelector(q);
  const [petalsIn, hueIn, glowIn, curlIn] = el.querySelectorAll('input[type=range]');
  const [partBtn, asciiBtn] = el.querySelectorAll('.seg button');
  const spinBtn = $('[data-spin]'), code = $('.calyx-code pre'), canvas = $('canvas'), art = $('.calyx-ascii'), status = $('[role=status]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let spinning = !reduce, mode = 'particles', started = false, T, renderer, scene, camera, points, material, raf = 0, visible = false;
  let yaw = 0.6, pitch = 0.32, drag = null;
  spinBtn.textContent = spinning ? 'Pause' : 'Spin';

  const showCode = () => { code.textContent = SOURCE(+petalsIn.value, +curlIn.value); };
  showCode();

  function asciiFallback(msg) {
    canvas.hidden = true; art.hidden = false;
    art.textContent = staticAscii();
    status.textContent = msg;
  }
  function staticAscii() {
    const k = +petalsIn.value, rows = [];
    for (let y = 0; y < 22; y++) {
      let row = '';
      for (let x = 0; x < 48; x++) {
        const dx = (x - 23.5) / 22, dy = (y - 11) / 10.5, t = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
        const edge = Math.abs(Math.cos((k / 2) * t));
        const v = r < edge ? (1 - r / Math.max(edge, 0.01)) * 0.8 + 0.2 : 0;
        row += RAMP[Math.round(v * (RAMP.length - 1))];
      }
      rows.push(row);
    }
    return rows.join('\n');
  }

  function build() {
    const k = +petalsIn.value, curl = +curlIn.value, per = 1400;
    const pos = new Float32Array(k * per * 3), col = new Float32Array(k * per * 3);
    const base = new T.Color(), c = new T.Color();
    base.setHSL(+hueIn.value / 360, 0.75, 0.6);
    let n = 0;
    for (let p = 0; p < k; p++) for (let i = 0; i < per; i++) {
      const u = Math.random(), v = Math.random();
      const width = Math.pow(Math.sin(u * Math.PI), 0.8);          // narrow at both ends, so petals part
      const angle = (p / k) * Math.PI * 2 + (v - 0.5) * width * (4.4 / k);
      const r = u;
      pos[n] = Math.cos(angle) * r; pos[n + 1] = u * u * curl * 1.6 - 0.1 + Math.sin(u * Math.PI) * 0.06; pos[n + 2] = Math.sin(angle) * r;
      c.copy(base).offsetHSL(-u * 0.06, 0, (1 - u) * 0.25 - Math.abs(v - 0.5) * 0.25);
      col[n] = c.r; col[n + 1] = c.g; col[n + 2] = c.b; n += 3;
    }
    const extra = [];
    for (let i = 0; i < 500; i++) {                                // a gold centre
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.12;
      extra.push([Math.cos(a) * r, -0.08 + Math.random() * 0.12, Math.sin(a) * r, 0.13, 0.9, 0.62]);
    }
    for (let i = 0; i < 600; i++) {                                // and a stem
      const y = -0.1 - Math.random() * 1.15, w = 0.025;
      extra.push([(Math.random() - 0.5) * w + Math.sin(y * 2) * 0.03, y, (Math.random() - 0.5) * w, 0.36, 0.55, 0.32]);
    }
    const all = new Float32Array(pos.length + extra.length * 3), allC = new Float32Array(col.length + extra.length * 3);
    all.set(pos); allC.set(col);
    extra.forEach(([x, y, z, h, sat, l], i) => {
      const o = pos.length + i * 3;
      all[o] = x; all[o + 1] = y; all[o + 2] = z;
      c.setHSL(h, sat, l); allC[o] = c.r; allC[o + 1] = c.g; allC[o + 2] = c.b;
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(all, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(allC, 3));
    if (points) { points.geometry.dispose(); points.geometry = geo; }
    else { points = new T.Points(geo, material); scene.add(points); }
    status.textContent = `${(k * per).toLocaleString('en-US')} points · ${k} petals`;
  }

  function glowTexture() {
    const s = 64, cv = document.createElement('canvas');
    cv.width = cv.height = s;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return new T.CanvasTexture(cv);
  }

  async function start() {
    if (started) return;
    started = true;
    try {
      T = await import('./vendor/three.js');
      if (signal.aborted) return;
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (e) {
      asciiFallback('3D isn’t available here, so this is a still ASCII version.');
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(40, 1, 0.1, 20);
    material = new T.PointsMaterial({ size: 0.035, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    build();
    resize();
    loop();
  }

  function resize() {
    if (!renderer) return;
    const w = canvas.clientWidth || 400, h = canvas.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  const tiny = document.createElement('canvas');
  function drawAscii() {
    const cols = 64, rows = 30;
    tiny.width = cols; tiny.height = rows;
    const g = tiny.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0, cols, rows);
    const d = g.getImageData(0, 0, cols, rows).data;
    let out = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4, v = Math.max(d[i], d[i + 1], d[i + 2]) / 255 * (d[i + 3] / 255);
        out += RAMP[Math.min(RAMP.length - 1, Math.round(Math.pow(v, 0.8) * (RAMP.length - 1)))];
      }
      out += '\n';
    }
    art.textContent = out;
  }

  let last = 0;
  function loop(now = 0) {
    raf = 0;
    if (signal.aborted) return;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    if (spinning && !drag) yaw += dt * 0.00035;
    const R = 3.4;
    camera.position.set(Math.cos(yaw) * Math.cos(pitch) * R, Math.sin(pitch) * R, Math.sin(yaw) * Math.cos(pitch) * R);
    camera.lookAt(0, -0.2, 0);
    material.size = 0.028 * +glowIn.value + 0.012;
    material.opacity = Math.min(1, 0.55 + 0.25 * +glowIn.value);
    renderer.render(scene, camera);
    if (mode === 'ascii') drawAscii();
    if (visible && (spinning || drag || mode === 'ascii')) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (renderer && visible && !raf) { last = 0; raf = requestAnimationFrame(loop); } };

  petalsIn.oninput = () => { petalsIn.nextElementSibling.textContent = petalsIn.value; showCode(); if (renderer) { build(); kick(); if (!spinning) loop(); } else if (!art.hidden) art.textContent = staticAscii(); };
  curlIn.oninput = () => { showCode(); if (renderer) { build(); kick(); if (!spinning) loop(); } };
  hueIn.oninput = () => { if (renderer) { build(); if (!spinning) loop(); } };
  glowIn.oninput = () => { if (renderer && !spinning) loop(); };
  spinBtn.onclick = () => { spinning = !spinning; spinBtn.textContent = spinning ? 'Pause' : 'Spin'; kick(); };
  [partBtn, asciiBtn].forEach((b) => (b.onclick = () => {
    mode = b === asciiBtn ? 'ascii' : 'particles';
    partBtn.setAttribute('aria-pressed', mode === 'particles'); asciiBtn.setAttribute('aria-pressed', mode === 'ascii');
    partBtn.classList.toggle('primary', mode === 'particles'); asciiBtn.classList.toggle('primary', mode === 'ascii');
    if (!renderer) return;
    canvas.classList.toggle('is-hidden', mode === 'ascii');
    art.hidden = mode !== 'ascii';
    loop();
  }));
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); kick(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.01;
    pitch = Math.max(-0.2, Math.min(1.3, drag.pitch + (e.clientY - drag.y) * 0.008));
    if (!spinning) loop();
  });
  const end = () => { drag = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  window.addEventListener('resize', () => { resize(); if (renderer && !raf) loop(); }, { signal });

  // Start only when the panel is opened and on screen; stop drawing when it scrolls away.
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { start().then(() => { resize(); kick(); }); }
  }, { rootMargin: '200px' });
  io.observe(el);
  signal.addEventListener('abort', () => { io.disconnect(); if (raf) cancelAnimationFrame(raf); renderer?.dispose(); });
}
