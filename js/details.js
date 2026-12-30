import { demos, mountDemo } from './toolbox.js';

const $ = (s) => document.querySelector(s),
  root = document.documentElement,
  bells = window.Campanile;
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const badges = {
  music: ['♪', 'First ring', 'Play a song'],
  composer: ['♬', 'Composer', 'Record a melody'],
  artist: ['✎', 'Artist', 'Run a drawing'],
  carillon: ['♢', 'High notes', 'Open the belfry'],
  fallback: ['⇢', 'Resilient', 'Trigger an AI fallback'],
  ace: ['Ⅴ', 'Ace', 'Follow the five signals'],
  python: ['λ', 'After class', 'Run cardin.py'],
  retro: ['▦', '8-bit', 'Enter the Konami code'],
  tour: ['✧', 'Full tour', 'Visit every project slide'],
};
let found = new Set();
try {
  found = new Set(JSON.parse(localStorage.getItem('cardin:badges') || '[]'));
} catch {}
export function earn(id) {
  if (found.has(id)) return;
  found.add(id);
  try {
    localStorage.setItem('cardin:badges', JSON.stringify([...found]));
  } catch {}
  const chip = document.createElement('div');
  chip.className = 'unlock';
  chip.textContent = badges[id][0] + '  Badge · ' + badges[id][1];
  chip.role = 'status';
  ($('#studio').open ? $('#studio') : document.body).append(chip);
  setTimeout(() => chip.remove(), 2350);
}
function route() {
  const area = $('#route');
  // Both city coordinates use the same projection as the Census outline.
  area.innerHTML = `<div><small>CALIFORNIA &nbsp; / &nbsp; 2026</small>
  <h3>Clovis to <em>Berkeley</em></h3>
  <p>I grew up in the Central Valley and moved to the Bay Area to study computer science at UC Berkeley.</p>
  <div class="map-key"><span>Clovis High School</span><span>UC Berkeley</span></div></div>
  <svg viewBox="0 0 440 338" role="img" aria-label="California, showing my move from Clovis to UC Berkeley">
    <image href="assets/studio/california.svg" width="440" height="338"/>
    <path d="M223.33 180.42Q193 130 160.29 147.96" stroke="#fbf2d6" stroke-width="1.5" fill="none" stroke-dasharray="3 4"/>
    <path id="trail" d="M223.33 180.42Q193 130 160.29 147.96" stroke="#ffbe32" stroke-width="2.6" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="1"/>
    <g fill="#ffbd27" stroke="#ffbd27">
      <g transform="translate(223.33 180.42)"><circle r="10" fill-opacity=".18" stroke-opacity=".6"/><circle r="4"/></g>
      <g transform="translate(160.29 147.96)"><circle r="10" fill-opacity=".18" stroke-opacity=".6"/><circle r="4"/></g>
    </g>
    <g font-family="var(--f-sans)" font-weight="550" font-size="15" fill="white" stroke="#101b30" stroke-width="4" paint-order="stroke" stroke-linejoin="round">
     <text x="144.29" y="152.96" text-anchor="end">Berkeley</text>
     <text x="238.33" y="185.42">Clovis</text>
    </g>
    <circle id="traveler" r="3.5" fill="white"/>
  </svg>`;
  const trail = $('#trail'),
    len = trail.getTotalLength(),
    dot = $('#traveler');
  let raf = 0;
  function update() {
    raf = 0;
    const t = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (innerHeight - area.getBoundingClientRect().top) / (innerHeight * 0.66)));
    trail.style.strokeDashoffset = 1 - t;
    const p = trail.getPointAtLength(len * t);
    dot.setAttribute('cx', p.x);
    dot.setAttribute('cy', p.y);
  }
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
  const from = new Date(2026, 7, 1),
    end = new Date(2030, 4, 1);
  const pct = Math.round(100 * Math.min(1, Math.max(0, (Date.now() - from) / (end - from))));
  $('#countdown').innerHTML =
    `<span>${Math.max(0, Math.ceil((end - Date.now()) / 86400000)).toLocaleString()} days to May 2030</span><progress value="${pct}" max="100" aria-label="Progress to May 2030"></progress>`;
}
let weatherAt = 0;
async function forecast() {
  if (Date.now() - weatherAt < 900000) return;
  weatherAt = Date.now();
  try {
    const r = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=37.87&longitude=-122.26&current=temperature_2m,weather_code,cloud_cover&temperature_unit=fahrenheit',
      { signal: AbortSignal.timeout(6000) },
    );
    const { current: c } = await r.json();
    if (!Number.isFinite(c?.temperature_2m) || Math.abs(Date.now() - Date.parse(c.time + 'Z')) > 7200000)
      return;
    const code = c.weather_code,
      weather =
        code >= 51
          ? 'Rain'
          : code >= 45
            ? 'Fog'
            : c.cloud_cover >= 50
              ? 'Cloudy'
              : code === 0
                ? 'Clear'
                : 'Partly cloudy';
    const link = $('.forecast');
    link.hidden = false;
    link.textContent = `${Math.round(c.temperature_2m)}°F · ${weather} · Open-Meteo ↗`;
    root.dataset.weather = weather;
    root.style.setProperty('--cover', c.cloud_cover / 100);
  } catch {
    /* The astronomical sky still works offline. */
  }
}
let python;
function pythonRunner() {
  const btn = $('#run-py'),
    term = $('#terminal'),
    source = $('pre.code code').textContent;
  return async (signal) => {
    btn.disabled = true;
    term.hidden = false;
    term.textContent = '$ python cardin.py\n';
    try {
      python ??= new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'js/vendor/skulpt.min.js';
        s.onload = ok;
        s.onerror = no;
        document.head.append(s);
      });
      await python;
      if (signal.aborted) return;
      let out = '';
      Sk.configure({ __future__: Sk.python3, output: (s) => (out += s) });
      Sk.importMainWithBody(
        'cardin',
        false,
        source +
          '\nme = Cardin()\nprint(me.school, "·", me.major)\nprint("Building →", ", ".join(me.building))\nprint("After hours →", ", ".join(me.off_the_clock()))',
        false,
      );
      for (const ch of out) {
        if (signal.aborted) return;
        term.textContent += ch;
        if (!reduced.matches) await new Promise((r) => setTimeout(r, 14));
      }
      if (!signal.aborted) earn('python');
    } catch (e) {
      python = null;
      if (signal.aborted) return;
      term.textContent += 'Couldn’t load Python. Please retry.';
      console.error(e);
    } finally {
      if (!signal.aborted) btn.disabled = false;
    }
  };
}
const effects = [
  ['freeze-orbit', 'Portrait orbit'],
  ['still-sky', 'Stars & fog'],
  ['no-rift', 'Pixel jumps'],
  ['hide-grid', 'Background grid'],
  ['no-entrances', 'Project entrances'],
];
function inspector({ el }) {
  const files = [
    [
      'site',
      'Portrait orbit',
      'Sine and cosine place the tools on a tilted ring. Depth changes their scale and hides chips behind the portrait.',
    ],
    [
      'crew',
      'Cursor choreography',
      'A shared animation clock assigns text and shapes to the next available cursor.',
    ],
    [
      'entrances',
      'Project particles',
      'The Cardly entrance samples the final screenshot and moves each glowing dot into its assigned pixel.',
    ],
    [
      'rift',
      'Pixel jumps',
      'A grid of squares closes over the screen while the page scrolls to a distant section.',
    ],
    [
      'campanile',
      'Berkeley sky & sound',
      'The time and longitude determine the angle of the sun. Each bell combines eight oscillators with separate decay times.',
    ],
    [
      'models',
      '3D scenes',
      'A ray from the camera finds the object under your pointer. The song clock selects which bells glow.',
    ],
    ['playground', 'Animator', 'A worker parses drawing code and returns paths to a Canvas renderer.'],
  ];
  el.innerHTML = `<div class="row"><h3>Under the <em>hood</em></h3><button class="pill primary" id="inspect">${$('#inspector') ? 'Exit inspector' : 'Inspect the page'}</button></div>
 <p>Inspect live layout bounds and frame rate, or switch individual effects on and off.</p>
 <div class="toggles">${effects.map(([key, label]) => `<label><input type="checkbox" data-fxname="${key}" ${root.classList.contains(key) ? '' : 'checked'}> ${label}</label>`).join('')}</div>
 <div class="source-list">${files.map(([file, title, desc]) => `<div><a target="_blank" rel="noopener" href="js/${file}.js">${file}.js ↗</a><b>${title}</b><p>${desc}</p></div>`).join('')}</div>`;
  el.querySelectorAll('[data-fxname]').forEach(
    (n) =>
      (n.onchange = () => {
        root.classList.toggle(n.dataset.fxname, !n.checked);
        document.dispatchEvent(new Event('orbit:resume'));
      }),
  );
  $('#inspect').onclick = () => {
    $('#studio').close();
    if ($('#inspector')) return $('#inspector .exit').click();
    const panel = document.createElement('div');
    panel.id = 'inspector';
    panel.innerHTML =
      '<button data-open="dev">Developer mode ↗</button><button class="exit" aria-label="Close inspector">×</button><pre></pre>';
    document.body.append(panel);
    root.classList.add('inspect');
    let frames = 0,
      last = performance.now(),
      raf;
    function tick(now) {
      frames++;
      if (now - last > 450) {
        const sky = bells.sky(),
          p = $('.carousel__fx')?.dataset.particles || 0;
        panel.querySelector('pre').textContent =
          `${Math.round((1000 * frames) / (now - last))} fps · ${innerWidth} × ${innerHeight}\n${document.querySelectorAll('[data-build]').length} layers · ${document.querySelectorAll('.cp-stars i').length} stars\nCardly particles  ${p || 'pending'}\nSun  ${sky.sun.alt.toFixed(1)}° · Moon  ${sky.moon.alt.toFixed(1)}°`;
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    }
    tick(last);
    panel.querySelector('.exit').onclick = () => {
      panel.remove();
      root.classList.remove('inspect');
      cancelAnimationFrame(raf);
    };
  };
}

function ace({ el, signal, earn }) {
  el.innerHTML = `<section class="sentinel"><small>CAL VALORANT &nbsp; / &nbsp; SENTINEL</small><h3>Hold the site</h3><p>Memorize five signals. Repeat them in order to earn an ace.</p>
 <div class="radar">${['A', 'B', 'C', 'D', 'E'].map((k) => `<button disabled>${k}</button>`).join('')}</div>
 <div class="row"><b role="status">READY</b><button class="pill">Start round</button></div></section>`;
  const keys = [...el.querySelectorAll('.radar button')],
    play = el.querySelector('.pill'),
    msg = el.querySelector('b');
  let order, i;
  function ready(on) {
    keys.forEach((b) => (b.disabled = !on));
  }
  function end(text) {
    ready(false);
    play.disabled = false;
    play.textContent = 'Play again';
    msg.textContent = text;
  }
  keys.forEach(
    (b, n) =>
      (b.onclick = () => {
        if (n !== order[i]) return end('ROUND LOST  /  ' + i + ' OF 5');
        i++;
        msg.textContent = i + ' / 5';
        if (i === 5) {
          end('ACE  /  5 OF 5');
          earn('ace');
        }
      }),
  );
  play.onclick = async () => {
    play.disabled = true;
    i = 0;
    order = keys.map(() => Math.floor(Math.random() * 5));
    msg.textContent = 'WATCH';
    for (let n of order) {
      if (signal.aborted) return;
      keys[n].classList.add('ping');
      await new Promise((r) => setTimeout(r, 520));
      keys[n].classList.remove('ping');
      await new Promise((r) => setTimeout(r, 170));
    }
    ready(true);
    msg.textContent = 'YOUR TURN';
  };
}
function typing({ el, earn }) {
  const line = 'from clovis to berkeley one line at a time';
  el.innerHTML = `<h3>Typing <em>sprint</em></h3><p>${line}</p><input aria-label="Type the line" autocomplete="off" placeholder="Start typing…" style="width:100%"><p role="status"></p><button class="pill" data-open="desk">Back to desk</button>`;
  const input = el.querySelector('input'),
    result = el.querySelector('[role=status]');
  let start;
  input.oninput = () => {
    if (!input.value) start = null;
    start ??= performance.now();
    result.textContent =
      input.value === line
        ? Math.round((line.length * 12000) / Math.max(300, performance.now() - start)) + ' WPM · Complete'
        : line.startsWith(input.value)
          ? input.value.length + ' / ' + line.length
          : 'Check the last word';
  };
  input.focus();
}
export function extras(ctx) {
  const { el, key, face } = ctx;
  if (key === 'ace') return ace(ctx);
  if (key === 'typing') return typing(ctx);
  if (key === 'dev') return inspector(ctx);
  if (key === 'crew') {
    const people = {
      cardin: 'I handle headlines and leave the details to the team.',
      lambda: 'Give me a drawing and I’ll make it move.',
      map: 'I never miss an item in a list.',
      filter: 'I keep the useful bits and skip the noise.',
      reduce: 'I bring all the pieces together.',
      eval: 'I run the code and see what happens.',
    };
    const colors = ['#fdb515', '#5b8cff', '#f25c9a', '#2bc48a', '#a27bff', '#ff8a4c'];
    el.innerHTML = `<h3>Meet the <em>crew</em></h3><div class="crew-list">${Object.keys(people)
      .map(
        (k, i) =>
          `<button style="--face:${colors[i]}" data-name="${k}"><b>${k === 'lambda' ? 'λ' : k[0]}</b>${k}</button>`,
      )
      .join('')}</div><p role="status"></p><button class="pill">Replay build</button>`;
    const buttons = el.querySelectorAll('[data-name]');
    buttons.forEach(
      (b) =>
        (b.onclick = () => {
          buttons.forEach((a) => a.setAttribute('aria-pressed', a === b));
          el.querySelector('p').textContent = people[b.dataset.name];
        }),
    );
    ([...buttons].find((b) => b.dataset.name === face) || buttons[0]).click();
    const replay = el.querySelector('.pill');
    replay.hidden = !window.Crew?.isActive();
    replay.onclick = () => {
      $('#studio').close();
      window.Crew.replayFromTop();
    };
    return;
  }
  el.innerHTML = `<h3>${found.size} of ${Object.keys(badges).length} <em>badges</em></h3><p>Saved on this browser. Explore the studio to find more.</p><div class="collection">${Object.entries(
    badges,
  )
    .map(
      ([k, [symbol, title, hint]]) =>
        `<div class="badge-cell ${found.has(k) ? 'pass' : ''}"><strong>${symbol}</strong> ${title}<small>${found.has(k) ? 'Collected' : hint}</small></div>`,
    )
    .join('')}</div><button id="retro-btn" class="pill">Toggle 8-bit mode</button>`;
  $('#retro-btn').onclick = () => {
    retro();
    $('#studio').close();
  };
}
function retro() {
  if (root.classList.toggle('retro')) {
    earn('retro');
    const exit = document.createElement('button');
    exit.id = 'retro-exit';
    exit.textContent = 'Exit 8-bit ×';
    exit.onclick = retro;
    document.body.append(exit);
  } else $('#retro-exit')?.remove();
}
export function details(open) {
  route();
  toolbox();
  document.addEventListener('studio:weather', forecast);
  const weatherObserver = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) forecast();
    },
    { rootMargin: '500px' },
  );
  weatherObserver.observe($('#campanile'));
  const sig = $('#autograph');
  function sign() {
    if (reduced.matches) return;
    let start = 0;
    for (const path of sig.querySelectorAll('path')) {
      path.getAnimations().forEach((a) => a.cancel());
      const duration = path.getTotalLength() * 1.05 + 50;
      path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration,
        delay: start,
        fill: 'backwards',
        easing: 'cubic-bezier(.37,.05,.54,.97)',
      });
      start += duration + 32;
    }
  }
  $('#autograph').onclick = sign;
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) sign();
  }).observe(sig);
  let seq = '';
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,dialog')) return;
    seq = (
      seq + ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[e.key] || e.key.toLowerCase())
    ).slice(-10);
    if (seq === '↑↑↓↓←→←→ba') retro();
    if (seq.endsWith('valorant')) open('ace');
  });
  const seen = new Set();
  const slides = new IntersectionObserver((entries) => {
    for (const e of entries)
      if (e.isIntersecting && e.target.classList.contains('is-active')) seen.add(e.target);
    if (seen.size === document.querySelectorAll('.cpanel').length) earn('tour');
  });
  document.querySelectorAll('.cpanel').forEach((n) => slides.observe(n));
}

