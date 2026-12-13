import { draw } from './ink.js';

export async function animator({ el, signal, earn }) {
  const examples = await (await fetch('assets/studio/examples.json', { signal })).json();
  if (signal.aborted) return;
  el.innerHTML = `<div class="row"><select aria-label="Drawing"><option value="cal_logo">Cal script</option><option value="square_spiral">Square spiral</option><option value="fan">Fan</option></select>
 <button class="pill" id="reset">Reset</button><button id="run" class="pill primary">▶ Run</button></div>
 <div class="edit-grid"><div class="editor"><pre aria-hidden="true"></pre><textarea maxlength="24000" aria-label="Animator code" autocomplete="off" autocapitalize="off" spellcheck="false" wrap="off"></textarea></div>
 <div class="output"><canvas width="680" height="680"></canvas><button class="pill">Pause</button></div></div>
 <div class="row tuning"><label>Shape <input type="range" min="0" max="100"></label><label>Speed <input type="range" min=".1" max="4" step=".1" value="1.7"><b>1.7×</b></label></div>
 <div class="trace"><span>01 · Parse</span><span>02 · Evaluate</span><span>03 · Render</span></div>
 <p role="status"></p><small>Try changing a number, then run with ⌘ / Ctrl + Enter. The interpreter runs in your browser.</small>`;
  const $ = (q) => el.querySelector(q),
    select = $('select'),
    editor = $('textarea'),
    mirror = $('pre'),
    canvas = $('canvas'),
    play = $('.output button'),
    msg = $('p');
  const [shape, speed] = el.querySelectorAll('input');
  const steps = [...el.querySelectorAll('.trace span')];
  let visible = false,
    started = false,
    paths,
    raf,
    last = 0,
    clock = 0,
    paused = matchMedia('(prefers-reduced-motion:reduce)').matches,
    worker,
    timeout,
    delay;
  function highlight() {
    mirror.replaceChildren();
    for (const s of editor.value.split(
      /(\/\/[^\n]*|\b(?:fn|let|case|True|False|Int|List)\b|\b[A-Z]\w*|\b\d+\b)/,
    )) {
      const span = document.createElement('span');
      span.className = s.startsWith('/')
        ? 'comment'
        : /^\d+$/.test(s)
          ? 't-c'
          : /^[A-Z]/.test(s)
            ? 't-f'
            : /^(fn|case|let)$/.test(s)
              ? 't-k'
              : '';
      span.textContent = s;
      mirror.append(span);
    }
    editor.onscroll();
  }
  editor.onscroll = () =>
    (mirror.style.transform = `translate(${-editor.scrollLeft}px,${-editor.scrollTop}px)`);
  editor.oninput = highlight;
  function tick(now) {
    if (!paths) return;
    if (!paused && visible && !document.querySelector('#studio').open) {
      clock += (Math.min(80, now - last) * speed.value) / 100;
      if (clock > paths.endClock + 18) clock = 0;
      raf = requestAnimationFrame(tick);
    }
    last = now;
    draw(canvas, paths, clock);
  }
  function setPause(value) {
    paused = value;
    play.textContent = paused ? 'Play' : 'Pause';
    cancelAnimationFrame(raf);
    last = performance.now();
    tick(last);
  }
  function stop() {
    clearTimeout(timeout);
    worker?.terminate();
  }
  function error(message) {
    stop();
    msg.textContent = message;
    msg.className = 'error';
    steps.forEach((n) => (n.className = ''));
  }
  function run() {
    started = true;
    clearTimeout(delay);
    stop();
    cancelAnimationFrame(raf);
    paths = null;
    canvas.getContext('2d').clearRect(0, 0, 680, 680);
    msg.className = '';
    msg.textContent = 'Reading your program…';
    steps.forEach((n, i) => (n.className = i ? '' : 'pass'));
    worker = new Worker('js/vendor/animator.js');
    timeout = setTimeout(() => error('Execution timed out. Try a smaller drawing.'), 4000);
    worker.onerror = () => error('Could not run this drawing. Check the code or reset the example.');
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error || !data.paths?.length) return error(data.error || 'No paths to draw.');
      paths = data;
      clock = paused ? data.endClock : 0;
      steps.forEach((n) => (n.className = 'pass'));
      msg.textContent = `${(editor.value.match(/^\s*fn\s+/gm) || []).length} functions · ${data.paths.length} paths · ${data.paths.reduce((a, n) => a + n.pts.length / 2, 0).toLocaleString()} points`;
      setPause(paused);
    };
    worker.postMessage({ source: editor.value, shape: +shape.value });
  }
  function reset(execute = true) {
    editor.value = examples[select.value];
    editor.scrollTop = editor.scrollLeft = 0;
    shape.value = 50;
    highlight();
    if (execute) run();
  }
  select.onchange = $('#reset').onclick = reset;
  $('#run').onclick = () => {
    paused = false;
    run();
    earn('artist');
  };
  editor.onkeydown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') $('#run').click();
  };
  play.onclick = () => setPause(!paused);
  shape.oninput = () => {
    clearTimeout(delay);
    delay = setTimeout(run, 120);
  };
  speed.oninput = () => ($('b').textContent = speed.value + '×');
  signal.addEventListener('abort', () => {
    stop();
    clearTimeout(delay);
    cancelAnimationFrame(raf);
  });
  reset(false);
  const resume = () => {
    if (!visible || document.querySelector('#studio').open) return cancelAnimationFrame(raf);
    if (!started) run();
    else setPause(paused);
  };
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      resume();
    },
    { rootMargin: '100px' },
  );
  observer.observe(el);
  document.addEventListener('studiochange', resume, { signal });
  signal.addEventListener('abort', () => observer.disconnect());
}

