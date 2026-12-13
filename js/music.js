const bells = window.Campanile,
  tracks = bells.tracks;
const time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const midi = (f) => Math.round(69 + 12 * Math.log2(f / 440));
const name = (i) => tracks[i].title.split(' (')[0];
const artist = (i) => tracks[i].title.split(' (')[1]?.replace(/\)$/, '') || 'Sather Tower';
export function activeNotes() {
  const { index, time, playing } = bells.state;
  return playing
    ? tracks[index].notes.filter((n) => time >= n.at && time < n.at + 0.42).map((n) => midi(n.f))
    : [];
}
// Pin the two long arrangements next to the opening chime.
function order() {
  const indices = tracks.map((_, i) => i);
  const covers = indices.filter((i) => ['Love Sosa', 'Took Her to the O'].includes(name(i))).reverse();
  return [
    ...indices.filter((i) => name(i) === 'My recording'),
    0,
    ...covers,
    ...indices.filter((i) => i && !covers.includes(i) && name(i) !== 'My recording'),
  ];
}
function adjacent(i, direction) {
  const ids = order();
  return ids[(ids.indexOf(i) + direction + ids.length) % ids.length];
}
function cover(el, i) {
  const ctx = el.getContext('2d'),
    h = [219, 29, 348, 188, 155, 280, 228, 270, 185, 20, 4, 251, 155, 45][i];
  const sky = ctx.createLinearGradient(0, 0, 0, 45);
  sky.addColorStop(0, `hsl(${h},63%,14%)`);
  sky.addColorStop(0.6, `hsl(${h + 10},71%,57%)`);
  sky.addColorStop(1, '#ffbe6a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 48, 48);
  ctx.fillStyle = '#ffe3a1';
  for (let x = 0; x < 35; x++)
    ctx.fillRect((x * 71 + i * 5) % 48, Math.floor(Math.abs(Math.sin(x * 3.78 + i)) * 25), 1, 1);
  const sun = 12 + ((i * 11) % 23);
  for (let y = -7; y <= 7; y++) {
    let w = Math.round(Math.sqrt(49 - y * y));
    if (y < 3 || y % 2) ctx.fillRect(sun - w, 19 + y, w * 2, 1);
  }
  for (let j = 0; j < 2; j++)
    for (let x = 0; x < 48; x += 2) {
      const y = Math.floor(32 + 5 * j + Math.sin(i + x * 0.21 + j) * 4 + Math.sin(x * 31 + i) * 3);
      ctx.fillStyle = j ? '#090e20' : '#34254f';
      ctx.fillRect(x, y, 2, 50);
      if (x % 3 === 0) {
        ctx.fillStyle = '#ffcf76';
        ctx.fillRect(x, y + 2, 1, 1);
      }
    }
  ctx.fillStyle = '#101428';
  ctx.fillRect(31, 15, 6, 31);
  ctx.fillRect(30, 22, 8, 1);
  for (let k = 0; k < 9; k++) {
    let w = Math.floor(k / 3);
    ctx.fillRect(33 - w, 6 + k, 2 + 2 * w, 1);
  }
  ctx.fillStyle = '#fcd888';
  ctx.fillRect(32, 16, 1, 4);
  ctx.fillRect(34, 16, 1, 4);
  ctx.fillRect(32, 24, 3, 3);
}
const glyphs = {
  Play: 'M7 4 20 12 7 20Z',
  Pause: 'M8 5V19M16 5V19',
  Next: 'M5 5 15 12 5 19ZM19 5V19',
  Previous: 'M19 5 9 12 19 19ZM5 5V19',
  Shuffle: 'M3 6H6C12 6 12 18 18 18H21M18 15L21 18 18 21M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21L18 3M21 6L18 9',
  Repeat: 'M4 11V9Q4 6 7 6H20L16 2M20 6L16 10M20 13V15Q20 18 17 18H4L8 22M4 18L8 14',
};
function icon(n) {
  return `<svg class="icon" viewBox="0 0 24 24"><path d="${glyphs[n]}"/></svg>`;
}
export function player(el, signal, compact = false) {
  el.innerHTML = `<div class="now-art"><canvas class="album" width="48" height="48"></canvas><div><small></small><h3></h3></div></div>
 <canvas class="score" width="720" height="135" aria-hidden="true"></canvas>
 <div class="meter"><span></span><input type="range" min="0" step=".01" aria-label="Seek"><span></span></div>
 <div class="transport">${['Shuffle', 'Previous', 'Play', 'Next', 'Repeat'].map((n) => `<button aria-label="${n}" title="${n}" data-action="${n}">${icon(n)}</button>`).join('')}</div>
 <div class="mix"><label>Volume <input type="range" min="0" max="1" step=".01" value="${bells.state.volume}"></label><button class="copy">Copy link</button>${compact ? '<button data-open="music">All songs ↗</button>' : ''}</div>`;
  const $ = (q) => el.querySelector(q),
    seek = $('.meter input'),
    canvas = $('.score'),
    ctx = canvas.getContext('2d');
  const play = $('[data-action=Play]'),
    copy = $('.copy');
  let previous = -1,
    frame,
    last = 0;
  function refresh() {
    const { index, playing, time: t, repeat, shuffle } = bells.state;
    const song = tracks[index];
    if (previous !== index) {
      previous = index;
      cover($('.album'), index);
      $('h3').textContent = name(index);
      $('small').textContent = artist(index);
      seek.max = song.duration;
      $('.meter span:last-child').textContent = time(song.duration);
      copy.hidden = name(index) === 'My recording';
      copy.textContent = 'Copy link';
      document
        .querySelectorAll('.song')
        .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.track === index));
    }
    for (const [key, val] of Object.entries({ Shuffle: shuffle, Repeat: repeat }))
      $(`[data-action=${key}]`).setAttribute('aria-pressed', val);
    play.title = playing ? 'Pause' : 'Play';
    play.setAttribute('aria-label', play.title);
    play.innerHTML = icon(play.title);
    cancelAnimationFrame(frame);
    tick();
  }
  function tick(now) {
    const { index, time: t, playing } = bells.state;
    if (playing) frame = requestAnimationFrame(tick);
    if (now && now - last < 33) return;
    last = now || 0;
    if (!dragging) {
      seek.value = t;
      $('.meter span').textContent = time(t);
    }
    ctx.clearRect(0, 0, 720, 135);
    for (let i = 0; i < 720; i += 12) {
      ctx.fillStyle = '#293248';
      ctx.fillRect(i, 65, 4, 4);
    }
    for (const note of tracks[index].notes) {
      const x = 160 + (note.at - t) * 96;
      if (x < 0 || x > 720) continue;
      const y = 120 - (midi(note.f) - 37) * 2.1,
        lit = x <= 160 && x > 120;
      ctx.fillStyle = lit ? '#ffd468' : x <= 120 ? '#5a6882' : note.level === 1 ? '#779aff' : '#52698e';
      ctx.shadowColor = '#ffaa13';
      ctx.shadowBlur = lit ? 16 : 0;
      ctx.beginPath();
      ctx.roundRect(x, y, 16 * note.level + 5, 8, 4);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffc453';
    ctx.fillRect(160, 6, 2, 123);
  }
  seek.onchange = () => bells.seek(+seek.value);
  let dragging = false;
  seek.onpointerdown = () => (dragging = true);
  seek.onpointercancel = () => (dragging = false);
  seek.oninput = () => ($('.meter span').textContent = time(seek.value));
  seek.onpointerup = () => (dragging = false);
  $('.mix input').oninput = (e) => bells.volume(+e.target.value);
  $('.transport').onclick = (e) => {
    const { index, playing, shuffle } = bells.state;
    switch (e.target.closest('button')?.dataset.action) {
      case 'Play':
        playing ? bells.pause() : bells.play();
        break;
      case 'Shuffle':
        bells.shuffle();
        break;
      case 'Repeat':
        bells.repeat();
        break;
      case 'Next':
        shuffle ? bells.ring() : bells.play(adjacent(index, 1));
        break;
      case 'Previous':
        bells.play(adjacent(index, -1));
    }
  };
  copy.onclick = async () => {
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set('bell', name(bells.state.index));
    link.searchParams.set('studio', 'music');
    link.hash = 'campanile';
    try {
      await navigator.clipboard.writeText(link.href);
      copy.textContent = 'Copied ✓';
    } catch {
      prompt('Share this song', link.href);
    }
  };
  document.addEventListener('carillon', refresh, { signal });
  signal.addEventListener('abort', () => cancelAnimationFrame(frame));
  refresh();
}
export function music({ el, signal }) {
  el.innerHTML = `<div class="music-grid"><div class="player"></div><section class="library"><input type="search" placeholder="Search ${tracks.length} songs or artists" aria-label="Search songs or artists"><div class="songs">${tracks.map((t, i) => `<button class="song"><canvas width="48" height="48"></canvas><span>${name(i)}<small>${artist(i)}</small></span><small>${time(t.duration)}</small></button>`).join('')}<p hidden>No matching songs</p></div><div class="row"><button data-open="compose">Play the keyboard ↗</button><button data-open="tower">3D tower ↗</button></div></section></div>`;
  const rows = [...el.querySelectorAll('.song')];
  rows.forEach((b, i) => {
    b.dataset.track = i;
    cover(b.querySelector('canvas'), i);
    b.onclick = () => bells.play(i);
  });
  // Keep the full arrangements in view along with the opening chime.
  const songs = el.querySelector('.songs');
  songs.prepend(...order().map((i) => rows[i]));
  el.querySelector('input').oninput = (e) => {
    rows.forEach(
      (b, i) => (b.hidden = !tracks[i].title.toLowerCase().includes(e.target.value.trim().toLowerCase())),
    );
    el.querySelector('.songs p').hidden = rows.some((b) => !b.hidden);
  };
  player(el.querySelector('.player'), signal);
}
export function compose({ el, signal, earn }) {
  el.innerHTML = `<div class="row"><h3>Play the <em>carillon</em></h3><button data-open="music">Songbook ↗</button></div><p>Tap a key or use your keyboard. Record up to 30 seconds and replay your piece in the songbook.</p>
 <div class="keys"></div><div class="row"><button class="pill record">● Record</button><button class="pill hear" disabled>▶ Replay take</button><small role="status">Ready</small></div>`;
  const keys = 'awsedftgyhujkolp;',
    board = el.querySelector('.keys'),
    rec = el.querySelector('.record'),
    hear = el.querySelector('.hear'),
    status = el.querySelector('small');
  let white = 0,
    start = 0,
    take = [],
    timer,
    recording = false;
  bells.stop();
  function hit(i) {
    const midi = 60 + i;
    bells.key(midi);
    const key = board.children[i];
    key.classList.add('struck');
    setTimeout(() => key.classList.remove('struck'), 240);
    if (recording) {
      if (!take.length) start = performance.now();
      take.push({
        f: 440 * 2 ** ((midi - 69) / 12),
        at: (performance.now() - start) / 1000,
        pulse: true,
        level: 0.72,
      });
      if (take.length >= 240) finish();
    }
  }
  [...keys].forEach((k, i) => {
    const b = document.createElement('button'),
      black = [1, 3, 6, 8, 10].includes(i % 12);
    b.textContent = k;
    b.ariaLabel =
      ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'][i % 12] +
      (i < 12 ? '4' : '5');
    if (black) {
      b.className = 'black';
      b.style.left = white * 10 + '%';
    } else white++;
    b.onpointerdown = () => hit(i);
    b.onclick = (e) => {
      if (!e.detail) hit(i);
    };
    board.append(b);
  });
  document.addEventListener(
    'keydown',
    (e) => {
      const i = keys.indexOf(e.key.toLowerCase());
      if (i >= 0 && e.key.length === 1 && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) hit(i);
    },
    { signal },
  );
  function finish() {
    recording = false;
    clearInterval(timer);
    rec.textContent = '● Record';
    hear.disabled = !take.length;
    status.textContent = take.length ? take.length + ' notes · Saved for this visit' : 'No notes';
    if (take.length) {
      bells.record(take);
      earn('composer');
    }
  }
  rec.onclick = () => {
    if (recording) return finish();
    bells.stop();
    recording = true;
    take = [];
    start = performance.now();
    rec.textContent = '■ Finish';
    hear.disabled = true;
    status.textContent = 'Recording';
    timer = setInterval(() => {
      let t = (performance.now() - start) / 1000;
      status.textContent = time(t) + ' / 0:30';
      if (t >= 30) finish();
    }, 100);
  };
  hear.onclick = () => bells.record(take);
  signal.addEventListener('abort', () => clearInterval(timer));
}