function toolbox() {
  const board = $('#toolbox');
  const display = board.querySelector('.key-detail');
  const keys = [...board.querySelectorAll('.skill-key')];
  const current = () => board.querySelector('[aria-pressed=true]');
  const editor = $('#skill-editor');
  const code = editor.querySelector('code');
  const gutter = editor.querySelector('ol');
  const terminal = $('#terminal');
  const action = $('#run-py');
  const runPython = pythonRunner();
  // Keep the actual intro nodes, including the original hand-highlighted spans.
  const intro = [...code.childNodes];
  const lines = [...gutter.children];
  const status = board.querySelector('.toolbox__status');
  let scope = new AbortController();
  action.onclick = () => runPython(scope.signal);
  $('#skill-reset').onclick = () => show(keys[0]);
  status.querySelector('button').onclick = () => {
    editor.focus({ preventScroll: true });
    editor.scrollIntoView({ block: 'start' });
  };

  function show(key) {
    scope.abort();
    scope = new AbortController();
    const demo = demos[key.getAttribute('aria-label')];
    $('#skill-file').textContent = demo.file;
    status.querySelector('span').textContent = 'Loaded: ' + demo.file;
    terminal.replaceChildren();
    terminal.hidden = true;
    action.disabled = false;
    action.textContent = demo.action;
    action.removeAttribute('title');
    if (demo === demos.Python) {
      code.replaceChildren(...intro);
      gutter.replaceChildren(...lines);
      terminal.setAttribute('role', 'status');
      action.onclick = () => runPython(scope.signal);
    } else {
      terminal.removeAttribute('role');
      mountDemo(demo, { code, gutter, terminal, action, signal: scope.signal });
    }
    editor.querySelector('.code-window__body').scrollLeft = 0;
    current().setAttribute('aria-pressed', false);
    key.setAttribute('aria-pressed', true);
    display.style.setProperty('--led', key.style.getPropertyValue('--led'));
    const logo = display.querySelector('img');
    logo.src = key.querySelector('img').src;
    display.querySelector('strong').textContent = key.getAttribute('aria-label');
    display.querySelector('p').textContent = key.dataset.info;
    if (!reduced.matches)
      logo.animate([{ transform: 'rotateY(70deg) scale(.6)' }, { transform: 'none' }], { duration: 230 });
  }
  keys.forEach((key, i) => {
    key.setAttribute('aria-controls', editor.id);
    key.addEventListener('click', () => {
      show(key);
      if (!reduced.matches)
        key
          .querySelector('span')
          .animate([{ translate: '0 4px' }, { translate: '0 -3px' }, { translate: '0 0' }], {
            duration: 260,
          });
    });
    key.addEventListener('pointermove', (e) => {
      if (reduced.matches || e.pointerType !== 'mouse') return;
      const r = key.getBoundingClientRect();
      key.style.setProperty('--pitch', (0.42 - (e.clientY - r.y) / r.height) * 26 + 'deg');
      key.style.setProperty('--roll', ((e.clientX - r.x) / r.width - 0.5) * 31 + 'deg');
    });
    key.addEventListener('pointerleave', () => {
      key.style.removeProperty('--pitch');
      key.style.removeProperty('--roll');
    });
    key.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      e.stopPropagation();
      keys[(i + step + keys.length) % keys.length].focus();
    });
  });
}
