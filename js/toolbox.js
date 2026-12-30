// Samples are display text. Only the fixed handlers below operate on the fixtures.
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function highlight(code, source) {
  code.replaceChildren();
  const tokens = /("[^"\n]*"|'[^'\n]*'|\/\/[^\n]*|-- [^\n]*|#[^\n]*|\b[\w-]+(?=\()|\b[\w-]+\b|<\/?|\/>|>)/g;
  const keywords =
    /^(class|const|let|var|function|return|if|else|type|def|async|await|try|catch|new|from|import|assert|void|int|unsigned|true|false|SELECT|FROM|GROUP|BY|HAVING|AS|BEGIN|UPDATE|SET|WHERE|COMMIT|ROLLBACK|git|npm|pip|pytest|display|grid-template-columns|details|summary|on|jobs|steps|uses|run|strategy|matrix)$/;
  const parts = source.split(tokens);
  parts.forEach((part, i) => {
    if (!part) return;
    const style = /^["']/.test(part)
      ? 't-s'
      : /^(\/\/|-- |#)/.test(part)
        ? 't-p'
        : keywords.test(part) || /^[<>]/.test(part)
          ? 't-k'
          : parts[i + 1]?.startsWith('(') || parts[i + 1]?.startsWith(':')
            ? 't-f'
            : /^[A-Z0-9]/.test(part)
              ? 't-c'
              : '';
    code.append(style ? node('span', part, style) : part);
  });
}

export function mountDemo(demo, { code, gutter, terminal, action, signal }) {
  highlight(code, demo.source);
  gutter.replaceChildren(...demo.source.split('\n').map((_, i) => node('li', i + 1)));
  const controls = node('div', null, 'demo-controls');
  const result = node('div', null, 'demo-result');
  result.setAttribute('role', 'status');
  result.setAttribute('aria-atomic', 'true');
  const label = demo.local ? 'Local preview' : 'Simulation · sample data';
  terminal.append(node('div', label, 'demo-label'), controls, result);
  terminal.hidden = false;

  function field(label, input) {
    const wrapper = node('label', label);
    wrapper.append(input);
    controls.append(wrapper);
    return input;
  }
  function select(label, items, update) {
    const input = field(label, node('select'));
    items.forEach((item) => input.add(new Option(item)));
    input.onchange = update;
    return input;
  }
  function input(label, type, attributes, update) {
    const control = field(label, Object.assign(node('input'), { type, ...attributes }));
    control.oninput = update;
    return control;
  }
  function button(text, click) {
    const control = node('button', text);
    control.onclick = click;
    controls.append(control);
    return control;
  }
  // The title-bar shortcut performs the primary interaction in the terminal.
  function primary(title, click) {
    action.title = title;
    action.onclick = click;
  }
  function choices(label, items, render) {
    const picker = select(label, items, update);
    function update() {
      render(picker.value, picker.selectedIndex);
    }
    primary('Next ' + label.toLowerCase(), () => {
      picker.selectedIndex = (picker.selectedIndex + 1) % items.length;
      update();
    });
    update();
  }
  const show = (text) => {
    result.textContent = text;
  };
  demo.setup({ result, controls, show, choices, select, input, button, primary, signal });
}

const cards = [
  ['What does FIFO mean?', 'First in, first out.'],
  ['Which structure uses FIFO?', 'A queue.'],
  ['Which structure uses LIFO?', 'A stack.'],
];
const threads = [
  ['Design club', 'Thanks! Can we meet Friday?', { incoming: true }],
  ['Study group', 'Delivery failed · unknown address', { deliveryFailed: true }],
  ['Robotics lab', 'Only the outgoing message', {}],
];

export const demos = {
  Python: { file: 'cardin.py', action: '▶ Run' },
  Electron: {
    file: 'buddy.cjs',
    action: 'Toggle',
    source: `const { BrowserWindow } = require('electron');
const buddy = new BrowserWindow({
  transparent: true, frame: false
});
buddy.loadFile('wick.html');

function pin(onTop) {
  buddy.setAlwaysOnTop(onTop);
}`,
    setup({ result, choices }) {
      const desk = node('div', null, 'buddy-preview');
      const wick = node('img');
      wick.src = 'assets/skills/wick.webp';
      wick.alt = 'Wick';
      desk.append(wick, node('span', '▣  Focus timer   25:00'));
      choices('Window', ['Always on top', 'Behind timer'], (_, i) => {
        desk.classList.toggle('pinned', i === 0);
        result.replaceChildren(`pin(${i === 0})`, desk);
      });
    },
  },
  Playwright: {
    file: 'signal.spec.ts',
    action: 'Test',
    source: `import { test, expect } from '@playwright/test';

test('signal arrives', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.locator('.palette input')
    .fill('send a test signal');
  await page.keyboard.press('Enter');
  await expect(page.getByText(
    'Ship on the horizon'
  ).first()).toBeVisible();
});`,
    setup({ select, button, primary, show }) {
      const delivery = select('Signal', ['Delivered', 'Blocked'], reset);
      function reset() {
        show('Ready to test delivery.');
      }
      function test() {
        show(delivery.selectedIndex === 0
          ? '✓ 1 passed · “Ship on the horizon” is visible.'
          : '✗ 1 failed · Timed out waiting for “Ship on the horizon”.');
      }
      button('Run test', test);
      primary('Run test', test);
      reset();
    },
  },
  JavaScript: {
    file: 'cardly.js',
    action: 'Preview',
    local: true,
    source: `let index = 0, side = 0;
function flip() {
  side = 1 - side;
  return cards[index][side];
}
function next() {
  index = (index + 1) % cards.length;
  side = 0;
  return cards[index][side];
}`,
    setup({ button, show, primary }) {
      let index = 0,
        side = 0;
      const update = () =>
        show(`Cardly · ${index + 1}/${cards.length} · ${side ? 'Back' : 'Front'}\n${cards[index][side]}`);
      const flip = () => {
        side = 1 - side;
        update();
      };
      button('Flip', flip);
      button('Next card', () => {
        index = (index + 1) % cards.length;
        side = 0;
        update();
      });
      primary('Flip card', flip);
      update();
    },
  },
  TypeScript: {
    file: 'air_quality.ts',
    action: 'Inspect',
    source: `type Reading = { pm25: number } & (
  | { kind: "measured"; station: string }
  | { kind: "estimated"; model: string }
  | { kind: "forecast"; hour: string }
);
function label(r: Reading) {
  if (r.kind === "measured") return "Measured · " + r.station;
  if (r.kind === "estimated") return "Estimated · " + r.model;
  return "Forecast · " + r.hour;
}`,
    setup({ choices, show }) {
      choices('Airshed', ['Measured', 'Estimated', 'Forecast'], (kind, i) =>
        show(`${kind} · PM2.5\n${['station: North · 8', 'model: Grid A · 11', 'hour: 15:00 · 14'][i]} µg/m³`),
      );
    },
  },
  Java: {
    file: 'Leaderboard.java',
    action: 'Inspect',
    source: `var order = byName
    ? Comparator.comparing(Member::name)
    : Comparator.comparingDouble(
        Member::gain).reversed();
members.stream()
    .sorted(order)
    .forEach(System.out::println);`,
    setup({ choices, show }) {
      const rows = [
        ['Mia', 12],
        ['Ari', -3],
        ['Kai', 6],
      ];
      choices('Sort by', ['Name', 'Return'], (_, i) => {
        rows.sort((a, b) => (i ? b[1] - a[1] : a[0].localeCompare(b[0])));
        show(rows.map(([name, gain], j) => `${j + 1}. ${name}   ${gain > 0 ? '+' : ''}${gain}%`).join('\n'));
      });
    },
  },
  C: {
    file: 'shift.c',
    action: 'Simulate',
    source: `#include <stdio.h>
void bits(unsigned n) {
    for (int i = 7; i >= 0; --i)
        putchar('0' + ((n >> i) & 1));
    putchar('\\n');
}
int main(void) {
    unsigned n = 13;
    bits(n);
    bits(n << 1);
}`,
    setup({ input, primary, show }) {
      const n = input('Number', 'range', { min: 0, max: 127, value: 13 }, update);
      const row = (x) => x.toString(2).padStart(8, '0') + '  (' + x + ')';
      function update() {
        show('Before  ' + row(+n.value) + '\n<< 1    ' + row(n.value << 1));
      }
      primary('Shift another number', () => {
        n.value = (+n.value + 1) % 128;
        update();
      });
      update();
    },
  },
  SQL: {
    file: 'accuracy.sql',
    action: 'Inspect',
    source: `SELECT deck,
       100 * AVG(correct) AS accuracy
FROM attempts
GROUP BY deck
HAVING 100 * AVG(correct) >= :minimum;`,
    setup({ input, primary, show }) {
      const attempts = { C: [1, 0, 1, 1], Stats: [1, 1, 1, 1, 0], SQL: [1, 1, 1] };
      const min = input('Accuracy', 'range', { min: 50, max: 100, step: 5, value: 80 }, update);
      function update() {
        const rows = Object.entries(attempts).map(([deck, answers]) => [
          deck,
          (100 * answers.reduce((a, b) => a + b)) / answers.length,
        ]);
        show(
          '≥ ' +
            min.value +
            '%\n' +
            rows
              .filter(([, score]) => score >= +min.value)
              .map(([deck, score]) => deck + ' ' + score + '%')
              .join(' · '),
        );
      }
      primary('Change threshold', () => {
        min.value = +min.value >= 100 ? 70 : +min.value + 5;
        update();
      });
      update();
    },
  },
  HTML: {
    file: 'faq.html',
    action: 'Preview',
    local: true,
    source: `<details>
  <summary>How do I flip a card?</summary>
  <p>Choose Flip to see the answer.</p>
</details>`,
    setup({ controls, primary }) {
      const faq = node('details');
      faq.append(node('summary', 'How do I flip a card?'), node('p', 'Choose Flip to see the answer.'));
      controls.append(faq);
      primary('Toggle FAQ', () => {
        faq.open = !faq.open;
      });
    },
  },
  CSS: {
    file: 'decks.css',
    action: 'Preview',
    local: true,
    source: `.decks {
  display: grid;
  grid-template-columns:
    repeat(auto-fit, minmax(72px, 1fr));
  gap: 6px;
  max-width: 100%;
}`,
    setup({ input, result, primary }) {
      const width = input('Width', 'range', { min: 90, max: 228, value: 160 }, update);
      const grid = node('div', null, 'decks');
      grid.append(...['C', 'SQL', 'Stats'].map((name) => node('span', name)));
      function update() {
        grid.style.width = width.value + 'px';
        result.replaceChildren(width.value + 'px', grid);
      }
      primary('Switch grid width', () => {
        width.value = +width.value < 228 ? 228 : 90;
        update();
      });
      update();
    },
  },
  FastAPI: {
    file: 'api.py',
    action: 'Simulate',
    source: `from fastapi import FastAPI, Query

app = FastAPI()

@app.get("/decks")
def decks(limit: int = Query(1, ge=1, le=3)):
    return ["C", "SQL", "Stats"][:limit]`,
    setup({ choices, show }) {
      choices('GET /decks?limit', ['2', '0', 'abc'], (value, i) =>
        show(
          i
            ? '422 Unprocessable Entity\nquery.limit · ' + (i === 1 ? 'Minimum is 1' : 'Expected an integer')
            : '200 OK\n' + JSON.stringify(['C', 'SQL', 'Stats'].slice(0, +value)),
        ),
      );
    },
  },
  React: {
    file: 'Layers.jsx',
    action: 'Preview',
    source: `function Layers() {
  const [air, setAir] = useState(true);
  const [wind, setWind] = useState(false);
  return <>
    <Toggle onClick={() => setAir(!air)} />
    <Toggle onClick={() => setWind(!wind)} />
    <Map air={air} wind={wind} />
  </>;
}`,
    setup({ input, result, primary }) {
      const air = input('PM2.5', 'checkbox', { checked: true }, update);
      const wind = input('Wind', 'checkbox', {}, update);
      const map = node('div', null, 'demo-map');
      function update() {
        map.classList.toggle('air', air.checked);
        map.textContent = wind.checked ? '↗    ↗    ↗    ↗' : '';
        result.replaceChildren(`Airshed { air: ${air.checked}, wind: ${wind.checked} }`, map);
      }
      primary('Toggle wind layer', () => wind.click());
      update();
    },
  },
  'MapLibre GL': {
    file: 'monitors.js',
    action: 'Preview',
    source: `function focusMonitor(station) {
  map.easeTo({ center: station.coords });
  popup.setLngLat(station.coords)
    .setText(station.name + ": " + station.aqi)
    .addTo(map);
}`,
    setup({ choices, result }) {
      const map = node('div', null, 'demo-map');
      const popup = node('span');
      map.append(popup);
      result.append(map);
      choices('Monitor', ['Marina', 'Campus', 'Hills'], (name, i) => {
        map.style.backgroundPosition = ['15% 75%', '55% 50%', '90% 10%'][i];
        popup.textContent = name + ' · AQI ' + [24, 38, 51][i];
      });
    },
  },
  'Three.js': {
    file: 'garden.ts',
    action: 'Grow',
    local: true,
    source: `// Sample a flower from a curve into a point cloud
const points = [];
for (let i = 0; i < count; i++) {
  const t = Math.random() * Math.PI * 2;
  const r = Math.abs(Math.cos(petals / 2 * t)) * Math.random();
  points.push(r * Math.cos(t), r * Math.sin(t), r * r * 0.4);
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position',
  new THREE.Float32BufferAttribute(points, 3));
scene.add(new THREE.Points(geometry, material));`,
    setup({ choices, input, result }) {
      const canvas = document.createElement('canvas');
      canvas.width = 240; canvas.height = 150;
      canvas.className = 'demo-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      const note = document.createElement('p');
      result.replaceChildren(canvas, note);
      const density = input('Points', 'range', { min: 200, max: 2400, step: 200, value: 1200 }, draw);
      let petals = 5;
      function draw() {
        const g = canvas.getContext('2d');
        if (!g) return;
        const n = +density.value;
        g.fillStyle = '#07090f'; g.fillRect(0, 0, canvas.width, canvas.height);
        let seed = 7;
        const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < n; i++) {
          const t = rand() * Math.PI * 2, r = Math.abs(Math.cos((petals / 2) * t)) * Math.sqrt(rand());
          const x = 120 + r * Math.cos(t) * 64, y = 78 + r * Math.sin(t) * 64 * 0.62 - r * r * 12;
          g.fillStyle = `hsla(${330 - r * 50}, 85%, ${55 + r * 20}%, ${0.35 + r * 0.6})`;
          g.fillRect(x, y, 1.6, 1.6);
        }
        note.textContent = `THREE.Points · ${n.toLocaleString('en-US')} points · ${petals} petals`;
      }
      choices('Petals', ['5', '6', '8', '3'], (value) => { petals = +value; draw(); });
    },
  },
  WebGL: {
    file: 'glow.frag',
    action: 'Render',
    local: true,
    source: `// Fragment shader: each particle glows, or turns into a letter
uniform float uGlow;
uniform bool uAscii;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float light = exp(-d * d * 18.0 / uGlow);
  gl_FragColor = uAscii
    ? glyph(light, vColor)          // brightness picks a character
    : vec4(vColor * light, light);
}`,
    setup({ choices, input, result }) {
      const ramp = ' .:-=+*#%@';
      const view = document.createElement('pre');
      view.className = 'demo-ascii';
      view.setAttribute('aria-label', 'Rendered preview');
      const note = document.createElement('p');
      result.replaceChildren(view, note);
      const glow = input('Glow', 'range', { min: 0.4, max: 2, step: 0.1, value: 1 }, draw);
      let mode = 'Particles';
      function draw() {
        const k = +glow.value, rows = [];
        for (let y = 0; y < 9; y++) {
          let row = '';
          for (let x = 0; x < 26; x++) {
            const dx = (x - 12.5) / 12, dy = (y - 4) / 4.2, d = dx * dx + dy * dy;
            const light = Math.min(1, Math.exp((-d * 3.2) / k));
            row += mode === 'ASCII' ? ramp[Math.round(light * (ramp.length - 1))] : light > 0.66 ? '●' : light > 0.33 ? '•' : light > 0.12 ? '·' : ' ';
          }
          rows.push(row);
        }
        view.textContent = rows.join('\n');
        note.textContent = `${mode} · uGlow = ${k.toFixed(1)}`;
      }
      choices('Mode', ['Particles', 'ASCII'], (value) => { mode = value; draw(); });
    },
  },
  Canvas: {
    file: 'scene.js',
    action: 'Play',
    local: true,
    source: `// One draw(t): playback passes the song's time,
// export passes frame / fps. Same picture either way.
function draw(ctx, t) {
  const typed = Math.floor(line.length * t / line.duration);
  ctx.fillStyle = "#07070c";
  ctx.fillRect(0, 0, width, height);
  ctx.fillText(line.slice(0, typed), x, y);
  ctx.fillRect(x + typed * cell, y, cursor, size);
}
draw(ctx, audio.currentTime);   // preview
draw(ctx, frame / 30);          // export`,
    setup({ input, primary, result, signal }) {
      const canvas = document.createElement('canvas');
      canvas.width = 360; canvas.height = 120;
      canvas.className = 'demo-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      const note = document.createElement('p');
      result.replaceChildren(canvas, note);
      const line = 'after.youve(gone)', length = 2;
      const time = input('Time', 'range', { min: 0, max: length, step: 0.01, value: 1.2 }, () => { stop(); draw(); });
      let raf = 0;
      const stop = () => { cancelAnimationFrame(raf); raf = 0; };
      function draw() {
        const g = canvas.getContext('2d');
        const t = +time.value, typed = Math.floor((line.length * t) / length);
        note.textContent = `t = ${t.toFixed(2)} s · frame ${Math.round(t * 30)} at 30 fps`;
        if (!g) return;
        g.fillStyle = '#07070c'; g.fillRect(0, 0, 360, 120);
        g.font = '600 26px ui-monospace, monospace'; g.textBaseline = 'middle';
        const cell = g.measureText('M').width, x = 26;
        g.fillStyle = '#ffb3c0'; g.fillText(line.slice(0, typed), x, 60);
        g.fillStyle = '#ff4d5e'; g.fillRect(x + typed * cell + 3, 45, 9, 30);
      }
      primary('Play the line', () => {
        stop();
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { time.value = length; draw(); return; }
        const t0 = performance.now();
        const step = (now) => { time.value = Math.min(length, (now - t0) / 1000); draw(); raf = +time.value < length ? requestAnimationFrame(step) : 0; };
        raf = requestAnimationFrame(step);
      });
      signal.addEventListener('abort', stop);
      draw();
    },
  },
  'Web Audio API': {
    file: 'synth.js',
    action: '♪ Play',
    local: true,
    source: `const audio = new AudioContext();
function note(frequency, when) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = shape;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.12, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.5);
  osc.connect(gain).connect(audio.destination);
  osc.start(when);
  osc.stop(when + 0.5);
}
scale.forEach((f, i) => note(f, audio.currentTime + i * 0.18));`,
    setup({ select, button, show, primary, signal }) {
      const shape = select('Wave', ['sine', 'triangle', 'square', 'sawtooth'], update);
      const scale = [261.63, 329.63, 392, 493.88, 587.33];
      let audio;
      function update() { show(`${shape.value} wave · 5 notes · C E G B D\nPress Play to hear it.`); }
      function play() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) { show('This browser has no Web Audio.'); return; }
        audio ||= new Audio();
        audio.resume();
        const quiet = { sine: 0.14, triangle: 0.14, square: 0.05, sawtooth: 0.05 }[shape.value];
        scale.forEach((f, i) => {
          const osc = audio.createOscillator(), gain = audio.createGain(), when = audio.currentTime + 0.03 + i * 0.18;
          osc.type = shape.value; osc.frequency.value = f;
          gain.gain.setValueAtTime(quiet, when);
          gain.gain.exponentialRampToValueAtTime(0.001, when + 0.5);
          osc.connect(gain).connect(audio.destination);
          osc.start(when); osc.stop(when + 0.5);
        });
        show(`♪ ${shape.value} wave\n${scale.map((f) => Math.round(f) + ' Hz').join(' → ')}`);
      }
      button('Play notes', play);
      primary('Play notes', play);
      signal.addEventListener('abort', () => audio?.close());
      update();
    },
  },
  IndexedDB: {
    file: 'album.js',
    action: 'Save',
    source: `const db = await open("nullverse", 1);
function save(project) {
  const store = db.transaction("projects", "readwrite")
    .objectStore("projects");
  store.put({ ...project, saved: Date.now() });
}
function list() {
  return db.transaction("projects")
    .objectStore("projects").getAll();
}
// Saved in this browser: a reload keeps everything.`,
    setup({ button, show, primary }) {
      const names = ['After You’ve Gone', 'Demo two', 'Demo three'], disk = [];
      let memory = [];
      const text = (head) => show(`${head}\nprojects: ${memory.length ? memory.join(', ') : '(empty)'}`);
      const add = () => {
        const next = names.find((n) => !disk.includes(n));
        if (!next) return text('All three are saved');
        disk.push(next); memory = [...disk];
        text(`put("${next}") ✓`);
      };
      button('Save project', add);
      button('Reload page', () => { memory = []; memory = [...disk]; text('Reloaded · getAll() read them back'); });
      button('Clear site data', () => { disk.length = 0; memory = []; text('Cleared · saved projects are gone'); });
      primary('Save a project', add);
      text('Ready');
    },
  },
  Vite: {
    file: 'vite.config.js',
    action: 'Build',
    source: `import { defineConfig } from "vite";

export default defineConfig({
  // The site lives in a folder: cardin-ia.github.io/nullverse/
  base: "./",
});`,
    setup({ choices, show }) {
      choices('Base', ['./', '/'], (base) => {
        const ok = base === './';
        show(
          `vite build --base=${base}\n<script src="${base}assets/index.js">\n→ cardin-ia.github.io${ok ? '/nullverse' : ''}/assets/index.js\n` +
            (ok ? '✓ found next to the page' : '✗ 404: that looks at the wrong folder'),
        );
      });
    },
  },
  SQLite: {
    file: 'inbox.sql',
    action: 'Simulate',
    source: `BEGIN;
UPDATE emails
SET status = :status
WHERE id = 7;

-- Keep or discard the change
COMMIT;
-- or ROLLBACK;`,
    setup({ select, button, show, primary }) {
      let saved = 'Sent';
      const status = select('Email #7', ['Sent', 'Replied', 'Bounced'], edit);
      const commit = button('Commit', () => finish(true));
      const rollback = button('Roll back', () => finish(false));
      function edit() {
        commit.disabled = rollback.disabled = false;
        show(`BEGIN · saved: ${saved}\nPending: ${status.value}`);
      }
      function finish(keep) {
        if (keep) saved = status.value;
        status.value = saved;
        commit.disabled = rollback.disabled = true;
        show((keep ? 'COMMIT' : 'ROLLBACK') + ' · saved: ' + saved);
      }
      function stage() {
        status.selectedIndex = (status.selectedIndex + 1) % 3;
        edit();
      }
      primary('Stage a status change', stage);
      stage();
    },
  },
  pytest: {
    file: 'test_reply.py',
    action: 'Simulate',
    source: `def classify(incoming):
    if incoming:
        return "Reply"
    return "No response"

expected = "Reply"
def test_reply():
    actual = classify("Thanks! Can we meet Friday?")
    assert actual == expected`,
    setup({ choices, show }) {
      choices('Expected', ['Reply', 'Bounce', 'No response'], (expected) => {
        const actual = threads[0][2].incoming ? 'Reply' : 'No response';
        show(
          actual === expected
            ? 'test_reply ✓ 1 passed'
            : `test_reply ✗ AssertionError\n- expected: ${expected}\n+ actual:   ${actual}`,
        );
      });
    },
  },
  'REST APIs': {
    file: 'decks.http',
    action: 'Simulate',
    source: `GET /decks?limit=2 HTTP/1.1
Accept: application/json

{
  "items": ["C", "SQL"],
  "next": "d2"
}`,
    setup({ button, primary, show }) {
      const records = ['C', 'SQL', 'Stats', 'Java', 'HTML'];
      let cursor = 0;
      const next = button('Next page', advance);
      function update() {
        const items = records.slice(cursor, cursor + 2);
        const more = cursor + items.length < records.length;
        next.textContent = more ? 'Next page' : 'First page';
        show(
          'GET /decks?limit=2' +
            (cursor ? '&cursor=d' + cursor : '') +
            '\n' +
            JSON.stringify({ items, next: more ? 'd' + (cursor + 2) : null }),
        );
      }
      function advance() {
        cursor = cursor + 2 >= records.length ? 0 : cursor + 2;
        update();
      }
      primary('Change page', advance);
      update();
    },
  },
  Git: {
    file: 'changes.sh',
    action: 'Inspect',
    source: `git log --oneline
# c91be04  Add a hint
# b20fd32  Raise card limit
# a40ed13  Start deck

git diff "$from" "$to" -- deck.js`,
    setup({ select, primary, show }) {
      const commits = ['a40ed13', 'b20fd32', 'c91be04'];
      const files = [['limit = 5'], ['limit = 10'], ['limit = 10', 'hint = true']];
      const from = select('From', commits, diff);
      const to = select('To', commits, diff);
      function diff() {
        const a = files[from.selectedIndex],
          b = files[to.selectedIndex];
        const lines = [
          ...a.filter((x) => !b.includes(x)).map((x) => '- ' + x),
          ...b.filter((x) => !a.includes(x)).map((x) => '+ ' + x),
        ];
        show('deck.js\n' + (lines.join('\n') || 'No changes'));
      }
      primary('Compare next revision', () => {
        to.selectedIndex = (to.selectedIndex + 1) % 3;
        diff();
      });
      to.selectedIndex = 1;
      diff();
    },
  },
  'GitHub Actions': {
    file: 'tests.yml',
    action: 'Simulate',
    source: `strategy:
  matrix:
    python: ["3.11", "3.13"]
steps:
  - uses: actions/setup-python@v5
    with:
      python-version: \${{ matrix.python }}
  - run: pytest -q`,
    setup({ choices, show }) {
      choices('Python', ['3.11', '3.13'], (version, i) =>
        show('CI / test (' + version + ')\n' + (i ? '✗ 1 failed · 11 passed · test_date' : '✓ 12 passed')),
      );
    },
  },
  'GitHub Pages': {
    file: 'routes.txt',
    action: 'Inspect',
    source: `# Static site
/
  index.html
  404.html
  projects/
    index.html
  assets/
    logo.svg`,
    setup({ choices, show }) {
      choices('Path', ['/', '/projects/', '/assets/logo.svg', '/missing/'], (path, i) =>
        show(
          i === 3
            ? '404 Not Found → 404.html'
            : '200 OK → ' + path.slice(1) + (path.endsWith('/') ? 'index.html' : ''),
        ),
      );
    },
  },
  'Cloudflare Workers': {
    file: 'cache.js',
    action: 'Simulate',
    source: `async function serve(request) {
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const result = await fetch(request);
  await cache.put(request, result.clone());
  return result;
}`,
    setup({ button, show, primary }) {
      let step = 0;
      const go = button('Send request', advance);
      function advance() {
        step++;
        show(
          'GET /deck/7\n' +
            (step === 1
              ? 'MISS → request origin'
              : step === 2
                ? 'Origin 200 → cached “SQL”'
                : 'HIT → “SQL” from cache · origin skipped'),
        );
        go.textContent = step === 1 ? 'Cache response' : 'Repeat request';
      }
      primary('Step through request', advance);
      show('GET /deck/7 · cache empty');
    },
  },
  Render: {
    file: 'render.yaml',
    action: 'Simulate',
    source: `services:
  - type: web
    name: cold-mail
    runtime: python
    buildCommand: pip install -r requirements.txt
    startCommand: uvicorn api:app --host 0.0.0.0 --port $PORT
    healthCheckPath: /health`,
    setup({ input, button, primary, show }) {
      let step = 0;
      const fail = input('Fail health check', 'checkbox', {}, update);
      const go = button('Build', advance);
      function update() {
        go.textContent = ['Build', 'Start', 'Check health', 'Redeploy'][step];
        show(
          [
            'Ready to deploy',
            'Build ✓ Dependencies installed',
            'Build ✓ → Server started',
            'GET /health → ' + (fail.checked ? '503 · Deploy failed' : '200 · Live'),
          ][step],
        );
      }
      function advance() {
        step = (step % 3) + 1;
        update();
      }
      primary('Next deploy step', advance);
      update();
    },
  },
  'Google Sheets': {
    file: 'returns.gs',
    action: 'Preview',
    source: `// B2 = starting balance
// C2 = current balance
const sheet = SpreadsheetApp.getActiveSheet();
sheet.getRange("D2")
  .setFormula("=(C2-B2)/B2")
  .setNumberFormat("0.00%");`,
    setup({ input, primary, show }) {
      const balance = input('C2 · $', 'number', { value: 1120, min: 0, step: 'any' }, update);
      function update() {
        show(
          'Mia · B2 = $1,000\n' +
            (balance.value && balance.validity.valid
              ? 'D2 = (C2−B2)/B2 = ' + ((+balance.value - 1000) / 10).toFixed(2) + '%'
              : 'Enter a nonnegative balance.'),
        );
      }
      primary('Try a different balance', () => {
        balance.value = +balance.value > 1000 ? 950 : 1120;
        update();
      });
      update();
    },
  },
  'Gmail API': {
    file: 'threads.py',
    action: 'Inspect',
    source: `def classify(thread):
    for msg in thread.messages:
        if msg.delivery_failed:
            return "Bounce"
        if msg.incoming:
            return "Reply"
    return "No response"`,
    setup({ choices, show }) {
      choices(
        'Cold Mail',
        threads.map((t) => t[0]),
        (_, i) => {
          const [, message, flags] = threads[i];
          const label = flags.deliveryFailed ? 'Bounce' : flags.incoming ? 'Reply' : 'No response';
          show(message + '\nLabel → ' + label);
        },
      );
    },
  },
  Groq: {
    file: 'hint.js',
    action: 'Simulate',
    source: `const stream = await groq.chat.completions.create({
  model,
  messages: [{ role: "user", content: question }],
  stream: true
});
for await (const chunk of stream) {
  hint += chunk.choices[0].delta.content ?? "";
}`,
    setup({ select, button, show, primary, signal }) {
      const hints = [
        'Imagine a line at a café. Who gets served first?',
        'Think of joining the back of a checkout line.',
        'Think of removing the top plate from a pile.',
      ];
      const question = select(
        'Cardly',
        cards.map((c) => c[0]),
        play,
      );
      let timer;
      function play() {
        clearInterval(timer);
        const hint = hints[question.selectedIndex];
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show(hint);
        const words = hint.split(' ');
        let count = 1;
        show(words[0]);
        timer = setInterval(() => {
          show(words.slice(0, ++count).join(' '));
          if (count === words.length) clearInterval(timer);
        }, 110);
      }
      signal.addEventListener('abort', () => clearInterval(timer));
      button('Play hint', play);
      primary('Replay hint', play);
      show('Play a sample hint word by word.');
    },
  },
  Gemini: {
    file: 'flashcard.py',
    action: 'Inspect',
    source: `response = client.models.generate_content(
    model=model,
    contents=paragraph,
    config={
        "response_mime_type": "application/json",
        "response_schema": Flashcard,
    },
)`,
    setup({ choices, show }) {
      const samples = [
        [
          'Queues',
          'A queue removes the oldest item first. This order is called FIFO.',
          'What order does a queue use?',
          'FIFO',
        ],
        [
          'Stacks',
          'A stack removes the newest item first. This order is called LIFO.',
          'What order does a stack use?',
          'LIFO',
        ],
      ];
      choices(
        'Paragraph',
        samples.map((s) => s[0]),
        (_, i) => {
          const [, paragraph, front, back] = samples[i];
          show(paragraph + '\n' + JSON.stringify({ front, back }, null, 2));
        },
      );
    },
  },
  'Workers AI': {
    file: 'fallback.js',
    action: 'Simulate',
    source: `async function answer(question) {
  try {
    return await askGroq(question);
  } catch {
    // Gemini unavailable in this scenario
    return env.AI.run(model, { prompt: question });
  }
}`,
    setup({ input, primary, show }) {
      const timeout = input('Primary timeout', 'checkbox', {}, update);
      function update() {
        show(
          'Cardly · What is FIFO?\n' +
            (timeout.checked
              ? 'Groq timeout → Gemini offline → Workers AI\nThe oldest item leaves first.'
              : 'Groq → First in, first out.'),
        );
      }
      primary('Toggle provider timeout', () => timeout.click());
      update();
    },
  },
};
