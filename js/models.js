import * as T from './vendor/three.js';
import { activeNotes, player } from './music.js';

const pi = Math.PI,
  v = (...a) => new T.Vector3(...a),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const bells = window.Campanile;
const gold = 0xffb442,
  navy = 0x142241,
  ink = 0x0d1427,
  ivory = 0xfff3dc,
  blue = 0x4975df;
function add(parent, o, x = 0, y = 0, z = 0) {
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
function group(p, ...xyz) {
  return add(p, new T.Group(), ...xyz);
}
function material(color, props = {}) {
  return new T.MeshStandardMaterial({ color, roughness: 0.64, ...props });
}
function lit(color) {
  return new T.MeshBasicMaterial({ color });
}
function mesh(p, geo, c, ...pos) {
  const m = add(p, new T.Mesh(geo, c.isMaterial ? c : material(c)), ...pos);
  m.castShadow = m.receiveShadow = !c.isMeshBasicMaterial;
  return m;
}
function box(p, c, x, y, z, w, h, d, r = 0) {
  return mesh(p, r ? new T.RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
}
function cyl(p, c, x, y, z, r, h, b = r, n = 32) {
  return mesh(p, new T.CylinderGeometry(r, b, h, n), c, x, y, z);
}
function ball(p, c, x, y, z, r) {
  return mesh(p, new T.SphereGeometry(r, 24, 16), c, x, y, z);
}
function ring(p, c, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, 8, 48), c, x, y, z);
}
function wire(p, c, pts, r = 0.018) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => v(...a))), 32, r, 6), c);
}
function print(p, x, y, z, w, h, paint) {
  const el = document.createElement('canvas');
  el.width = 880;
  el.height = (880 * h) / w;
  const ctx = el.getContext('2d');
  paint(ctx, el.width, el.height);
  const tex = new T.CanvasTexture(el);
  tex.colorSpace = T.SRGBColorSpace;
  return mesh(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: true }),
    x,
    y,
    z,
  );
}
function tag(p, name, x = 0, y = 0, z = 0) {
  const g = group(p, x, y, z);
  g.userData.tag = name;
  return g;
}
function desk(root) {
  const oak = 0xba6941,
    honey = 0xe6995c,
    paper = 0xffe5b2;
  const wood = material(oak),
    metal = material(0x677493, { metalness: 0.34 });
  box(root, wood, 0, 0, 0, 8, 0.35, 4.7, 0.14);
  box(root, 0x572e30, 0, -0.19, 0, 7.92, 0.13, 4.6, 0.06);
  for (let j = 0; j < 47; j++)
    box(
      root,
      [0xb76740, 0xad5b3a, 0xd07e4c][j % 3],
      Math.sin(j) * 0.4,
      0.177,
      -2.14 + j * 0.093,
      4 + Math.sin(j * 33) * 2.85,
      0.004,
      0.006,
    );
  for (const x of [-3.35, 3.35]) {
    for (const z of [-1.8, 1.8]) {
      box(root, navy, x, -1.27, z, 0.3, 2.08, 0.3, 0.04);
      box(root, gold, x, -2.32, z, 0.3, 0.22, 0.3, 0.04);
    }
    box(root, ink, x, -2.14, 0, 0.25, 0.18, 3.8, 0.05);
  }
  box(root, navy, -1.98, -0.53, 0.07, 3.5, 0.72, 3.9, 0.08);
  box(root, honey, -1.98, -0.53, 2.03, 3.36, 0.6, 0.09, 0.05);
  box(root, gold, -1.98, -0.53, 2.12, 1, 0.08, 0.09, 0.04);
  box(root, ink, 2, -0.47, -0.1, 3.24, 0.6, 4.24, 0.09);
  box(root, navy, 2, -0.48, 2.03, 3.14, 0.52, 0.12, 0.06);
  box(root, honey, 2, -0.52, 2.14, 0.78, 0.08, 0.1, 0.04);
  box(root, 0x202948, 0.28, 0.2, 0.28, 5.51, 0.055, 3.78, 0.06);
  const fans = desktop(root, metal);
  hangBelt(root);
  soda(root);
  const kb = tag(root, 'Keyboard', -0.23, 0.32, 1.12);
  box(kb, 0x8095c0, 0, 0, 0, 3.38, 0.17, 1.31, 0.08);
  box(kb, lit(0x5a98f2), 0, 0.09, 0, 3.24, 0.04, 1.2);
  for (let i = 0; i < 13; i++)
    for (let j = 0; j < 5; j++) {
      if (j === 4 && i >= 4 && i <= 8 && i !== 6) continue;
      box(
        kb,
        i === 0 || i === 12 ? gold : j === 4 || j === 0 ? blue : ivory,
        (i - 6) * 0.244,
        0.18,
        (j - 2) * 0.226,
        j === 4 && i === 6 ? 1.19 : 0.217,
        0.14,
        0.196,
        0.03,
      );
    }
  const mouse = tag(root, 'Mouse', 2.31, 0.29, 1.15);
  mouse.rotation.y = -0.15;
  ball(mouse, ivory, 0, 0.04, 0, 0.315).scale.set(1, 0.66, 1.58);
  box(mouse, navy, 0, 0.234, -0.1, 0.055, 0.045, 0.21, 0.02);
  wire(mouse, ink, [
    [0, 0.05, -0.41],
    [0.3, 0, -0.93],
    [0.05, 0, -1.48],
    [-0.59, 0.03, -1.6],
  ]);
  const stack = tag(root, 'Flashcards', -2.98, 0.235, -0.32);
  stack.rotation.y = 0.14;
  for (let i = 0; i < 7; i++)
    box(stack, i === 6 ? blue : i % 2 ? ivory : paper, 0, i * 0.056, 0, 1.26, 0.055, 0.81, 0.035).rotation.y =
      i * 0.024;
  print(stack, 0, 0.371, 0, 1.1, 0.5, (c) => {
    c.fillStyle = '#fff';
    c.font = 'bold 235px sans-serif';
    c.fillText('Cardly', 60, 275);
  }).rotation.x = -pi / 2;
  const id = tag(root, 'Cal ID', -2.49, 0.216, 1.77);
  id.rotation.y = -0.36;
  box(id, ivory, 0, 0, 0, 1.38, 0.052, 0.82, 0.055);
  print(id, 0, 0.03, 0, 1.29, 0.78, (c, w, h) => {
    c.fillStyle = '#143267';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffc55b';
    c.font = 'italic bold 260px serif';
    c.fillText('Cal', 43, 285);
    c.fillStyle = 'white';
    c.font = 'bold 68px sans-serif';
    c.fillText('CARDIN IA', 65, 415);
    c.fillRect(612, 66, 208, 244);
    c.fillStyle = '#7798c7';
    c.beginPath();
    c.arc(716, 152, 57, 0, 2 * pi);
    c.fill();
    c.fillRect(642, 221, 148, 89);
  }).rotation.x = -pi / 2;
  const tennis = tag(root, 'Tennis', 3.4, 0.52, 1.52);
  ball(tennis, 0xc3dd27, 0, 0, 0, 0.35);
  for (const d of [-1, 1]) ring(tennis, ivory, 0, 0.22 * d, 0, 0.272, 0.017).rotation.x = 1.05;
  const plant = group(root, 1.82, 0.23, -0.51);
  cyl(plant, 0xce6852, 0, 0.37, 0, 0.51, 0.78, 0.36);
  cyl(plant, 0x351d29, 0, 0.775, 0, 0.48, 0.04);
  for (let j = 0; j < 15; j++) {
    const stem = group(plant, 0, 0.74, 0);
    stem.rotation.y = 2.4 * j;
    const leaf = mesh(
      stem,
      new T.IcosahedronGeometry(0.24, 1),
      [0x238667, 0x52b075, 0x216958][j % 3],
      0.25,
      0.6 + j * 0.025,
      0,
    );
    leaf.scale.set(0.8, 2.95, 1);
    leaf.rotation.z = -0.1 - j * 0.055;
  }
  plant.scale.setScalar(0.58);
  return { tennis, fans };
}
// The jacket and sleeves are tapered, pleated tubes. Each lapel and belt
// end follows its own curved center line with stitching along both edges.
function hangBelt(root) {
  const rig = tag(root, 'Black belt', -3.32, 0.16, -2.16);
  box(rig, 0x392936, 0, 1.92, 0, 2.35, 3.9, 0.16, 0.05);
  for (let n = -6; n <= 6; n++)
    box(rig, n % 2 ? 0x915239 : 0xb26f49, n * 0.179, 1.93, 0.1, 0.156, 3.84, 0.08, 0.015);
  box(rig, ink, 0, 3.93, 0.21, 2.43, 0.12, 0.73, 0.045);
  box(rig, lit(0xffd389), 0, 3.86, 0.38, 2.19, 0.04, 0.24);
  add(rig, new T.PointLight(0xffcf90, 0.96, 3.3), 0, 3.61, 1);
  cyl(rig, 0xc78c50, 0, 3.57, 0.34, 0.084, 0.41).rotation.x = pi / 2;
  cyl(rig, gold, 0, 3.57, 0.546, 0.066, 0.017).rotation.x = pi / 2;
  wire(
    rig,
    0xf4ba6a,
    [
      [-0.11, 3.59, 0.42],
      [0, 3.7, 0.42],
      [0.11, 3.62, 0.42],
      [0, 3.42, 0.42],
      [0, 3.25, 0.42],
    ],
    0.025,
  );
  wire(
    rig,
    0xb27b46,
    [
      [-0.68, 3.07, 0.41],
      [0, 3.29, 0.41],
      [0.68, 3.07, 0.41],
    ],
    0.054,
  );
  const gi = material(0xf6f4eb, { roughness: 0.95, side: T.DoubleSide });
  const lapel = material(0xfffdf8, { side: T.DoubleSide });
  const cotton = material(0x0d0e14, { roughness: 0.96, side: T.DoubleSide });
  function panel(profiles) {
    const pts = [],
      tri = [],
      sides = 48;
    for (const [i, [x, y, w, d, fold]] of profiles.entries()) {
      for (let j = 0; j <= sides; j++) {
        const a = (j * 2 * pi) / sides;
        pts.push(
          x + Math.cos(a) * w,
          y + Math.sin(a * 3) * fold * 0.35,
          0.415 + Math.sin(a) * (d + fold * Math.cos(a * 8 + i * 0.32)),
        );
        if (i && j) {
          const k = i * (sides + 1) + j;
          tri.push(k - sides - 2, k - 1, k, k - sides - 2, k, k - sides - 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    mesh(rig, geo, gi);
  }
  panel([
    [0, 3.28, 0.27, 0.089, 0],
    [0, 3.13, 0.65, 0.17, 0.012],
    [0, 2.93, 0.646, 0.18, 0.02],
    [0, 2.45, 0.55, 0.185, 0.025],
    [0, 2.14, 0.503, 0.145, 0.01],
    [0, 1.93, 0.575, 0.175, 0.035],
    [0, 1.56, 0.72, 0.195, 0.044],
    [0, 1.34, 0.76, 0.193, 0.037],
    [0, 1.289, 0.754, 0.174, 0.034],
  ]);
  for (const side of [-1, 1]) {
    panel([
      [0.46 * side, 3.185, 0.085, 0.086, 0],
      [0.615 * side, 3.095, 0.18, 0.14, 0.016],
      [0.759 * side, 2.92, 0.227, 0.153, 0.025],
      [0.892 * side, 2.55, 0.202, 0.148, 0.024],
      [0.962 * side, 2.24, 0.183, 0.167, 0.015],
      [0.98 * side, 2.17, 0.18, 0.162, 0.017],
    ]);
    panel([
      [0.262 * side, 1.58, 0.304, 0.125, 0.026],
      [0.29 * side, 1.02, 0.275, 0.132, 0.023],
      [0.33 * side, 0.33, 0.282, 0.127, 0.018],
      [0.332 * side, 0.251, 0.28, 0.129, 0.007],
    ]);
    wire(
      rig,
      0xd5c9be,
      [
        [0.793 * side, 2.25, 0.44],
        [0.968 * side, 2.24, 0.586],
        [1.147 * side, 2.25, 0.42],
      ],
      0.009,
    );
  }
  function ribbon(points, w, mat, twist = 0) {
    const curve = new T.CatmullRomCurve3(points.map((a) => v(...a)));
    const coords = [],
      uv = [],
      indices = [],
      seams = [[], []],
      slices = 54;
    for (let i = 0; i <= slices; i++) {
      const t = i / slices,
        center = curve.getPointAt(t),
        tangent = curve.getTangentAt(t);
      const axis = v(-tangent.y, tangent.x, 0)
        .normalize()
        .applyAxisAngle(tangent, twist * Math.sin(t * pi));
      for (let m = 0; m < 2; m++) {
        const sign = m ? 1 : -1;
        coords.push(
          ...center
            .clone()
            .addScaledVector(axis, (sign * w) / 2)
            .toArray(),
        );
        uv.push(m, 1 - t);
        if (i % 3 === 0)
          seams[m].push(
            center
              .clone()
              .addScaledVector(axis, sign * w * 0.42)
              .toArray(),
          );
      }
      if (i) {
        const k = i * 2;
        indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mesh(rig, geo, mat);
    seams.forEach((a) => wire(rig, mat === lapel ? 0xccc2b4 : 0x39383e, a, 0.006));
  }
  ribbon(
    [
      [-0.208, 3.28, 0.524],
      [-0.165, 3.075, 0.613],
      [0.116, 2.582, 0.66],
      [0.302, 2.21, 0.6],
    ],
    0.14,
    lapel,
  );
  ribbon(
    [
      [0.205, 3.28, 0.53],
      [0.15, 3.059, 0.646],
      [-0.185, 2.471, 0.652],
      [-0.305, 2.009, 0.642],
      [-0.42, 1.32, 0.653],
    ],
    0.15,
    lapel,
  );
  ribbon(
    [
      [-0.53, 2.248, 0.395],
      [-0.491, 2.231, 0.589],
      [-0.27, 2.182, 0.744],
      [0, 2.153, 0.752],
      [0.32, 2.195, 0.723],
      [0.51, 2.245, 0.565],
      [0.53, 2.248, 0.39],
    ],
    0.224,
    cotton,
  );
  ribbon(
    [
      [-0.021, 2.17, 0.717],
      [-0.232, 1.942, 0.78],
      [-0.355, 1.552, 0.79],
      [-0.449, 1.06, 0.837],
    ],
    0.219,
    cotton,
    0.12,
  );
  // Gold katakana, set vertically so the long vowel mark runs down the obi.
  const label = document.createElement('canvas');
  label.width = 140;
  label.height = 860;
  const c = label.getContext('2d');
  c.fillStyle = '#090a0f';
  c.fillRect(0, 0, 140, 860);
  c.fillStyle = '#20212b';
  for (let y = 0; y < 860; y += 7) for (let x = 0; x < 140; x += 7) c.fillRect(x + (y % 2) * 3, y, 3, 4);
  const glyphs = [
    'M12 33 L84 30 Q81 83 70 89 L55 83 M47 10 Q44 69 14 89',
    'M51 12 L50 89',
    'M22 18L63 16 M8 43L85 39 M52 43Q52 76 24 90 M73 8L81 20 M87 5L95 17',
    'M77 29Q57 56 22 66 M55 51L55 92',
    'M14 20L39 39 M15 82Q62 78 88 21',
    'M50 49L50 52',
    'M79 10Q56 45 11 61 M54 39L54 91',
    'M9 20L91 16Q83 34 61 47 M49 38Q47 75 21 90',
  ];
  c.strokeStyle = '#ffca51';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  glyphs.forEach((path, i) => {
    c.save();
    c.translate(23, 115 + i * 90);
    c.scale(0.94, 0.857);
    c.lineWidth = i === 5 ? 17 : 8;
    c.stroke(new Path2D(path));
    c.restore();
  });
  const texture = new T.CanvasTexture(label);
  texture.colorSpace = T.SRGBColorSpace;
  ribbon(
    [
      [0.028, 2.135, 0.75],
      [0.198, 1.98, 0.808],
      [0.316, 1.64, 0.843],
      [0.5, 0.89, 0.889],
    ],
    0.245,
    new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }),
    -0.077,
  );
  box(rig, cotton, 0, 2.159, 0.764, 0.331, 0.241, 0.176, 0.061).rotation.z = -0.17;
  box(rig, cotton, 0, 2.158, 0.792, 0.191, 0.302, 0.218, 0.065).rotation.z = 0.41;
  return rig;
}

function desktop(root, metal) {
  const pc = tag(root, 'Desktop PC', -0.21, 0.23, -1.24);
  box(pc, metal, 0, 0.05, 0.05, 1.62, 0.1, 0.89, 0.05);
  box(pc, ink, 0, 0.66, 0, 0.29, 1.23, 0.2, 0.07);
  const monitor = group(pc, 0, 1.83, 0.13);
  monitor.rotation.x = -0.11;
  box(monitor, 0x0b1020, 0, 0, 0, 4.06, 2.4, 0.17, 0.068);
  box(monitor, metal, 0, -1.141, 0.047, 3.98, 0.08, 0.085, 0.024);
  box(monitor, lit(0x26ffca), 1.82, -1.141, 0.096, 0.072, 0.023, 0.011);
  print(monitor, 0, 0.036, 0.087, 3.9, 2.14, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    for (const [t, color] of [
      [0, '#081335'],
      [0.52, '#254990'],
      [0.79, '#fc9a68'],
      [1, '#102044'],
    ])
      sky.addColorStop(t, color);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#b1cbff';
    for (let j = 0; j < 115; j++) c.fillRect((j * 271) % w, (j * 49) % 295, 2, 2);
    c.fillStyle = '#ffbf2f';
    c.font = 'italic bold 208px Georgia, serif';
    c.textAlign = 'center';
    c.fillText('Cal', 440, 269);
    c.font = '24px monospace';
    c.fillStyle = '#fff';
    c.fillText('C A R D I N   /   C S   2 0 3 0', 440, 327);
    for (let j = 0; j < 3; j++) {
      c.fillStyle = ['#574675', '#232757', '#111832'][j];
      for (let x = 0; x < w; x += 3) {
        const y =
          370 + j * 34 + Math.sin(x * 0.013 + j * 2) * 19 + 12 * Math.sin(x * 0.024 + j) + Math.cos(x) * 6;
        c.fillRect(x, y, 4, h - y);
      }
    }
    c.fillRect(746, 208, 28, 237);
    c.beginPath();
    c.moveTo(742, 208);
    c.lineTo(760, 145);
    c.lineTo(778, 208);
    c.fill();
    c.fillStyle = '#ffc96e';
    for (let i = 0; i < 3; i++) c.fillRect(750 + i * 8, 215, 4, 24);
    c.beginPath();
    c.arc(760, 260, 8, 0, 2 * pi);
    c.fill();
  });
  add(pc, new T.PointLight(0x446dff, 3, 3), 0, 1.24, 0.48);
  const tower = group(pc, 3.25, 0, -0.03);
  for (const x of [-0.43, 0.43])
    for (const z of [-0.78, 0.78]) box(tower, ink, x, 0.04, z, 0.2, 0.18, 0.19, 0.02);
  box(tower, 0x1b243d, 0, 1.53, 0, 1.42, 2.82, 2.02, 0.1);
  const frame = material(0x212e49, { metalness: 0.42, roughness: 0.4 });
  box(tower, ink, 0, 1.51, 1.015, 1.28, 2.66, 0.055, 0.08);
  function fan(p, y, r, hue) {
    const rotor = group(p, 0, y, 0);
    cyl(rotor, ink, 0, 0, 0.018, r, 0.038, r, 48).rotation.x = pi / 2;
    ring(rotor, lit(hue), 0, 0, 0.07, r * 0.91, 0.029);
    ring(rotor, lit(0xb4eaff), 0, 0, 0.08, r * 0.815, 0.009);
    for (let j = 0; j < 9; j++) {
      const blade = group(rotor);
      blade.rotation.z = (j * 2 * pi) / 9;
      box(blade, 0x324a80, r * 0.46, 0, 0.06, r * 0.6, r * 0.24, 0.04, 0.026).rotation.z = 0.42;
    }
    cyl(rotor, lit(hue), 0, 0, 0.095, r * 0.24, 0.036).rotation.x = pi / 2;
    return rotor;
  }
  const front = group(tower, 0, 0, 1.05);
  const fans = [fan(front, 0.814, 0.524, 0x44dfff), fan(front, 1.965, 0.524, 0xae82ff)];
  box(front, frame, 0, 2.69, 0.017, 1.21, 0.248, 0.04, 0.016);
  ring(front, lit(0x8bedff), 0.391, 2.695, 0.046, 0.065, 0.015);
  for (let x of [-0.44, -0.21]) box(front, ink, x, 2.693, 0.046, 0.139, 0.066, 0.02);
  for (let j = 0; j < 8; j++) box(tower, ink, 0.14 * j - 0.5, 2.947, -0.11, 0.065, 0.015, 1.35, 0.006);
  const side = group(tower, 0.72, 1.52, 0);
  side.rotation.y = pi / 2;
  box(side, ink, 0, 0, 0, 1.85, 2.56, 0.04, 0.02);
  for (let j = 0; j < 3; j++)
    box(side, lit([0x29d5ff, 0x797bfc, 0xb267f5][j]), 0.38 + j * 0.137, 0.521, 0.026, 0.059, 0.852, 0.048);
  box(side, frame, 0, -0.197, 0.065, 1.63, 0.333, 0.088, 0.04);
  box(side, lit(0x7fb4ff), 0, -0.053, 0.114, 1.59, 0.034, 0.013);
  fans.push(fan(group(side, -0.37, 0, 0.02), 0.565, 0.393, 0x757cff));
  box(side, frame, 0, -0.958, 0.024, 1.8, 0.52, 0.05, 0.015);
  wire(
    side,
    0x384672,
    [
      [0.29, -0.24, 0.17],
      [0.38, -0.57, 0.16],
      [0.06, -0.88, 0.11],
    ],
    0.053,
  );
  box(
    side,
    material(0x9aceff, { transparent: true, opacity: 0.12, depthWrite: false }),
    0,
    0,
    0.208,
    1.85,
    2.58,
    0.026,
  );
  add(tower, new T.PointLight(0x7e72ff, 1.2, 2), 0, 1.15, 1.27);
  return fans;
}

function soda(root) {
  const can = tag(root, 'Pepsi', -3.21, 0.18, 0.92);
  can.rotation.y = 0.6;
  const aluminum = material(0xc2d0e2, { metalness: 0.32, roughness: 0.23 });
  const radius = 0.365;
  const art = document.createElement('canvas');
  art.width = 1024;
  art.height = 512;
  const c = art.getContext('2d');
  const grad = c.createLinearGradient(0, 0, 1024, 0);
  for (let k = 0; k < 2; k++)
    for (const [x, a] of [
      [0, '#011947'],
      [0.24, '#0345c0'],
      [0.34, '#4689fc'],
      [0.55, '#044ad7'],
      [0.83, '#002a99'],
      [1, '#011947'],
    ])
      grad.addColorStop((k + x) / 2, a);
  c.fillStyle = grad;
  c.fillRect(0, 0, 1024, 512);
  for (const x of [0, 512, 1024]) {
    c.save();
    c.translate(x, 253);
    c.scale(1.16, 1);
    c.beginPath();
    c.arc(0, 0, 142, 0, 2 * pi);
    c.fillStyle = '#fdfdfc';
    c.fill();
    c.lineWidth = 11;
    c.strokeStyle = '#081226';
    c.stroke();
    c.clip();
    c.fillStyle = '#ef122e';
    c.beginPath();
    c.moveTo(-164, -54);
    c.bezierCurveTo(-58, -114, 51, -10, 154, -71);
    c.lineTo(159, -154);
    c.lineTo(-159, -154);
    c.fill();
    c.fillStyle = '#0644c8';
    c.beginPath();
    c.moveTo(-150, 66);
    c.bezierCurveTo(-47, 101, 56, 8, 157, 58);
    c.lineTo(159, 160);
    c.lineTo(-159, 160);
    c.fill();
    c.font = '1000 75px Arial,sans-serif';
    c.fillStyle = '#090d1d';
    c.textAlign = 'center';
    c.fillText('PEPSI', 0, 24, 259);
    c.restore();
  }
  const wrap = new T.CanvasTexture(art);
  wrap.colorSpace = T.SRGBColorSpace;
  const paint = material(0xffffff, {
    map: wrap,
    metalness: 0.11,
    roughness: 0.25,
    emissive: 0xffffff,
    emissiveMap: wrap,
    emissiveIntensity: 0.23,
  });
  const body = cyl(can, paint, 0, 0.677, 0, radius, 1.121, radius, 64);
  body.rotation.y = pi;
  const bluePaint = material(0x093ea5, { metalness: 0.17, roughness: 0.29 });
  cyl(can, bluePaint, 0, 1.284, 0, 0.301, 0.1, radius);
  cyl(can, bluePaint, 0, 0.079, 0, radius, 0.084, 0.304);
  cyl(can, aluminum, 0, 1.342, 0, 0.302, 0.035);
  for (const y of [0.038, 1.361]) ring(can, aluminum, 0, y, 0, 0.301, 0.024).rotation.x = pi / 2;
  cyl(can, 0x617086, 0, 1.361, 0.112, 0.083, 0.008).scale.z = 1.31;
  const tab = ring(can, aluminum, 0, 1.383, -0.062, 0.066, 0.023);
  tab.rotation.x = pi / 2;
  tab.scale.y = 1.51;
  cyl(can, aluminum, 0, 1.385, 0, 0.04, 0.02);
  const bead = material(0xadd8ff, { transparent: true, opacity: 0.55, roughness: 0.12 });
  for (let i = 0; i < 39; i++) {
    const a = i * 2.4,
      y = 0.198 + ((i * 73) % 100) / 100;
    if (Math.cos(a) > 0.58 && y > 0.35 && y < 1) continue;
    mesh(
      can,
      new T.IcosahedronGeometry(0.008 + (i % 4) * 0.003, 1),
      bead,
      radius * Math.sin(a),
      y,
      radius * Math.cos(a),
    );
  }
}

function tower(root) {
  let seed = 301;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = group(root, 0, 0, 0),
    stone = 0xffedd2,
    limestone = 0xd4bb98,
    copper = 0x55798b;
  const glass = material(0x192b44, { emissive: 0xff8b27 }),
    bronze = material(0xb67c36, { metalness: 0.23 });
  for (const [r, y, h, c] of [
    [4.48, -0.47, 0.38, ink],
    [4.63, -0.21, 0.16, gold],
    [4.68, -0.065, 0.21, 0x394567],
    [4.54, 0.08, 0.18, 0x437467],
  ])
    cyl(base, c, 0, y, 0, r, h, r, 48);
  for (let i = 0; i < 4; i++) {
    const avenue = group(base);
    avenue.rotation.y = (pi / 2) * i;
    box(avenue, 0xeac29a, 0, 0.18, 2.65, 1.02, 0.045, 3.63);
    for (let j = 0; j < 6; j++) {
      const angle = 0.27 + j * 0.206,
        radius = 3 + rand() * 1.3,
        h = 0.56 + rand() * 1.93;
      const tree = group(avenue, Math.cos(angle) * radius, 0.18, Math.sin(angle) * radius);
      cyl(tree, 0x61443e, 0, h * 0.22, 0, 0.075, h * 0.5);
      for (let k = 0; k < 3; k++)
        cyl(
          tree,
          [0x105055, 0x187464, 0x398769][k],
          0,
          h * (0.49 + k * 0.2),
          0,
          0.015,
          h * 0.66,
          h * (0.234 - 0.044 * k),
          8,
        );
    }
    for (let x of [-0.68, 0.68]) {
      cyl(avenue, ink, x, 0.57, 3.73, 0.036, 0.8);
      ball(avenue, lit(0xffda91), x, 1.01, 3.73, 0.109);
    }
  }
  for (let i = 0; i < 5; i++)
    box(base, i % 2 ? limestone : stone, 0, 0.23 + i * 0.127, 0, 3.43 - i * 0.214, 0.14, 3.43 - i * 0.214);
  box(base, stone, 0, 4.94, 0, 2.19, 8.29, 2.19);
  const hands = [];
  for (let side = 0; side < 4; side++) {
    const f = group(base);
    f.rotation.y = (side * pi) / 2;
    for (const x of [-0.967, 0.967]) box(f, limestone, x, 4.91, 1.095, 0.234, 8.18, 0.097);
    for (const x of [-0.705, 0.705]) box(f, stone, x, 4.91, 1.095, 0.068, 8.18, 0.05);
    for (let y = 0; y < 7; y++) {
      box(f, glass, 0, 2.38 + y * 0.865, 1.103, 0.146, 0.353, 0.032);
      box(f, limestone, 0, 2.18 + y * 0.865, 1.116, 0.23, 0.045, 0.082);
    }
    box(f, ink, 0, 1.22, 1.12, 0.58, 0.98, 0.08);
    cyl(f, ink, 0, 1.695, 1.122, 0.29, 0.075).rotation.x = pi / 2;
    for (let j = -1; j <= 1; j++) box(f, bronze, 0.174 * j, 1.29, 1.18, 0.035, 0.96, 0.027);
    const face = group(f, 0, 8.15, 1.124);
    cyl(face, 0xffefd0, 0, 0, 0.02, 0.619, 0.057).rotation.x = pi / 2;
    ring(face, ink, 0, 0, 0.065, 0.62, 0.034);
    ring(face, bronze, 0, 0, 0.069, 0.565, 0.012);
    for (let i = 0; i < 12; i++) {
      const tick = group(face);
      tick.rotation.z = (i * pi) / 6;
      box(tick, ink, 0, 0.492, 0.07, 0.04, 0.15, 0.03);
    }
    const hour = group(face),
      minute = group(face);
    box(hour, ink, 0, 0.15, 0.106, 0.063, 0.36, 0.03);
    box(minute, ink, 0, 0.205, 0.136, 0.043, 0.5, 0.03);
    ball(face, bronze, 0, 0, 0.17, 0.062);
    hands.push([hour, minute]);
  }
  for (const y of [0.94, 6.97, 7.17, 8.99, 9.21]) box(base, limestone, 0, y, 0, 2.4, 0.113, 2.4);
  box(base, stone, 0, 9.12, 0, 2.58, 0.13, 2.58);
  const cage = group(root),
    roof = group(root),
    rows = [],
    chimes = [],
    halos = [];
  for (let i = 0; i < 4; i++) {
    const f = group(cage);
    f.rotation.y = (i * pi) / 2;
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.709;
      box(f, stone, x, 10.31, 1.084, 0.162, 2.19, 0.167);
      for (let y of [9.44, 10.91]) box(f, limestone, x, y, 1.084, 0.218, 0.139, 0.24);
      if (j === 3) continue;
      const arch = new T.Shape();
      arch.moveTo(0, 0);
      arch.quadraticCurveTo(0.355, 0.655, 0.709, 0);
      arch.lineTo(0.709, 0.49);
      arch.lineTo(0, 0.49);
      mesh(f, new T.ExtrudeGeometry(arch, { depth: 0.16, bevelEnabled: false }), stone, x, 10.93, 1.01);
    }
    for (let j = -6; j <= 6; j++) box(f, stone, j * 0.17, 9.475, 1.117, 0.057, 0.438, 0.054);
    box(f, stone, 0, 9.696, 1.117, 2.34, 0.063, 0.112);
    const g = group(roof);
    g.rotation.y = f.rotation.y;
    for (const x of [-1.09, 0, 1.09]) {
      let h = x ? 0.86 : 0.54;
      box(g, stone, x, 11.69, 1.09, 0.182, 0.57, 0.182);
      cyl(g, stone, x, 11.93 + h / 2, 1.09, 0, h, 0.155, 4);
    }
    wire(
      g,
      limestone,
      [
        [1.077, 11.66, 1.077],
        [0.55, 12.98, 0.55],
        [0, 14.35, 0],
      ],
      0.045,
    );
  }
  for (const [y, w, c] of [
    [11.38, 2.57, limestone],
    [11.5, 2.39, ivory],
    [11.61, 2.48, stone],
  ])
    box(roof, c, 0, y, 0, w, 0.14, w);
  cyl(roof, copper, 0, 13, 0, 0, 2.77, 1.551, 4).rotation.y = pi / 4;
  cyl(roof, bronze, 0, 14.61, 0, 0.023, 0.64);
  ball(roof, lit(gold), 0, 14.4, 0, 0.112);
  const geo = new T.LatheGeometry(
    [
      [0.04, 1.42],
      [0.5, 1.28],
      [0.57, 0.92],
      [0.67, 0.41],
      [0.99, 0.12],
      [1, 0],
      [0.84, 0.024],
      [0.56, 0.5],
      [0.44, 1.16],
      [0.04, 1.22],
    ].map((a) => new T.Vector2(...a)),
    22,
  );
  for (let i = 0; i < 5; i++) {
    const row = group(root, 0, 9.37 + i * 0.372, 0);
    rows.push(row);
    const count = i === 0 ? 9 : 13;
    cyl(row, ink, 0, 0.278, 0, 0.984, 0.041);
    const halo = ring(row, lit(0xffc95c), 0, 0.28, 0, 1.012, 0.017);
    halo.rotation.x = pi / 2;
    halo.visible = false;
    halos.push(halo);
    ring(row, bronze, 0, 0.286, 0, 0.983, 0.006).rotation.x = pi / 2;
    for (let j = 0; j < count; j++) {
      const a = (j * 2 * pi) / count,
        b = tag(row, 'Bell ' + (chimes.length + 1), Math.sin(a) * 0.786, 0.225, Math.cos(a) * 0.786);
      const r = 0.203 - i * 0.019,
        body = mesh(
          b,
          geo,
          material(0xf3aa46, { metalness: 0.22, emissive: 0xffbe49, emissiveIntensity: 0 }),
          0,
          -r * 1.34,
          0,
        );
      body.scale.setScalar(r);
      cyl(b, bronze, 0, 0.018, 0, 0.034, 0.07, 0.047, 12);
      ball(b, bronze, 0, -r * 1.32, 0, r * 0.221);
      chimes.push(body);
    }
  }
  return { glass, roof, cage, hands, rows, chimes, halos };
}

// Painted layers beyond the model. Pan the horizon with the observer.
function backdrop(canvas, sky, pan, view, desk) {
  const c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height,
    p = sky.colors,
    night = p.stars > 0.4;
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = c.createLinearGradient(0, 0, 0, h);
  (desk ? ['#101730', '#262342', '#131831', '#080b18'] : [p.sky1, p.sky2, p.sky3, p.water2]).forEach((a, i) =>
    g.addColorStop([0, 0.36, 0.68, 1][i], a),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  function haze(x, y, r, color) {
    const soft = c.createRadialGradient(x, y, 1, x, y, r);
    soft.addColorStop(0, color);
    soft.addColorStop(1, 'transparent');
    c.fillStyle = soft;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function circle(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * pi);
    c.fill();
  }
  if (desk) {
    haze(w * 0.72, h * 0.4, w * 0.57, '#315ded66');
    haze(w * 0.24, h * 0.4, w * 0.4, '#ec833753');
  }
  if (desk || night) for (let j = 0; j < w / 3; j++) circle(rand() * w, rand() * h, rand() * 1.45, '#fff9');
  if (desk) return;
  const line = h * 0.65,
    sx = w * 0.27 + pan * 0.24,
    sy = line - Math.min(h * 0.47, h * (night ? 0.4 : 0.115 + sky.sun.alt * 0.011));
  haze(sx, sy, h * 0.6, night ? '#a2baff77' : '#fff4b5cd');
  circle(sx, sy, h * 0.067, night ? '#f1f6ff' : '#fffbd9');
  for (let layer = 0; layer < 3; layer++) {
    c.fillStyle = [p.far, p.far2, p.mid][layer];
    c.beginPath();
    c.moveTo(0, line);
    for (let i = 0; i <= w + 5; i += 5) {
      const x = i + pan * 0.32;
      c.lineTo(
        i,
        line -
          h *
            (0.093 -
              layer * 0.028 +
              Math.sin(x * 0.009 + layer * 15) * 0.025 +
              Math.sin(x * 0.021 + layer) * 0.017 +
              rand() * 0.009),
      );
    }
    c.lineTo(w, line);
    c.fill();
  }
  const water = c.createLinearGradient(0, line, 0, h);
  water.addColorStop(0, p.water1);
  water.addColorStop(1, p.water2);
  c.fillStyle = water;
  c.fillRect(0, line, w, h - line);
  for (let j = 0; j < 700; j++) {
    const y = rand() * h * 0.35,
      x = rand() * w;
    c.fillStyle = Math.abs(x - sx) < y * 0.5 + rand() * 70 ? '#ffeab266' : '#ffffff1a';
    c.fillRect(x, line + y, rand() * 34 + 2, 1 + rand() * 2);
  }
  c.save();
  c.translate(w * 0.5 + pan, line);
  const scale = Math.min(w / 1050, h / 590);
  c.scale(scale, scale);
  for (let j = 0; j < 173; j++) {
    const x = rand() * 515 - 572,
      high = rand() ** 3 * 91 + 9;
    c.fillStyle = p.shore;
    c.fillRect(x, 8 - high, 16, high);
    for (let k = 0; k < high - 12; k += 6) {
      c.fillStyle = rand() < p.lights * 0.68 ? '#ffe590' : '#8393a35e';
      c.fillRect(x + 3, 12 - high + k, 3, 3);
    }
  }
  c.beginPath();
  c.moveTo(-298, 7);
  c.lineTo(-282, -134);
  c.lineTo(-264, 7);
  c.fillStyle = p.shore;
  c.fill();
  c.fillStyle = night ? '#bc5945' : '#bd4631';
  for (let x of [45, 355]) {
    c.fillStyle = night ? '#bc5945' : '#bd4631';
    for (let j of [-6, 6]) c.fillRect(x + j, -122, 5, 146);
    for (let j = 0; j < 6; j++) c.fillRect(x - 6, -116 + j * 22, 14, 5);
    circle(x + 2, -125, 2, '#ffe7a2');
  }
  c.fillStyle = night ? '#bc5945' : '#bd4631';
  c.fillRect(-150, -19, 850, 5);
  for (let i = -310; i < 620; i += 0.6) {
    let y = -33 - 81 * (((i + 310) % 310) / 155 - 1) ** 2;
    c.fillStyle = night ? '#ffbb77' : '#b94432';
    c.fillRect(i + 47, y, 1.5, 2);
    if (Math.floor((i + 310) * 5) % 50 < 3) {
      c.fillRect(i + 47, y, 0.85, -19 - y);
      circle(i + 47, -20, 1.6, night ? '#ffe5a3' : '#ffdb9f');
    }
  }
  c.restore();
  for (let layer = 0; layer < 2; layer++)
    for (let i = 0; i < w; i += 9) {
      const y =
        line +
        h * (0.105 + 0.084 * layer + 0.07 * Math.cos(i * 0.009 + layer + pan * 0.004) + rand() * 0.033);
      c.fillStyle = layer ? p.tree : p.shore;
      c.fillRect(i, y, 11, h);
      if (rand() < p.lights) circle(i + 3, y + 4, 1.5, '#ffcd8b');
    }
  if (view) {
    c.fillStyle = '#10162a';
    c.fillRect(0, h * 0.91, w, h * 0.09);
    for (let x = 0; x < w; x += w / 13) c.fillRect(x, h * 0.81, 12, h * 0.11);
    c.fillRect(0, h * 0.8, w, 13);
  }
}

export function models(ctx) {
  const { el, signal, open, earn, key, inline } = ctx,
    isDesk = key === 'desk';
  const modes = isDesk ? ['Desk', 'Overhead', 'Black belt'] : ['3D Tower', '61 bells', 'Bay view'];
  const beltNote = 'Cardin Ia · カーディン・イア';
  const beltLabel = 'Black belt tied around a white karate gi with Cardin Ia in gold katakana';
  const names = ['Desktop PC', 'Cal ID', 'Keyboard', 'Mouse', 'Flashcards', 'Pepsi', 'Black belt', 'Tennis'];
  el.innerHTML = `<div class="scene-layout ${isDesk ? 'desk' : 'tower'}"><div class="viewport">
 <canvas class="land"></canvas><div class="clouds"></div><canvas class="world" aria-label="Drag to rotate the 3D model"></canvas>
 <div class="modes">${modes.map((m, i) => `<button aria-pressed="${!i}">${m}</button>`).join('')}</div>
 <div class="zoom"><button aria-label="Rotate left">↶</button><button aria-label="Rotate right">↷</button><button aria-label="Zoom in">＋</button><button aria-label="Zoom out">−</button><button aria-label="Reset camera">⟲</button></div>
 <span class="tooltip"></span></div>
 ${isDesk ? `<aside><h3>Off the <em>clock</em></h3><p class="tip" role="status">Turn the desk and pick an object. Try the mouse for a secret.</p><div class="objects">${names.map((n) => `<button>${n}</button>`).join('')}</div></aside>` : inline ? '<span class="tip sr-only" role="status"></span>' : `<aside><div class="studio-time"><b></b><button>Now</button><input aria-label="Berkeley time" type="range" min="0" max="1439" step="5"></div><p class="tip">Drag to rotate. Open the belfry to see each note light up.</p><div class="player"></div></aside>`}</div>`;
  const $ = (q) => el.querySelector(q),
    view = $('.viewport'),
    canvas = $('.world'),
    land = $('.land'),
    tip = $('.tip');
  let bounce = -9,
    focusX = 0,
    focusZ = 0,
    mode = 0,
    explode = 0,
    pan = 0,
    goal = 0,
    zoom = 1,
    tilt = 0,
    yaw = 0,
    wide = 0,
    prior = '',
    last = 0,
    raf,
    dirty = true;
  let cameraY = isDesk ? 0.835 : 6.45,
    distance = 1,
    baseAngle = isDesk ? 0.39 : 0.6,
    angle = baseAngle,
    lift = isDesk ? 0.425 : 0.18;
  function action(n) {
    if (!n) return;
    if (n.startsWith('Bell ')) {
      const i = +n.slice(5) - 1;
      bells.key(36 + i);
      flash[i] = performance.now();
      tip.textContent = n + '  ·  ' + Math.round(440 * 2 ** ((i + 36 - 69) / 12)) + ' Hz';
      dirty = true;
      return;
    }
    if (n === 'Black belt' && mode !== 2 && renderer) return buttons[2].click();
    const targets = {
      'Desktop PC': '#work',
      'Cal ID': '#education',
      Flashcards: '#project-cardly',
      'Black belt': '.lead-card__title',
    };
    if (n === 'Mouse') return open('ace');
    if (n === 'Keyboard') return open('typing');
    if (n === 'Tennis') {
      bounce = performance.now();
      tip.textContent = 'Tennis break. Tap again for another bounce.';
      dirty = true;
    }
    if (n === 'Pepsi')
      tip.textContent = [
        'I taught karate as a black belt instructor.',
        'Cardly started with my own AP study sets.',
        'I play Sentinel on UC Berkeley’s competitive Valorant team.',
      ][Math.floor(Math.random() * 3)];
    if (targets[n]) {
      document.querySelector('#studio').close();
      if (n === 'Flashcards') document.querySelector('[data-go="0"]').click();
      const dest =
        n === 'Black belt'
          ? [...document.querySelectorAll('.lead-card__title')].find((e) => e.textContent.includes('Karate'))
              .parentElement
          : document.querySelector(targets[n]);
      setTimeout(() => dest.scrollIntoView({ block: 'center' }), 60);
    }
  }
  const objects = [...el.querySelectorAll('.objects button')];
  const beltButton = objects[names.indexOf('Black belt')];
  objects.forEach((b, i) => (b.onclick = () => action(names[i])));
  if (!isDesk && !inline) {
    player($('.player'), signal, true);
    const slider = $('.studio-time input');
    slider.oninput = () => {
      bells.sky(+slider.value);
      dirty = true;
    };
    $('.studio-time button').onclick = () => {
      bells.now();
      dirty = true;
    };
  }
  const flash = [];
  document.dispatchEvent(new Event('studio:weather'));
  let renderer;
  try {
    if (!canvas.getContext('webgl2', { antialias: true, alpha: true })) throw Error();
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    if (inline) return turntable(el);
    view.innerHTML = `<img src="assets/studio/${key}.webp" alt="Rendered ${key}">`;
    if (!isDesk) {
      $('.studio-time').hidden = true;
    }
    tip.textContent = '3D requires WebGL 2. Showing the still render.';
    if (isDesk) {
      const image = view.querySelector('img');
      const toggle = () => {
        mode = mode === 2 ? 0 : 2;
        image.src = mode ? 'assets/studio/belt.webp' : 'assets/studio/desk.webp';
        image.alt = mode ? beltLabel : 'Desk with desktop PC, Pepsi and karate gi';
        tip.textContent = mode ? beltNote : 'Pick an object below. Try the mouse for a secret.';
        beltButton.textContent = mode ? 'Back to desk' : 'Black belt';
      };
      beltButton.onclick = toggle;
      if (ctx.face === 'belt') toggle();
    }
    return;
  }
  // Static scenes need a new shadow map only when the sun or objects move.
  renderer.shadowMap.autoUpdate = false;
  let shadowKey = '';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.08, 105),
    root = group(scene);
  const skyLight = add(scene, new T.HemisphereLight(0xfff0e5, 0x7685b4, 1.5));
  const sun = add(scene, new T.DirectionalLight(0xffd9ba, 2.2), -6, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, bottom: -10, top: 10, far: 55 });
  sun.target = add(scene, new T.Group(), 0, isDesk ? 0 : 6, 0);
  add(scene, new T.DirectionalLight(0x81aaff, 2.2), 3, 5, -6);
  const model = isDesk ? desk(root) : tower(root);
  // Instance repeated parts within a rigid parent. Picking still resolves to
  // its enclosing object (a keyboard, for example).
  const parents = [];
  root.traverse((o) => {
    if (o.children.length >= 5) parents.push(o);
  });
  for (const parent of parents) {
    const batches = new Map();
    for (const part of parent.children) {
      if (!part.isMesh || part.material.map || part.children.length || part.material === model.glass)
        continue;
      const g = part.geometry,
        m = part.material;
      if (!['BoxGeometry', 'CylinderGeometry', 'SphereGeometry', 'RoundedBoxGeometry'].includes(g.type))
        continue;
      const id = JSON.stringify([g.type, g.parameters, m.type, m.color.getHex(), m.metalness]);
      if (!batches.has(id)) batches.set(id, []);
      batches.get(id).push(part);
    }
    for (const parts of batches.values()) {
      if (parts.length < 4) continue;
      const m = parts[0],
        batch = new T.InstancedMesh(m.geometry, m.material, parts.length);
      batch.castShadow = m.castShadow;
      batch.receiveShadow = m.receiveShadow;
      parent.add(batch);
      parts.forEach((o, i) => {
        o.updateMatrix();
        batch.setMatrixAt(i, o.matrix);
        parent.remove(o);
      });
    }
  }
  if (isDesk) {
    const night = new Date().getHours() < 7 || new Date().getHours() >= 18;
    sun.intensity = night ? 1.05 : 2;
    skyLight.intensity = night ? 0.89 : 1.33;
    add(root, new T.PointLight(0x315fff, 6, 4), 1, 1, 0.4);
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const observer = new ResizeObserver(() => {
    dirty = true;
    prior = '';
  });
  observer.observe(view);
  function reset() {
    zoom = 1;
    tilt = yaw = 0;
    dirty = true;
  }
  const buttons = [...el.querySelectorAll('.modes button')];
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        mode = i;
        el.dataset.mode = i;
        if (isDesk) {
          tip.textContent =
            i === 2
              ? beltNote + ' · I taught karate as a black belt instructor.'
              : 'Turn the desk and pick an object. Try the mouse for a secret.';
          beltButton.textContent = i === 2 ? 'Karate experience' : 'Black belt';
          canvas.setAttribute('aria-label', i === 2 ? beltLabel : 'Drag to rotate the 3D desk');
        }
        buttons.forEach((a, j) => a.setAttribute('aria-pressed', j === i));
        reset();
        if (!isDesk) {
          tip.textContent = [
            'Drag to rotate. Open the belfry to see each note light up.',
            'Pick a bronze bell or play a song. The tiers show pitches from low to high.',
            'Looking west · Drag across the illustrated San Francisco skyline and Golden Gate.',
          ][i];
          if (i === 1) earn('carillon');
        }
      }),
  );
  if (isDesk && ctx.face === 'belt') buttons[2].click();
  el.querySelectorAll('.zoom button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i < 2) yaw += (i ? pi : -pi) / 8;
        else if (i === 4) reset();
        else zoom = clamp(zoom * (i === 2 ? 1.24 : 0.81), 0.7, 3);
        dirty = true;
      }),
  );
  const ray = new T.Raycaster();
  function pick(e) {
    if (mode === 2 || (!isDesk && !mode)) return '';
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
      camera,
    );
    for (let h of ray.intersectObjects(root.children, true)) {
      let o = h.object;
      if (!o.visible || (!isDesk && o.parent === model.cage)) continue;
      while (o) {
        if (o.userData.tag) return o.userData.tag;
        o = o.parent;
      }
      if (isDesk) break;
    }
    return '';
  }
  let drag, pinch;
  const touches = new Map();
  const spread = () => {
    const [a, b] = [...touches.values()];
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, e);
    if (touches.size === 2) {
      pinch = zoom / spread();
      drag = null;
      return;
    }
    drag = { x: e.clientX, y: e.clientY, yaw, tilt };
  };
  canvas.onpointermove = (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e);
    if (pinch && touches.size === 2) {
      zoom = clamp(spread() * pinch, 0.7, 3);
      dirty = true;
      return;
    }
    const label = $('.tooltip');
    if (drag) {
      yaw = drag.yaw + (drag.x - e.clientX) * 0.009;
      tilt = drag.tilt + (e.clientY - drag.y) * 0.006;
      dirty = true;
      label.textContent = '';
    } else {
      label.textContent = pick(e);
      canvas.style.cursor = label.textContent ? 'pointer' : 'grab';
    }
  };
  canvas.onpointerleave = () => ($('.tooltip').textContent = '');
  canvas.onpointerup = (e) => {
    touches.delete(e.pointerId);
    pinch = null;
    if (drag && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 6) {
      const bounds = canvas.getBoundingClientRect();
      if (
        inline &&
        !mode &&
        Math.abs(e.clientX - bounds.left - bounds.width / 2) < bounds.height * 0.18 * zoom
      )
        bells.ring();
      else action(pick(e));
    }
    drag = null;
  };
  canvas.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    pinch = drag = null;
  };
  if (!inline)
    canvas.onwheel = (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.7, 3);
      dirty = true;
    };

  if (!reduced) angle -= 0.63;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 30) return;
    const passive = isDesk || !bells.state.playing;
    const speed = reduced ? 1 : 1 - Math.exp(-Math.min(130, now - last) / 185);
    if (passive && !dirty && (isDesk ? reduced || now - last < 65 : now - last < 1000)) return;
    const sky = bells.sky();
    last = now;
    dirty = false;
    function ease(from, to) {
      if (Math.abs(to - from) < 0.001) return to;
      dirty = true;
      return from + (to - from) * speed;
    }
    const w = view.clientWidth,
      h = view.clientHeight;
    if (!w || !h) return;
    if (w !== wide || h !== land.height / 2) {
      wide = w;
      land.width = w * 2;
      land.height = h * 2;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 900 / Math.max(w, h)));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    goal = mode === 1 && !isDesk ? 1 : 0;
    explode = ease(explode, goal);
    const closeup = isDesk && mode === 2,
      bay = !isDesk && mode === 2;
    focusX = ease(focusX, closeup ? -3.32 : 0);
    focusZ = ease(focusZ, closeup ? -1.5 : 0);
    cameraY = ease(cameraY, closeup ? 2.18 : isDesk ? 0.835 : mode === 2 ? 9.98 : 6.99 + goal * 4.35);
    const fit = isDesk
      ? Math.max(13.85, 17.9 / camera.aspect)
      : Math.max(inline ? (h < 410 ? 39.6 : 37.3) : 35.8, 15.6 / camera.aspect);
    distance = ease(
      distance === 1 ? fit : distance,
      bay
        ? 1.85
        : (closeup ? Math.max(7.9, 4.2 / camera.aspect) : goal ? Math.max(11.1, 6 / camera.aspect) : fit) /
            zoom,
    );
    angle = ease(angle, closeup ? 0.145 + yaw : bay ? clamp(yaw, -1, 1) : baseAngle + yaw);
    lift = ease(
      lift,
      clamp(
        tilt + (closeup ? 0.193 : isDesk ? (mode ? 1.53 : 0.425) : mode === 2 ? 0 : goal ? 0.07 : 0.186),
        isDesk && !closeup ? 0.13 : -0.12,
        1.54,
      ),
    );
    camera.position.set(
      focusX + distance * Math.sin(angle) * Math.cos(lift),
      cameraY + distance * Math.sin(lift),
      focusZ + distance * Math.cos(angle) * Math.cos(lift),
    );
    camera.lookAt(focusX, cameraY, focusZ);
    if (isDesk) {
      const t = (now - bounce) / 1000;
      if (!reduced) model.fans.forEach((rotor) => (rotor.rotation.z = now * 0.00145));
      if (bounce > 0 && t < 2 && !reduced) {
        model.tennis.position.y = 0.52 + Math.abs(Math.sin(7.9 * t)) * 2 * (1 - t / 2) ** 2;
        model.tennis.rotation.x = t * 5;
        dirty = true;
      } else model.tennis.position.y = 0.52;
    } else {
      const { sun: s, colors: p, minutes } = sky;
      if (!inline) $('.studio-time b').textContent = sky.time + ' PT';
      if (!inline) $('.studio-time input').value = minutes;
      const az = (s.az * pi) / 180,
        alt = Math.max(0.25, (s.alt * pi) / 180);
      sun.position.set(
        16 * Math.sin(az) * Math.cos(alt),
        6 + 16 * Math.sin(alt),
        -16 * Math.cos(az) * Math.cos(alt),
      );
      sun.color.set(s.alt < 0 ? 0xc9dfff : s.alt < 12 ? 0xffb470 : 0xffe8c7);
      skyLight.intensity = 1.5 - 0.38 * p.stars;
      sun.intensity = 2.18 - 1.17 * p.stars;
      model.glass.emissiveIntensity = p.lights;
      model.roof.position.y = explode * 4.1;
      model.cage.visible = explode < 0.43;
      model.hands.forEach(([a, b]) => {
        a.rotation.z = (-minutes * pi) / 360;
        b.rotation.z = (-minutes * pi) / 30;
      });
      model.rows.forEach((g, i) => {
        g.position.y = 9.37 + i * (0.372 + 0.5 * explode);
        g.scale.setScalar(1 + explode * 0.42);
      });
      const lit = activeNotes();
      model.halos.forEach((r) => (r.visible = false));
      model.chimes.forEach((m, i) => {
        const on = lit.includes(i + 36) || now - flash[i] < 520;
        m.material.emissiveIntensity = on ? 3 : 0;
        m.parent.rotation.z = on && !reduced ? Math.sin(now * 0.029) * 0.24 : 0;
        if (on) {
          model.halos[Math.ceil((i - 8) / 13)].visible = true;
          dirty = true;
        }
      });
    }
    pan = bay ? angle * land.width * 0.47 : Math.sin(angle) * land.width * 0.052;
    const projection = bay ? clamp(zoom, 1, 2.7) : 1;
    land.style.transform = 'scale(' + projection + ')';
    const signature = [w, h, Math.round(pan), mode, Math.floor(sky.minutes)].join('/');
    if ((!inline || bay) && prior !== signature) {
      prior = signature;
      backdrop(land, sky, pan, bay, isDesk);
    }
    const aerial = bay && distance < 5;
    canvas.style.opacity = aerial ? 0 : 1;
    const shadow = isDesk ? model.tennis.position.y : Math.round(sky.minutes) + '/' + explode.toFixed(2);
    if (shadow !== shadowKey) {
      renderer.shadowMap.needsUpdate = true;
      shadowKey = shadow;
    }
    if (!aerial) renderer.render(scene, camera);
    if (inline && !canvas.dataset.triangles) el.closest('.campanile').classList.add('has-model');
    canvas.dataset.triangles = renderer.info.render.triangles;
  }
  if (inline) {
    let visible = false;
    const resume = () => {
      cancelAnimationFrame(raf);
      dirty = true;
      if (visible && !document.querySelector('#studio').open) raf = requestAnimationFrame(frame);
    };
    const active = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        resume();
      },
      { rootMargin: '120px' },
    );
    active.observe(view);
    document.addEventListener('studiochange', resume, { signal });
    el.closest('.campanile').addEventListener('input', () => (dirty = true), { signal });
    signal.addEventListener('abort', () => active.disconnect());
  } else raf = requestAnimationFrame(frame);
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
      o.shadow?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  });
}