export function architecture({ el, key, signal, earn }) {
  const ai = key === 'cardly';
  const icons = ai
    ? [
        'M3 6h18v12H3zM3 6l9 7 9-7',
        'M5 18a4 4 0 0 1 0-8 7 7 0 0 1 14 0 4 4 0 0 1 0 8z',
        'm13 2-9 12h7l-1 8 10-12h-8z',
        'M12 2Q12 12 22 12Q12 12 12 22Q12 12 2 12Q12 12 12 2Z',
        'M2 16h20M5 12a7 7 0 0 1 14 0M6 20h12',
      ]
    : [
        'M3 6h18v12H3zM3 6l9 7 9-7',
        'M20 10A8 8 0 1 0 18 17M21 4v7h-7',
        'M4 5h16L14 13v6l-4 2v-8Z',
        'M3 19V5M3 19h18M8 15v-4m5 4V7m5 8V9',
      ];
  const nodes = ai
    ? [
        ['Student', 'Study question'],
        ['Cloudflare Worker', 'Validate & limit'],
        ['Groq', 'Primary'],
        ['Gemini', 'Fallback 01'],
        ['Workers AI', 'Fallback 02'],
      ]
    : [
        ['Gmail', 'Read only'],
        ['Sync', 'Match thread'],
        ['Rules', 'Classify'],
        ['Tracker', 'Update status'],
      ];
  el.innerHTML = `<small>${ai ? '01' : '02'} / SIMULATION WITH SAMPLE DATA</small><h3>${ai ? 'Cardly <em>AI</em>' : 'Cold <em>Mail</em>'}</h3>
 <p>${ai ? 'Switch off Groq to see where Cardly sends a student’s question when its first AI provider goes offline.' : 'Change the reply and the days since your last email to see which threads need a follow-up.'}</p>
 <div class="diagram">${nodes.map(([name, desc], i) => `<div class="node"><small><svg class="icon" viewBox="0 0 24 24"><path d="${icons[i]}"/></svg></small><b>${name}</b><span>${desc}</span>${ai && i > 1 ? `<label><input type="checkbox" checked aria-label="Enable ${name}"><span>Online</span></label>` : ''}</div>`).join('')}</div>
 <div class="row simulation">${ai ? '<b>“What is a derivative?”</b>' : '<select aria-label="Incoming email"><option>No response</option><option>Out of office</option><option>Reply</option><option>Bounce</option></select><label>Day <b>7</b> <input type="range" min="0" max="14" value="7"></label>'}
 <button class="pill primary">${ai ? 'Send question' : 'Run sync'} →</button></div>
 <div class="receipt" role="status"></div>`;
  const flow = [...el.querySelectorAll('.node')],
    result = el.querySelector('.receipt'),
    day = el.querySelector('input[type=range]'),
    button = el.querySelector('.primary');
  let timer;
  function simulate() {
    clearTimeout(timer);
    flow.forEach((n) => (n.className = 'node'));
    const reply = el.querySelector('select')?.value;
    const status =
      reply === 'Bounce'
        ? 'Bounced'
        : reply === 'Reply'
          ? 'Replied'
          : day?.value >= 7
            ? 'Follow-up due'
            : 'Waiting';
    result.textContent = ai ? 'Validating question…' : 'Syncing sample thread…';
    let i = 0;
    function step() {
      const node = flow[i],
        bad = node.querySelector('input')?.checked === false;
      node.classList.add(bad ? 'fail' : 'pass');
      if (ai && i >= 2 && !bad) {
        result.textContent =
          nodes[i][0] + ' answered · A derivative measures the instantaneous rate of change of a function.';
        if (i > 2) earn('fallback');
        return;
      }
      if (bad) result.textContent = nodes[i][0] + ' offline · Trying the next provider…';
      if (++i < flow.length) {
        timer = setTimeout(step, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 390);
        return;
      }
      result.textContent = ai
        ? 'All three providers are unavailable. No answer returned.'
        : status +
          ' · ' +
          ({ Reply: 'A real response ends the reminder.', Bounce: 'Delivery failed. Check the address.' }[
            reply
          ] ||
            (reply === 'Out of office' ? 'Auto-reply ignored. ' : '') +
              (day.value >= 7
                ? 'At least 7 days since the last email.'
                : 7 - day.value + ' days until follow-up.'));
    }
    step();
  }
  if (day)
    day.oninput = () => {
      el.querySelector('label b').textContent = day.value;
      simulate();
    };
  el.querySelectorAll('select,input[type=checkbox]').forEach(
    (n) =>
      (n.onchange = () => {
        if (n.type === 'checkbox') n.nextElementSibling.textContent = n.checked ? 'Online' : 'Offline';
        simulate();
      }),
  );
  button.onclick = simulate;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (!result.textContent) simulate();
  });
  observer.observe(el);
  signal.addEventListener('abort', () => observer.disconnect());
  signal.addEventListener('abort', () => clearTimeout(timer));
}
