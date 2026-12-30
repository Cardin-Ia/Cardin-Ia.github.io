/* ==========================================================================
   Site interactions
   Navigation, the command menu, the live clock, counters, the education
   timeline, and a few design-tool touches: your own cursor tag, marquee
   selection, magnetic buttons, card spotlights and a photo tilt.
   Everything here works without crew.js, and listens to its events when it
   is there (crew:state, crew:reveal, crew:built).
   Contact details live in the HTML only; this file reads them from there.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var RESUME = 'assets/Cardin-Ia-Resume.pdf';
  var LINKEDIN = 'https://www.linkedin.com/in/cardin-ia';
  var GITHUB = 'https://github.com/Cardin-Ia';

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  var isMac = /mac|iphone|ipad|ipod/i.test(platform);

  /* ---------- helpers ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function icon(id) { return '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function crew() { return window.Crew || null; }
  function isTyping(el) { return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); }
  function smooth() { return reducedMotion.matches ? 'auto' : 'smooth'; }

  var copyButton = $('[data-copy]');
  var emailLink = $('.email-card__link');
  function emailAddress() { return copyButton ? copyButton.getAttribute('data-copy') || '' : ''; }

  /* ---------- toast ---------- */
  var toastEl = $('.toast');
  var toastTimer = 0;
  function toast(text, iconId) {
    if (!toastEl) return;
    toastEl.innerHTML = icon(iconId || 'i-check') + '<span></span>';
    toastEl.lastChild.textContent = text;
    toastEl.classList.toggle('toast--raised', !!$('.crew-hud.is-on'));
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  /* ---------- copy the email address ---------- */
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var back = document.activeElement;
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (back && back.focus) back.focus({ preventScroll: true });
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  /* If the browser won't copy, select the address so one keystroke does. */
  function selectAddress() {
    var text = emailLink && $('span', emailLink);
    var sel = window.getSelection && window.getSelection();
    if (!text || !sel) return;
    var range = document.createRange();
    range.selectNodeContents(text);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  function copyEmail() {
    var address = emailAddress();
    if (!address) return;
    copyText(address).then(function () {
      toast('Email address copied');
      if (!copyButton) return;
      copyButton.classList.add('is-copied');
      clearTimeout(copyButton._copied);
      copyButton._copied = setTimeout(function () { copyButton.classList.remove('is-copied'); }, 1800);
    }, function () {
      selectAddress();
      toast('Selected it for you: press ' + (isMac ? '⌘C' : 'Ctrl+C') + ' to copy', 'i-copy');
    });
  }
  if (copyButton) copyButton.addEventListener('click', copyEmail);

  /* ---------- the email menu ----------
     A mailto: link does nothing on a computer with no mail app set up, so
     every email button opens a small menu instead: write in Gmail, use the
     mail app, or copy the address. */
  function gmailUrl() { return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(emailAddress()); }
  function openGmail() { window.open(gmailUrl(), '_blank', 'noopener'); }
  var mailMenu = null, mailFrom = null;
  function closeMailMenu(refocus) {
    if (!mailMenu || mailMenu.hidden) return;
    var m = mailMenu, from = mailFrom;
    m.classList.remove('is-on');
    clearTimeout(m._hide);
    m._hide = setTimeout(function () { m.hidden = true; }, reducedMotion.matches ? 0 : 200);
    mailFrom = null;
    if (from) {
      from.setAttribute('aria-expanded', 'false');
      if (refocus && from.getClientRects().length) from.focus({ preventScroll: true });
    }
  }
  function buildMailMenu() {
    mailMenu = document.createElement('div');
    mailMenu.className = 'mail-menu';
    mailMenu.id = 'mail-menu';
    mailMenu.hidden = true;
    mailMenu.setAttribute('role', 'menu');
    mailMenu.setAttribute('aria-label', 'Email Cardin');
    mailMenu.innerHTML =
      '<p class="mail-menu__addr" aria-hidden="true"></p>' +
      '<a role="menuitem" href="' + esc(gmailUrl()) + '" target="_blank" rel="noopener" data-act="gmail">' + icon('i-mail') + '<span>Write in Gmail</span>' + icon('i-arrow-up-right') + '</a>' +
      '<a role="menuitem" href="mailto:' + esc(emailAddress()) + '" data-act="app">' + icon('i-arrow-right') + '<span>Open my mail app</span></a>' +
      '<button role="menuitem" type="button" data-act="copy">' + icon('i-copy') + '<span>Copy address</span></button>';
    $('.mail-menu__addr', mailMenu).textContent = emailAddress();
    document.body.appendChild(mailMenu);
    mailMenu.addEventListener('click', function (e) {
      var item = e.target.closest('[data-act]');
      if (!item) return;
      if (item.getAttribute('data-act') === 'copy') copyEmail();
      setTimeout(function () { closeMailMenu(false); }, 0);
    });
    mailMenu.addEventListener('keydown', function (e) {
      var items = $$('[role="menuitem"]', mailMenu), k = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        items[(k + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        closeMailMenu(true);
      } else if (e.key === 'Tab') {
        closeMailMenu(false);
      }
    });
  }
  function openMailMenu(from) {
    if (!emailAddress()) return false;
    if (!mailMenu) buildMailMenu();
    if (mailFrom === from && !mailMenu.hidden) { closeMailMenu(true); return true; }
    closeMailMenu(false);
    mailFrom = from;
    from.setAttribute('aria-haspopup', 'menu');
    from.setAttribute('aria-expanded', 'true');
    from.setAttribute('aria-controls', 'mail-menu');
    clearTimeout(mailMenu._hide);
    mailMenu.hidden = false;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var r = from.getBoundingClientRect(), w = mailMenu.offsetWidth, h = mailMenu.offsetHeight;
    if (!r.width && !r.height) r = { left: vw / 2, width: 0, top: vh / 2 - h / 2 - 10, bottom: vh / 2 - h / 2 - 10 }; // its menu just closed
    var below = r.bottom + 10 + h < vh - 8;
    var left = clamp(r.left + r.width / 2 - w / 2, 10, vw - w - 10);
    mailMenu.style.left = left + 'px';
    mailMenu.style.top = (below ? r.bottom + 10 : r.top - 10 - h) + 'px';
    mailMenu.style.setProperty('--ox', (r.left + r.width / 2 - left) + 'px');
    mailMenu.classList.toggle('is-above', !below);
    void mailMenu.offsetWidth;
    mailMenu.classList.add('is-on');
    $('[role="menuitem"]', mailMenu).focus({ preventScroll: true });
    return true;
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (a && !(mailMenu && mailMenu.contains(a))) {
      if (openMailMenu(a)) e.preventDefault();
      return;
    }
    if (mailMenu && !mailMenu.hidden && !mailMenu.contains(e.target)) closeMailMenu(false);
  });
  window.addEventListener('resize', function () { closeMailMenu(false); });
  window.addEventListener('scroll', function () {
    if (mailFrom && mailMenu && !mailMenu.hidden) {
      var r = mailFrom.getBoundingClientRect();
      if (r.bottom < -20 || r.top > window.innerHeight + 20) closeMailMenu(false);
    }
  }, { passive: true });

  /* ---------- the year and Berkeley's local time ---------- */
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  var clocks = $$('[data-clock]');
  var clockFmt = null;
  try {
    clockFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
    });
  } catch (e) { clockFmt = null; }
  function tickClock() {
    if (!clockFmt) return;
    var now = new Date();
    var text = clockFmt.format(now);
    clocks.forEach(function (c) {
      if (c.textContent !== text) c.textContent = text;
      c.setAttribute('datetime', now.toISOString());
    });
  }
  if (clocks.length) { tickClock(); setInterval(tickClock, 15000); }

  /* ---------- navigation: progress, active section, grid parallax ---------- */
  var nav = $('[data-nav]');
  var progressBar = $('.progress');
  var bg = $('.bg');
  var timeline = $('[data-timeline]');
  var linkBar = $('.nav__links');
  var pill = $('.nav__pill');
  var pairs = $$('.nav__links a').map(function (a) {
    return { link: a, section: document.getElementById(a.hash.slice(1)) };
  }).filter(function (p) { return p.section; });
  var currentLink = null, hoverLink = null, pillShown = false;

  function placePill(link) {
    if (!pill || !linkBar || !linkBar.getClientRects().length) return;
    if (!link) { pill.style.opacity = '0'; pillShown = false; return; }
    var x = link.offsetLeft + 'px', w = link.offsetWidth + 'px';
    if (!pillShown) {
      /* Appear in place rather than sliding in from the left edge. */
      pill.style.transition = 'none';
      pill.style.transform = 'translateX(' + x + ')';
      pill.style.width = w;
      void pill.offsetWidth;
      pill.style.transition = '';
      pillShown = true;
    }
    pill.style.transform = 'translateX(' + x + ')';
    pill.style.width = w;
    pill.style.opacity = '1';
  }
  function setActive(pair) {
    var link = pair ? pair.link : null;
    if (link === currentLink) return;
    if (currentLink) currentLink.removeAttribute('aria-current');
    if (link) link.setAttribute('aria-current', 'true');
    currentLink = link;
    if (!hoverLink) placePill(link);
  }
  pairs.forEach(function (p) {
    p.link.addEventListener('pointerenter', function () { hoverLink = p.link; placePill(p.link); });
  });
  if (linkBar) linkBar.addEventListener('pointerleave', function () { hoverLink = null; placePill(currentLink); });

  var scrollRaf = 0;
  function onScroll() { if (!scrollRaf) scrollRaf = requestAnimationFrame(scrollFrame); }
  function scrollFrame() {
    scrollRaf = 0;
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight;
    var max = root.scrollHeight - vh;

    /* reads */
    var active = null;
    if (pairs.length && max > 0 && y >= max - 4) active = pairs[pairs.length - 1];
    else {
      for (var i = 0; i < pairs.length; i++) {
        if (pairs[i].section.getBoundingClientRect().top <= vh * 0.42) active = pairs[i];
      }
    }
    var tp = -1;
    if (timeline) {
      var r = timeline.getBoundingClientRect();
      tp = clamp((vh * 0.66 - r.top) / Math.max(1, r.height), 0, 1);
    }
    var under = you && hasMouse && !mqOn ? document.elementFromPoint(mx, my) : null;

    /* writes */
    if (nav) nav.classList.toggle('is-scrolled', y > 8);
    if (progressBar) progressBar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : '0');
    if (bg && !reducedMotion.matches) bg.style.setProperty('--grid-y', ((((-y * 0.18) % 28) + 28) % 28).toFixed(2) + 'px');
    if (tp >= 0) timeline.style.setProperty('--tp', tp.toFixed(4));
    setActive(active);
    if (under) { lastTarget = under; updateYou(); }
    if (mqOn) drawMarquee();
    else if (fading.length) clearFading();
  }

  /* ---------- mobile menu ---------- */
  var toggle = $('.nav__toggle');
  var menu = $('#menu');
  var mainEl = $('main');
  var footerEl = $('.footer');
  function menuOpen() { return !!menu && !menu.hidden; }
  function setMenu(open, returnFocus) {
    if (!menu || !toggle || open === menuOpen()) return;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    root.classList.toggle('menu-open', open);
    [mainEl, footerEl].forEach(function (n) { if (n) n.inert = open; });
    if (open) {
      var first = $('a', menu);
      if (first) first.focus();
    } else if (returnFocus) {
      toggle.focus();
    }
  }
  if (menu && toggle) {
    $$('.menu__links a', menu).forEach(function (a, i) { a.style.setProperty('--i', i); });
    toggle.addEventListener('click', function () { setMenu(!menuOpen()); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  }

  /* ---------- command menu ---------- */
  var palette = $('.palette');
  var palInput = palette ? $('input', palette) : null;
  var palList = palette ? $('#palette-list', palette) : null;
  var palEmpty = palette ? $('.palette__empty', palette) : null;
  var palItems = [];
  var palSel = 0;
  var palReturn = null;

  function go(id) {
    return function () {
      var el = document.getElementById(id);
      if (!el) return;
      if (window.Rift) { window.Rift.jump(el); return; }   /* far jumps go by pixel wipe */
      el.scrollIntoView({ behavior: smooth(), block: 'start' });
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    };
  }
  function openUrl(url) {
    return function () { window.open(url, '_blank', 'noopener'); };
  }
  function downloadResume() {
    var a = document.createElement('a');
    a.href = RESUME;
    a.download = 'Cardin-Ia-Resume.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  function buildIsOff() {
    try { return localStorage.getItem('crew:off') === '1'; } catch (e) { return false; }
  }
  function setBuildOff(off) {
    try {
      if (off) localStorage.setItem('crew:off', '1');
      else localStorage.removeItem('crew:off');
    } catch (e) { /* private mode: the choice only lasts this visit */ }
    var c = crew();
    if (off && c && c.isBusy()) c.skip();
    if (off && window.Fx) window.Fx.done();
    toast(off ? 'The build animation is off on this device' : 'The build animation is back on', off ? 'i-eye-off' : 'i-spark');
  }

  function commands() {
    var c = crew();
    var list = [
      { g: 'Go to', i: 'i-arrow-right', t: 'About', h: '01', k: 'who bio story intro', run: go('about'), later: true },
      { g: 'Go to', i: 'i-arrow-right', t: 'Projects', h: '02', k: 'work built portfolio cardly cold mail animator', run: go('work'), later: true },
      { g: 'Go to', i: 'i-arrow-right', t: 'Experience', h: '03', k: 'jobs work csua eco clean roles', run: go('experience'), later: true },
      { g: 'Go to', i: 'i-arrow-right', t: 'Leadership & service', h: '04', k: 'interact club awards honors scholarships volunteer karate', run: go('leadership'), later: true },
      { g: 'Go to', i: 'i-arrow-right', t: 'Education', h: '05', k: 'berkeley school courses coursework gpa clovis campanile sather tower', run: go('education'), later: true },
      { g: 'Go to', i: 'i-arrow-right', t: 'Contact', h: '06', k: 'email hire reach out', run: go('contact'), later: true }
    ];
    if (emailAddress()) {
      list.push({ g: 'Contact', i: 'i-copy', t: 'Copy my email address', h: emailAddress(), k: 'clipboard gmail contact', run: copyEmail });
    }
    if (emailLink) {
      list.push({ g: 'Contact', i: 'i-mail', t: 'Write me an email in Gmail', k: 'mail gmail message contact send', run: openGmail });
    }
    list.push(
      { g: 'Contact', i: 'i-linkedin', t: 'LinkedIn', h: 'in/cardin-ia', k: 'profile connect contact', run: openUrl(LINKEDIN) },
      { g: 'Contact', i: 'i-github', t: 'GitHub', h: '@Cardin-Ia', k: 'code repos source', run: openUrl(GITHUB) },
      { g: 'Resume', i: 'i-file', t: 'Open my resume', h: 'PDF', k: 'cv', run: openUrl(RESUME) },
      { g: 'Resume', i: 'i-download', t: 'Download my resume', k: 'cv pdf save', run: downloadResume },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Cardly', h: 'cardly.study', k: 'ap flashcards study', run: openUrl('https://cardly.study') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Pharos', h: 'dashboard + buddies', k: 'widgets desktop notifications lighthouse electron playwright', run: openUrl('https://cardin-ia.github.io/pharos/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Airshed', h: 'airshed.pages.dev', k: 'air quality map california fresno smoke aqi', run: openUrl('https://airshed.pages.dev') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Calyx', h: 'digital herbarium', k: 'flowers particles ascii three webgl bouquet letter', run: openUrl('https://cardin-ia.github.io/calyx/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Nullverse', h: 'lyric studio', k: 'lyrics video karaoke music code song', run: openUrl('https://cardin-ia.github.io/nullverse/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Cold Mail web app', h: 'sign in with Google', k: 'email tracker gmail use', run: openUrl('https://cold-email-tracker-wl5j.onrender.com/my/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Cold Mail demo', h: 'fake data', k: 'email tracker fastapi gmail', run: openUrl('https://cold-email-tracker-wl5j.onrender.com') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Animator', h: 'github.io', k: 'language interpreter animation', run: openUrl('https://cardin-ia.github.io/animator/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'MonkeyNotes', h: 'github.io', k: 'typing notes game', run: openUrl('https://cardin-ia.github.io/MonkeyNotes/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Future Investors Club leaderboard', h: 'Live site', k: 'fic stocks investing', run: openUrl('https://cardin-ia.github.io/Future-Investors-Club/') },
      { g: 'Projects', i: 'i-arrow-up-right', t: 'Eco Clean Surface Care', h: 'ecocleansurfacecare.com', k: 'business website family', run: openUrl('https://ecocleansurfacecare.com') }
    );
    if (document.getElementById('campanile')) {
      list.push({ g: 'This page', i: 'i-bell', t: 'Ring the Campanile bells', h: 'sound on', k: 'berkeley sather tower carillon clock chime campanile',
        run: function () {
          go('campanile')();
          setTimeout(function () { if (window.Campanile) window.Campanile.ring(); }, 700);
        }, later: true });
    }
    if (c) {
      list.push({ g: 'This page', i: 'i-replay', t: 'Replay the build', k: 'animation cursors crew restart', run: c.replayFromTop, later: true });
      if (c.isBusy()) list.push({ g: 'This page', i: 'i-x', t: 'Skip the build', h: 'esc', k: 'stop animation cursors', run: c.skip });
      list.push(buildIsOff()
        ? { g: 'This page', i: 'i-spark', t: 'Turn the build animation back on', h: 'this device', k: 'cursors crew motion enable', run: function () { setBuildOff(false); } }
        : { g: 'This page', i: 'i-eye-off', t: 'Turn off the build animation', h: 'this device', k: 'cursors crew motion disable reduce', run: function () { setBuildOff(true); } });
    }
    if (window.studioCommands) list.push.apply(list, window.studioCommands());
    return list;
  }

  function renderPalette() {
    var q = palInput.value.trim().toLowerCase();
    var terms = q.split(/\s+/).filter(Boolean);
    palItems = commands().filter(function (c) {
      var hay = (c.t + ' ' + (c.h || '') + ' ' + (c.k || '') + ' ' + c.g).toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
    var html = '';
    var group = null;
    var gi = 0;
    palItems.forEach(function (c, i) {
      if (c.g !== group) {
        if (group !== null) html += '</div>';
        group = c.g;
        html += '<div class="palette__section" role="group" aria-labelledby="pal-g' + gi + '">' +
          '<div class="palette__group" id="pal-g' + gi + '">' + esc(group) + '</div>';
        gi++;
      }
      html += '<div class="palette__item" role="option" id="pal-' + i + '" data-i="' + i + '" aria-selected="false">' +
        icon(c.i) + '<span>' + esc(c.t) + '</span>' + (c.h ? '<span class="palette__hint">' + esc(c.h) + '</span>' : '') + '</div>';
    });
    if (group !== null) html += '</div>';
    palList.innerHTML = html;
    if (palEmpty) {
      palEmpty.hidden = palItems.length > 0;
      palEmpty.textContent = palItems.length ? '' : 'Nothing matches “' + palInput.value.trim() + '”.';
    }
    selectItem(0, false);
  }

  function selectItem(i, fromPointer) {
    var opts = $$('.palette__item', palList);
    if (!opts.length) { palInput.removeAttribute('aria-activedescendant'); return; }
    palSel = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) { o.setAttribute('aria-selected', k === palSel ? 'true' : 'false'); });
    palInput.setAttribute('aria-activedescendant', opts[palSel].id);
    if (!fromPointer) opts[palSel].scrollIntoView({ block: 'nearest' });
  }

  function runItem(i) {
    var c = palItems[i];
    if (!c) return;
    closePalette();
    /* Scrolling waits a frame so it isn't undone by focus going back to
       where it was; links open right away so popup blockers allow them. */
    if (c.later) requestAnimationFrame(function () { c.run(); });
    else c.run();
  }

  function openPalette() {
    if (!palette || palette.open) return;
    setMenu(false);
    palReturn = document.activeElement;
    palInput.value = '';
    renderPalette();
    if (typeof palette.showModal === 'function') palette.showModal();
    else palette.setAttribute('open', '');
    palInput.focus();
  }
  function closePalette() {
    if (!palette || !palette.open) return;
    if (typeof palette.close === 'function') palette.close();
    else palette.removeAttribute('open');
  }

  if (palette && palInput && palList) {
    palInput.addEventListener('input', renderPalette);
    palInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); selectItem(palSel + 1, false); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); selectItem(palSel - 1, false); }
      else if (e.key === 'PageDown') { e.preventDefault(); selectItem(Math.min(palSel + 5, palItems.length - 1), false); }
      else if (e.key === 'PageUp') { e.preventDefault(); selectItem(Math.max(palSel - 5, 0), false); }
      else if (e.key === 'Enter') { e.preventDefault(); runItem(palSel); }
    });
    palList.addEventListener('pointermove', function (e) {
      var o = e.target.closest('.palette__item');
      if (!o) return;
      var i = +o.getAttribute('data-i');
      if (i !== palSel) selectItem(i, true);
    });
    palList.addEventListener('click', function (e) {
      var o = e.target.closest('.palette__item');
      if (o) runItem(+o.getAttribute('data-i'));
    });
    /* A click on the dimmed backdrop lands on the dialog itself. */
    palette.addEventListener('click', function (e) { if (e.target === palette) closePalette(); });
    palette.addEventListener('close', function () {
      var a = document.activeElement;
      if ((!a || a === document.body || palette.contains(a)) && palReturn && palReturn.isConnected && palReturn.focus) {
        palReturn.focus({ preventScroll: true });
      }
      palReturn = null;
    });
  }
  $$('[data-palette-open]').forEach(function (b) { b.addEventListener('click', openPalette); });

  var cmdButton = $('.nav__cmd');
  if (cmdButton) {
    if (!isMac) cmdButton.innerHTML = '<span>Ctrl</span><span>K</span>';
    cmdButton.setAttribute('aria-keyshortcuts', isMac ? 'Meta+K' : 'Control+K');
    cmdButton.setAttribute('data-cursor', 'command menu · ' + (isMac ? '⌘K' : 'Ctrl K'));
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (document.querySelector("#studio[open]")) return;
    var k = e.key;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (k === 'k' || k === 'K')) {
      if (!palette) return;
      e.preventDefault();
      if (palette.open) closePalette(); else openPalette();
      return;
    }
    if (k === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target) && palette && !palette.open) {
      e.preventDefault();
      openPalette();
      return;
    }
    if (k === 'Escape') {
      if (mqPending) cancelMarquee();
      if (menuOpen()) setMenu(false, true);
    }
  });

  /* ---------- pointer effects (mouse only) ---------- */
  var mx = -999, my = -999, hasMouse = false, lastTarget = null, mouseRaf = 0, lastScene = null;
  var SPOT = '.lead-card, .role, .award, .edu';

  var you = null, youLabel = '', crewBusy = false;
  if (finePointer.matches) {
    you = document.createElement('div');
    you.className = 'you';
    you.setAttribute('aria-hidden', 'true');
    document.body.appendChild(you);
  }
  /* Your own name tag: "you" while the crew is building, or a hint for what
     a click will do over links that have one. */
  function updateYou() {
    if (!you) return;
    var t = !mqOn && lastTarget && lastTarget.closest ? lastTarget.closest('[data-cursor]') : null;
    var label = t ? t.getAttribute('data-cursor') : (crewBusy && !mqOn ? 'you' : '');
    if (!hasMouse) label = '';
    if (label !== youLabel) {
      youLabel = label;
      if (label) you.textContent = label;
      you.classList.toggle('is-on', !!label);
    }
    you.style.transform = 'translate3d(' + (mx + 14) + 'px,' + (my + 20) + 'px,0)';
  }

  function mouseFrame() {
    mouseRaf = 0;
    if (bg) {
      bg.style.setProperty('--mx', mx + 'px');
      bg.style.setProperty('--my', my + 'px');
    }
    var card = lastTarget && lastTarget.closest ? lastTarget.closest(SPOT) : null;
    if (card) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--x', Math.round(mx - r.left) + 'px');
      card.style.setProperty('--y', Math.round(my - r.top) + 'px');
      /* and leans toward the pointer */
      card.style.setProperty('--px', clamp((mx - r.left) / r.width - 0.5, -0.5, 0.5).toFixed(3));
      card.style.setProperty('--py', clamp((my - r.top) / r.height - 0.5, -0.5, 0.5).toFixed(3));
    }
    /* The Campanile's layers part as the pointer crosses it. */
    var scene = lastTarget && lastTarget.closest ? lastTarget.closest('.campanile') : null;
    if (scene !== lastScene) {
      if (lastScene) { lastScene.style.removeProperty('--cpx'); lastScene.style.removeProperty('--cpy'); }
      lastScene = scene;
    }
    if (scene && !reducedMotion.matches && !scene.classList.contains('is-scrubbing')) {
      var sr = scene.getBoundingClientRect();
      scene.style.setProperty('--cpx', clamp((mx - sr.left) / sr.width - 0.5, -0.5, 0.5).toFixed(3));
      scene.style.setProperty('--cpy', clamp((my - sr.top) / sr.height - 0.5, -0.5, 0.5).toFixed(3));
    }
    updateYou();
  }

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX;
    my = e.clientY;
    hasMouse = true;
    lastTarget = e.target;
    if (!mouseRaf) mouseRaf = requestAnimationFrame(mouseFrame);
    if (mqPending) moveMarquee(e);
  }, { passive: true });
  document.addEventListener('mouseout', function (e) {
    if (e.relatedTarget) return;
    hasMouse = false;
    mx = my = -999;
    if (!mouseRaf) mouseRaf = requestAnimationFrame(mouseFrame);
  });
  document.addEventListener('crew:state', function (e) {
    crewBusy = !!(e.detail && e.detail.busy);
    updateYou();
  });

  /* Magnetic buttons lean toward the pointer. */
  $$('.magnetic').forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reducedMotion.matches) return;
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.setProperty('--tx', (clamp(dx, -1, 1) * 7).toFixed(1) + 'px');
      el.style.setProperty('--ty', (clamp(dy, -1, 1) * 5).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', function () {
      el.style.removeProperty('--tx');
      el.style.removeProperty('--ty');
    });
  });

  /* The photo tilts toward the pointer, with a soft glare. */
  var tilt = $('[data-tilt]');
  if (tilt && tilt.parentElement) {
    var figure = tilt.parentElement;
    figure.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reducedMotion.matches) return;
      var r = tilt.getBoundingClientRect();
      var px = clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5;
      var py = clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
      tilt.style.setProperty('--ry', (px * 9).toFixed(2) + 'deg');
      tilt.style.setProperty('--rx', (-py * 7).toFixed(2) + 'deg');
      tilt.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%');
    });
    figure.addEventListener('pointerleave', function () {
      ['--rx', '--ry', '--gx'].forEach(function (v) { tilt.style.removeProperty(v); });
    });
  }

  /* ---------- the portrait's orbit ----------
     A ring of tools circles the photo in 3D. The far half of the ring passes
     under the photo and the near half over it, chips grow as they come
     closer, and the pointer tips the plane of the ring. */
  (function () {
    var orbit = $('[data-orbit]');
    var box = orbit && orbit.parentElement;
    var photo = box && $('.hero__photo', box);
    if (!photo) return;
    var items = $$('.orbit__item', orbit);
    var back = $('.orbit__ring--back path', orbit);
    var front = $('.orbit__ring--front path', orbit);
    var n = items.length, TAU = Math.PI * 2, LAP = 38000;
    var W = 0, H = 0, D = 0, R = 0, cx = 0, cy = 0, sizes = [];
    var spin = 0.25, rate = 1, rateGoal = 1;
    var inc = 15, roll = -9, incGoal = 15, rollGoal = -9;
    var introAt = -1, onScreen = true, raf = 0, last = 0, ringKey = '';

    function measure() {
      W = box.clientWidth;
      H = box.clientHeight;
      D = photo.offsetWidth;
      sizes = items.map(function (el) { return [el.offsetWidth, el.offsetHeight]; });
      var half = Math.max.apply(null, sizes.map(function (s) { return s[0]; })) / 2;
      var r = box.getBoundingClientRect();
      var room = Math.min(r.left, root.clientWidth - r.right);   // space left before the screen edge
      R = Math.max(D / 2 + 6, Math.min(D / 2 + half + 8, W / 2 + room - half - 4));
      cx = W / 2;
      cy = H / 2 + D * 0.08;                                     // a little low, so chips pass under the chin
      ringKey = '';
    }

    /* A point on the ring: it lies flat, seen from a little above (inc), then
       rolled (roll). near > 0 means in front of the photo. */
    function at(theta, radius) {
      var a = inc * Math.PI / 180, f = roll * Math.PI / 180;
      var z = radius * Math.sin(theta);
      var depth = z * Math.cos(a);
      var s = 1 / (1 - depth / (radius * 5.5));
      var x = radius * Math.cos(theta) * s, y = z * Math.sin(a) * s;
      return { x: cx + x * Math.cos(f) - y * Math.sin(f), y: cy + x * Math.sin(f) + y * Math.cos(f), s: s, near: depth / radius };
    }
    function arc(from, to, radius) {
      var d = '';
      for (var i = 0; i <= 48; i++) {
        var p = at(from + (to - from) * i / 48, radius);
        d += (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      }
      return d;
    }
    function backOut(t) { var c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

    function draw(now) {
      var t = introAt < 0 ? 0 : reducedMotion.matches ? 1 : clamp((now - introAt) / 1500, 0, 1);
      var e = 1 - Math.pow(1 - t, 3);
      var radius = R * (0.7 + 0.3 * e);                        // the ring opens out from the photo
      var key = inc.toFixed(2) + '|' + roll.toFixed(2) + '|' + radius.toFixed(1);
      if (key !== ringKey) {
        ringKey = key;
        front.setAttribute('d', arc(0, Math.PI, radius));
        back.setAttribute('d', arc(Math.PI, TAU, radius));
      }
      orbit.style.setProperty('--ring', e.toFixed(3));
      for (var i = 0; i < n; i++) {
        var p = at(spin + i * TAU / n, radius);
        var ti = clamp((t - i * 0.07) / 0.5, 0, 1);              // chips pop on one after another
        var el = items[i], near = p.near > 0;
        var scale = p.s * (ti < 1 ? Math.max(0, backOut(ti)) : 1);
        el.style.transform = 'translate3d(' + (p.x - sizes[i][0] / 2).toFixed(1) + 'px,' + (p.y - sizes[i][1] / 2).toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')';
        /* A chip that slips behind the photo fades out first rather than
           showing a sliver; on narrow screens one can also cross the photo's
           edge on its way round, so it fades back in as it comes forward. */
        var w2 = sizes[i][0] / 2, h2 = sizes[i][1] / 2;
        var nx = clamp(cx, p.x - w2, p.x + w2) - cx, ny = clamp(H / 2, p.y - h2, p.y + h2) - H / 2;
        var cover = clamp((D / 2 + 14 - Math.sqrt(nx * nx + ny * ny)) / 18, 0, 1);
        var seen = near ? 1 - cover * (1 - clamp(p.near / 0.35, 0, 1)) : 1 - cover;
        el.style.opacity = ((0.4 + 0.6 * (p.near + 1) / 2) * seen * clamp(ti * 1.8, 0, 1)).toFixed(3);
        if (el._near !== near) { el._near = near; el.classList.toggle('is-near', near); }
      }
      return t;
    }

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min(now - last, 64) : 16;
      if (root.classList.contains('freeze-orbit')) return;
      last = now;
      var k = 1 - Math.exp(-dt / 280);
      inc += (incGoal - inc) * k;
      roll += (rollGoal - roll) * k;
      rate += (rateGoal - rate) * (1 - Math.exp(-dt / 500));
      var t = introAt < 0 ? 1 : clamp((now - introAt) / 1500, 0, 1);
      spin += TAU / LAP * dt * rate * (1 + 9 * Math.pow(1 - t, 3));  // flung in fast, then cruising
      draw(now);
      kick();
    }
    function kick() {
      if (raf || introAt < 0 || reducedMotion.matches || !onScreen || document.hidden) { last = 0; return; }
      raf = requestAnimationFrame(frame);
    }
    document.addEventListener("orbit:resume", kick);
    function start() {
      introAt = performance.now();
      if (reducedMotion.matches) draw(introAt);
      kick();
    }

    measure();
    draw(0);
    var c = crew();
    if (!(c && c.isActive()) || photo.classList.contains('is-built')) start();
    photo.addEventListener('crew:built', function (e) { if (e.target === photo) start(); });
    /* A replay of the build takes the photo down again: the ring goes with it. */
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (!photo.classList.contains('is-built') && c && c.isActive()) { introAt = -1; draw(0); }
      }).observe(photo, { attributes: true, attributeFilter: ['class'] });
    }

    if (window.ResizeObserver) new ResizeObserver(function () { measure(); draw(performance.now()); }).observe(box);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); draw(performance.now()); });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        kick();
      }).observe(box);
    }
    document.addEventListener('visibilitychange', kick);
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', function () { draw(performance.now()); kick(); });

    var hero = box.closest('.hero') || box;
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = box.getBoundingClientRect();
      var px = clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1);
      var py = clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1);
      incGoal = 15 + py * 9;
      rollGoal = -9 + px * 7;
    });
    hero.addEventListener('pointerleave', function () { incGoal = 15; rollGoal = -9; });
    photo.addEventListener('pointerenter', function () { rateGoal = 0.25; });
    photo.addEventListener('pointerleave', function () { rateGoal = 1; });
  })();

  /* ---------- marquee selection, like a design tool ---------- */
  var BARE = 'body, main, .section, .hero, .container, .carousel, .carousel__panels, .carousel__bar, .projects__foot, .lead-grid, .awards, .edu-grid, .split, ' +
    '.about__grid, .section__head, .contact__inner, .stats, .timeline, .footer';
  var selLayer = null, mqEl = null, mqSize = null;
  var mqPending = false, mqOn = false, mqStart = null, mqPoint = null;
  var boxes = new Map();
  var fading = [];

  function ensureLayer() {
    if (selLayer) return;
    selLayer = document.createElement('div');
    selLayer.className = 'select-layer';
    selLayer.setAttribute('aria-hidden', 'true');
    mqEl = document.createElement('div');
    mqEl.className = 'marquee';
    mqEl.innerHTML = '<span class="marquee__size"></span>';
    mqSize = mqEl.firstChild;
    document.body.appendChild(selLayer);
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (e.clientX >= root.clientWidth || e.clientY >= root.clientHeight) return; // the scrollbar
    var t = e.target;
    if (!(t === root || (t.matches && t.matches(BARE)))) return;
    mqPending = true;
    mqStart = { x: e.clientX + window.scrollX, y: e.clientY + window.scrollY };
    mqPoint = { x: e.clientX, y: e.clientY };
  });
  document.addEventListener('selectstart', function (e) { if (mqPending) e.preventDefault(); });
  window.addEventListener('pointerup', endMarquee);
  window.addEventListener('pointercancel', cancelMarquee);
  window.addEventListener('blur', cancelMarquee);

  function moveMarquee(e) {
    mqPoint = { x: e.clientX, y: e.clientY };
    if (!mqOn) {
      var dx = e.clientX + window.scrollX - mqStart.x;
      var dy = e.clientY + window.scrollY - mqStart.y;
      if (dx * dx + dy * dy < 36) return;
      ensureLayer();
      clearFading();
      mqOn = true;
      root.classList.add('is-marquee');
      var s = window.getSelection && window.getSelection();
      if (s && s.removeAllRanges) s.removeAllRanges();
      selLayer.appendChild(mqEl);
      updateYou();
    }
    drawMarquee();
  }

  function drawMarquee() {
    if (!mqOn) return;
    var sx = mqStart.x - window.scrollX, sy = mqStart.y - window.scrollY;
    var x = Math.min(sx, mqPoint.x), y = Math.min(sy, mqPoint.y);
    var w = Math.abs(mqPoint.x - sx), h = Math.abs(mqPoint.y - sy);
    mqEl.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    mqEl.style.width = w + 'px';
    mqEl.style.height = h + 'px';
    mqSize.textContent = Math.round(w) + ' × ' + Math.round(h);

    var hits = [];
    $$('[data-select]').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.right > x && r.left < x + w && r.bottom > y && r.top < y + h) hits.push({ el: el, r: r });
    });
    var keep = new Set();
    hits.forEach(function (hit) {
      var box = boxes.get(hit.el);
      if (!box) {
        box = document.createElement('div');
        box.className = 'sel';
        box.innerHTML = '<i></i><i></i><i></i><i></i>';
        selLayer.appendChild(box);
        boxes.set(hit.el, box);
      }
      keep.add(hit.el);
      box.style.transform = 'translate3d(' + hit.r.left + 'px,' + hit.r.top + 'px,0)';
      box.style.width = hit.r.width + 'px';
      box.style.height = hit.r.height + 'px';
    });
    boxes.forEach(function (box, el) {
      if (!keep.has(el)) { box.remove(); boxes.delete(el); }
    });
  }

  function stopMarquee() {
    mqPending = false;
    if (!mqOn) return false;
    mqOn = false;
    root.classList.remove('is-marquee');
    if (mqEl && mqEl.parentNode) mqEl.parentNode.removeChild(mqEl);
    updateYou();
    return true;
  }
  function endMarquee() {
    if (!stopMarquee()) return;
    var n = boxes.size;
    if (n) toast(n === 1 ? '1 layer selected' : n + ' layers selected', 'i-pointer');
    boxes.forEach(function (box) { fading.push(box); });
    boxes.clear();
    var batch = fading.slice();
    setTimeout(function () { batch.forEach(function (b) { b.style.opacity = '0'; }); }, 1100);
    setTimeout(function () {
      batch.forEach(function (b) { b.remove(); });
      fading = fading.filter(function (b) { return batch.indexOf(b) < 0; });
    }, 1500);
  }
  function cancelMarquee() {
    stopMarquee();
    boxes.forEach(function (box) { box.remove(); });
    boxes.clear();
  }
  function clearFading() {
    fading.forEach(function (b) { b.remove(); });
    fading = [];
  }

  /* ---------- counters count up while the crew draws them ---------- */
  function countUp(scope, ms) {
    if (reducedMotion.matches) return;
    $$('[data-count]', scope).forEach(function (el) {
      if (el.closest('[data-build], [data-fx]') !== scope) return;
      var target = el.getAttribute('data-count');
      var to = parseFloat(target);
      if (!isFinite(to)) return;
      var dur = clamp((ms || 900) * 1.35, 900, 1900);
      var start = 0;
      cancelAnimationFrame(el._raf || 0);
      el.textContent = '0';
      function step(now) {
        if (!start) start = now;
        var t = clamp((now - start) / dur, 0, 1);
        el.textContent = t < 1 ? String(Math.round(to * (1 - Math.pow(1 - t, 3)))) : target;
        el._raf = t < 1 ? requestAnimationFrame(step) : 0;
      }
      el._raf = requestAnimationFrame(step);
    });
  }

  /* ---------- education: where "now" falls between the stops ---------- */
  var journey = $('.journey');
  var journeyShown = false;

  function measureJourney() {
    var line = $('.journey__line', journey);
    var stops = $$('.journey__stop', journey);
    if (!line || !stops.length) return null;
    var lr = line.getBoundingClientRect();
    if (!lr.width && !lr.height) return null;
    var vertical = lr.height > lr.width;
    var start = vertical ? lr.top : lr.left;
    var len = Math.max(1, vertical ? lr.height : lr.width);
    var now = Date.now();
    var pts = stops.map(function (s) {
      var r = s.getBoundingClientRect();
      var d = (s.getAttribute('data-date') || '').split('-');
      return {
        el: s,
        t: Date.UTC(+d[0] || 1970, (+d[1] || 1) - 1, 1),
        f: clamp(((vertical ? r.top + 9 : r.left + 7) - start) / len, 0, 1),
        head: clamp((r.top - start) / len, 0, 1),
        end: clamp((r.bottom - start) / len, 0, 1)
      };
    });
    var f = 0;
    if (now >= pts[pts.length - 1].t) f = pts[pts.length - 1].f;
    else {
      for (var k = 0; k < pts.length - 1; k++) {
        if (now >= pts[k].t && now < pts[k + 1].t) {
          /* Across, "now" sits in proportion to the dates. Down a phone screen
             the stops' text fills the space, so it sits in the gap between them. */
          f = vertical
            ? (pts[k].end + pts[k + 1].head) / 2
            : pts[k].f + (pts[k + 1].f - pts[k].f) * (now - pts[k].t) / (pts[k + 1].t - pts[k].t);
        }
      }
    }
    return { f: f, pts: pts, now: now };
  }

  function showJourney(animate) {
    if (!journey) return;
    var m = measureJourney();
    if (!m) return;
    journeyShown = true;
    journey.style.setProperty('--now', m.f.toFixed(4));
    m.pts.forEach(function (p) {
      clearTimeout(p.el._past);
      if (p.t > m.now) { p.el.classList.remove('is-past'); return; }
      if (!animate) { p.el.classList.add('is-past'); return; }
      /* Light each stop as the line reaches it (the fill eases out). */
      var x = m.f > 0 ? clamp(p.f / m.f, 0, 1) : 1;
      p.el._past = setTimeout(function () { p.el.classList.add('is-past'); }, 1800 * (1 - Math.pow(1 - x, 0.25)));
    });
  }

  function resetJourney() {
    if (!journey) return;
    var parts = $$('.journey__fill, .journey__now', journey);
    parts.forEach(function (n) { n.style.transition = 'none'; });
    journey.style.setProperty('--now', '0');
    $$('.journey__stop', journey).forEach(function (s) { clearTimeout(s._past); s.classList.remove('is-past'); });
    void journey.offsetWidth;
    parts.forEach(function (n) { n.style.transition = ''; });
    journeyShown = false;
  }

  document.addEventListener('crew:reveal', function (e) {
    var el = e.target;
    if (el === journey) resetJourney();
    countUp(el, e.detail && e.detail.ms);
  });
  document.addEventListener('crew:built', function (e) {
    if (e.target === journey) setTimeout(function () { showJourney(true); }, 120);
  });
  /* The page's other transitions (js/fx.js) count up their numbers too, and
     the timeline fills once its line has drawn. */
  document.addEventListener('fx:in', function (e) {
    var el = e.target, d = (e.detail && e.detail.delay) || 0;
    if (el === journey) {
      resetJourney();
      setTimeout(function () { showJourney(true); }, d + 700);
      return;
    }
    setTimeout(function () { countUp(el, e.detail && e.detail.ms); }, d);
  });

  function whenVisible(el, fn, threshold) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (en) { return en.isIntersecting; })) { io.disconnect(); fn(); }
    }, { threshold: threshold || 0.3 });
    io.observe(el);
  }

  /* ---------- start ---------- */
  function start() {
    var c = crew();
    var building = !!(c && c.isActive());
    if (journey && !building && !root.classList.contains('fx')) {
      if (reducedMotion.matches) showJourney(false);
      else whenVisible(journey, function () { showJourney(true); }, 0.35);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      onScroll();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (menuOpen() && window.innerWidth > 1120) setMenu(false);
        if (journeyShown) showJourney(false);
        pillShown = false;
        placePill(hoverLink || currentLink);
      }, 120);
    });
    scrollFrame();

    if (window.console && console.log) {
      console.log(
        '%cHi, I’m Cardin.%c\nThanks for looking under the hood. This site is plain HTML, CSS and JavaScript, ' +
        'and the cursors are real DOM elements driven by one animation clock.\nMore of my code: ' + GITHUB,
        'font: 600 15px/1.6 system-ui, sans-serif; color: #fdb515;',
        'font: 400 12px/1.6 system-ui, sans-serif; color: inherit;'
      );
    }
  }

  start();
})();
