import { music, compose } from './music.js';
import { animator, architecture } from './playground.js';
import { calyxLab } from './calyx-lab.js';
import { extras, details, earn } from './details.js';
const $ = (s) => document.querySelector(s);
const dialog = $('#studio'),
  lab = $('#lab'),
  mini = $('#mini'),
  bells = window.Campanile;
const titles = {
  studio: 'Interactive collection',
  tower: 'Sather Tower',
  desk: 'My desk',
  music: 'Campanile songbook',
  compose: 'Keyboard',
  cardly: 'Cardly AI',
  mail: 'Cold Mail',
  animator: 'Animator playground',
  calyx: 'Calyx playground',
  dev: 'Developer mode',
  badges: 'Badges',
  crew: 'Cursor crew',
  typing: 'Typing sprint',
  ace: 'Sentinel',
};
// Use each slide's existing demo link to associate it with one inline panel.
// Keep inactive demos mounted so code edits and control settings survive a switch.
const carousel = $('[data-carousel]');
const playgrounds = $('#playgrounds');
const inlineProjects = {};
carousel.querySelectorAll('.cpanel').forEach((panel, index) => {
  const link = panel.querySelector('.studio-link[aria-controls]');
  if (!link) return;
  const section = document.getElementById(link.getAttribute('aria-controls'));
  inlineProjects[link.dataset.open] = { panel, section, index };
});
function showProject(panel) {
  let hasDemo = false;
  for (const project of Object.values(inlineProjects)) {
    project.section.hidden = project.panel !== panel;
    if (!project.section.hidden) hasDemo = true;
  }
  playgrounds.hidden = !hasDemo;
}
carousel.addEventListener('carousel:change', (event) => showProject(event.detail.panel));
showProject(carousel.querySelector('.cpanel.is-active'));
$('[data-back-to-carousel]').onclick = () => {
  carousel.querySelector('.pip[aria-current="true"]').focus({ preventScroll: true });
  carousel.querySelector('.carousel__bar').scrollIntoView({ block: 'center' });
};

let scope;
function home({ el }) {
  el.innerHTML = `<div class="gallery"><button data-open="tower"><img src="assets/studio/tower.webp" alt=""><span><small>01 / BERKELEY</small>Tour the <em>tower</em></span></button><button data-open="desk"><img src="assets/studio/desk.webp" alt=""><span><small>02 / AFTER HOURS</small>Explore my <em>desk</em></span></button></div>
 <div class="collection">${[
   ['music', 'Music', 'Songbook'],
   ['compose', 'Music', 'Play the bells'],
   ['animator', 'Animator', 'Code a drawing'],
   ['cardly', 'Cardly', 'Trace a request'],
   ['mail', 'Cold Mail', 'Test the inbox'],
   ['dev', 'Source', 'Developer mode'],
 ]
   .map(([k, a, b]) => `<button data-open="${k}"><small>${a}</small>${b} <span>↗</span></button>`)
   .join(
     '',
   )}</div><div class="row"><button data-open="crew">Meet the cursor crew</button><button data-open="badges">View badges ↗</button></div>`;
}
async function open(key, face) {
  if (!Object.hasOwn(titles, key)) return;
  if (Object.hasOwn(inlineProjects, key)) {
    if (dialog.open) dialog.close();
    const { section, index } = inlineProjects[key];
    if (window.Carousel.index() !== index) window.Carousel.go(index);
    section.focus({ preventScroll: true });
    playgrounds.scrollIntoView({ block: 'start' });
    return;
  }
  scope?.abort();
  scope = new AbortController();
  const ctx = { el: lab, signal: scope.signal, open, earn, key, face };
  if (!dialog.open) {
    dialog.showModal();
    document.dispatchEvent(new Event('studiochange'));
  }
  dialog.dataset.view = key;
  $('#studio-name').textContent = titles[key];
  lab.innerHTML = '<p role="status">Opening…</p>';
  dialog.scrollTop = 0;
  $('.lab-x').focus({ preventScroll: true });
  try {
    const fn =
      { studio: home, music, compose }[key] ||
      (['tower', 'desk'].includes(key) ? (await import('./models.js')).models : extras);
    if (!ctx.signal.aborted) await fn(ctx);
  } catch (e) {
    if (!ctx.signal.aborted) {
      console.error(e);
      lab.innerHTML =
        '<p>This view couldn’t load. <button data-open="studio">Return to the studio</button></p>';
    }
  }
}
dialog.addEventListener('close', () => {
  if (!dialog.open) {
    scope?.abort();
    lab.replaceChildren();
    document.dispatchEvent(new Event('studiochange'));
  }
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  }
});
$('.lab-x').onclick = () => dialog.close();
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]');
  if (!b) return;
  open(b.dataset.open, e.target.closest('[data-face]')?.dataset.face);
});
window.studioCommands = () => [
  ...[
    'studio',
    'tower',
    'desk',
    'music',
    'compose',
    'animator',
    'cardly',
    'mail',
    'dev',
    'badges',
    'crew',
  ].map((key) => ({
    g: 'Studio',
    i: 'i-spark',
    t: titles[key],
    k:
      key +
      ' ' +
      ({
        tower: 'cast bells campanile 3d',
        desk: '3d',
        cardly: 'architecture',
        mail: 'architecture',
        dev: 'inspector',
      }[key] || ''),
    run: () => open(key),
    later: true,
  })),
  ...bells.tracks.map((song, i) => ({
    g: 'Songbook',
    i: 'i-bell',
    t: song.title,
    k: 'song music cover',
    run: () => {
      bells.play(i);
      open('music');
    },
  })),
];
mini.lastElementChild.onclick = () => bells.stop();
function sync() {
  const { index, playing, time } = bells.state;
  mini.hidden = !playing && !time;
  mini.firstElementChild.textContent = (playing ? '♫  ' : 'Ⅱ  ') + bells.tracks[index].title.split(' (')[0];
  if (playing) earn('music');
}
document.addEventListener('carillon', sync);
details(open);

const signal = new AbortController().signal;
for (const key of ['cardly', 'mail']) architecture({ el: inlineProjects[key].section, key, earn, signal });
calyxLab({ el: $('#calyx-lab'), signal });
animator({ el: $('#drawing-editor'), earn, signal }).catch(() => {
  $('#drawing-editor').textContent = 'Unable to load the code examples. Refresh to try again.';
});

const loadTower = new IntersectionObserver(
  async ([entry]) => {
    if (!entry.isIntersecting) return;
    loadTower.disconnect();
    // Keep the illustrated tower in place until the model is ready.
    try {
      const { models } = await import('./models.js');
      models({ key: 'tower', el: $('#tower-live'), inline: true, signal, earn, open });
    } catch (error) {
      $('#tower-live').replaceChildren();
      console.warn('Keeping the illustrated tower', error);
    }
  },
  { rootMargin: '600px' },
);
loadTower.observe($('#campanile'));

function openLinkedProject() {
  const key = Object.keys(inlineProjects).find((k) => location.hash === '#' + inlineProjects[k].section.id);
  if (key) open(key);
}
window.addEventListener('hashchange', openLinkedProject);
const entry = new URLSearchParams(location.search).get('studio');
if (Object.hasOwn(titles, entry)) open(entry, new URLSearchParams(location.search).get('detail'));
else openLinkedProject();