// A turntable of the same mesh keeps rotation available without a GPU.
function turntable(el) {
  const view = el.querySelector('.viewport');
  const image = document.createElement('div');
  image.className = 'turntable';
  view.querySelector('.world').replaceWith(image);
  view.querySelector('.modes').textContent = '3D Tower · Drag to rotate';
  let rotation = 0,
    zoom = 1,
    start;
  function draw() {
    const frame = ((Math.round(rotation) % 16) + 16) % 16;
    image.style.backgroundPosition = `${((frame % 4) * 100) / 3}% ${(Math.floor(frame / 4) * 100) / 3}%`;
    image.style.transform = `translateX(-50%) scale(${zoom})`;
  }
  view.onpointerdown = (e) => {
    if (e.target.closest('button')) return;
    view.setPointerCapture(e.pointerId);
    start = [rotation, e.clientX];
  };
  view.onpointermove = (e) => {
    if (!start) return;
    rotation = start[0] + (start[1] - e.clientX) / 25;
    draw();
  };
  view.onpointerup = (e) => {
    if (start && Math.abs(e.clientX - start[1]) < 5) bells.ring();
    start = null;
  };
  view.onpointercancel = () => (start = null);
  view.querySelectorAll('.zoom button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i < 2) rotation += i ? 1 : -1;
        else if (i === 4) {
          rotation = 0;
          zoom = 1;
        } else zoom = clamp(zoom * (i === 2 ? 1.24 : 0.81), 0.7, 2.5);
        draw();
      }),
  );
  draw();
  const preload = new Image();
  preload.onload = () => el.closest('.campanile').classList.add('has-model');
  preload.src = 'assets/studio/turntable.webp';
}
