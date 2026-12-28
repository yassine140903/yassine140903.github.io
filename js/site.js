/* Shared helpers: motion preference, frame loops that stop off screen,
   the tiled edges between sections, and the certificate viewer. */
(() => {
  const root = document.documentElement;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches;
  const loops = [];

  function random(seed) {
    return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  /* frame(now, dt) runs only while el is on screen, the tab is visible and motion is allowed.
     rest() draws a finished still image instead when motion is off. */
  function loop(el, frame, rest) {
    const l = { el, frame, rest, on: false, seen: false };
    loops.push(l);
    new IntersectionObserver(es => { l.on = es[es.length - 1].isIntersecting; if (l.on) { l.seen = true; paused ? l.rest && l.rest() : kick(); } }, { rootMargin: '80px' }).observe(el);
    return l;
  }
  let raf = 0, last = 0;
  function tick(now) {
    raf = 0; const dt = Math.min(50, now - (last || now)); last = now;
    let any = false;
    for (const l of loops) if (l.on) { any = true; l.frame(now, dt); }
    if (any && !paused && !document.hidden) raf = requestAnimationFrame(tick); else last = 0;
  }
  function kick() { if (!raf && !paused && !document.hidden) raf = requestAnimationFrame(tick); }
  document.addEventListener('visibilitychange', kick);

  /* canvas sized to its box, drawn in CSS pixels */
  function fit(canvas, redraw) {
    const x = canvas.getContext('2d'), box = { x, w: 0, h: 0 };
    const go = () => {
      const r = Math.min(devicePixelRatio || 1, 2);
      box.w = canvas.clientWidth; box.h = canvas.clientHeight;
      canvas.width = box.w * r; canvas.height = box.h * r; x.setTransform(r, 0, 0, r, 0, 0);
      if (redraw) redraw();
    };
    new ResizeObserver(go).observe(canvas); go();
    return box;
  }

  const toggle = document.getElementById('motion');
  function setPaused(v) {
    paused = v; root.classList.toggle('still', v);
    toggle.setAttribute('aria-pressed', String(v));
    toggle.querySelector('span').textContent = v ? 'Play motion' : 'Pause motion';
    if (v) loops.forEach(l => l.seen && l.rest && l.rest()); else kick();
  }
  toggle.addEventListener('click', () => setPaused(!paused));
  media.addEventListener('change', e => setPaused(e.matches));

  window.SITE = { random, loop, fit, still: () => paused, format: n => n.toLocaleString('en-US') };
  setPaused(paused);

  /* ---------- tiled edges ----------
     Borders built from whole, quarter-round (q r) and diagonal (a b) tiles, "." is empty. */
  const BORDERS = [
    ['..ff..', '.ffff.', 'ffffff'],          // stepped merlons
    ['.qr.', 'ffff'],                        // domes
    ['..ab..', '.affb.', 'affffb']           // points
  ];
  const sections = [...document.querySelectorAll('[data-bg]')];
  const edges = [];
  function buildEdges() {
    const w = root.clientWidth, size = w < 760 ? 24 : 38; let turn = 0;
    sections.forEach((s, k) => {
      if (!k || sections[k - 1].dataset.bg === s.dataset.bg) return;
      const rows = BORDERS[turn++ % BORDERS.length], period = rows[0].length, n = Math.max(1, Math.round(w / size / period)) * period;
      let e = s.previousElementSibling;
      if (!e || !e.classList.contains('edge')) { e = document.createElement('div'); e.className = 'edge'; e.setAttribute('aria-hidden', 'true'); s.before(e); edges.push(e); }
      if (+e.dataset.n === n) return;
      e.dataset.n = n; e._p = undefined; e.style.setProperty('--n', n);
      e.style.background = `var(--${sections[k - 1].dataset.bg})`; e.style.color = `var(--${s.dataset.bg})`;
      const left = turn % 2; let html = '';
      rows.forEach((row, r) => { for (let c = 0; c < n; c++) {
        const ch = row[c % period], along = (left ? c : n - 1 - c) / n;
        html += ch === '.' ? '<b></b>' : `<i class="${ch}" style="--w:${(along * .62 + (rows.length - 1 - r) * .11).toFixed(3)}"></i>`;
      } });
      e.innerHTML = html;
    });
  }
  buildEdges();
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { buildEdges(); scroll(); }, 160); });
  let queued = false;
  function scroll() {
    queued = false; const h = innerHeight;
    for (const e of edges) {
      const b = e.getBoundingClientRect(); if (b.bottom < -80 || b.top > h + 80) continue;
      const p = (h - b.top) / (h * .42);
      if (e._p === undefined || Math.abs(e._p - p) > .01) { e._p = p; for (const i of e.querySelectorAll('i')) i.classList.toggle('on', p > parseFloat(i.style.getPropertyValue('--w')) + .12); }
    }
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(scroll); } }, { passive: true });
  scroll();

  /* ---------- certificates ---------- */
  const list = document.getElementById('cert-list'), stage = document.getElementById('cert-stage');
  if (list) {
    const img = stage.querySelector('img'), open = document.getElementById('cert-open'), dialog = document.getElementById('cert-dialog');
    let current = null;
    function show(btn, animate = true) {
      if (btn === current) return; current = btn;
      list.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      const next = () => { img.src = btn.dataset.img; img.alt = btn.dataset.alt; };
      if (!animate || paused || !img.animate) { next(); return; }
      const turn = (a, b, easing) => img.animate([{ transform: `perspective(1400px) rotateX(${a}deg)` }, { transform: `perspective(1400px) rotateX(${b}deg)` }], { duration: 190, easing, fill: 'forwards' }).finished;
      turn(0, -90, 'ease-in').then(() => { if (current === btn) next(); return turn(90, 0, 'ease-out'); }).catch(() => {});
    }
    const wide = matchMedia('(min-width: 900px)');
    function enlarge() { dialog.querySelector('img').src = img.src; dialog.querySelector('img').alt = img.alt; dialog.showModal(); }
    list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; show(b, wide.matches); if (!wide.matches) { img.src = b.dataset.img; img.alt = b.dataset.alt; enlarge(); } });
    list.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && e.pointerType === 'mouse' && wide.matches) show(b); });
    list.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b && wide.matches) show(b); });
    open.addEventListener('click', enlarge);
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    show(list.querySelector('button'), false);
    list.querySelectorAll('button').forEach(b => { b.addEventListener('pointerenter', () => { new Image().src = b.dataset.img; }, { once: true }); });
  }

  /* ---------- copy e-mail ---------- */
  const copy = document.getElementById('copy-mail');
  if (copy) copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.mail); copy.textContent = 'Address copied'; }
    catch { copy.textContent = copy.dataset.mail; }
    setTimeout(() => { copy.textContent = 'Copy address'; }, 2600);
  });

  /* ---------- current section in the nav ---------- */
  const links = [...document.querySelectorAll('.nav a[href^="#"]')].filter(a => a.hash.length > 1 && a.hash !== '#top');
  const owner = new Map();
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.hash === owner.get(e.target) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-45% 0px -50% 0px' });
  // sections without their own link (the project rooms) belong to the last linked one before them
  let section = '';
  document.querySelectorAll('main section[id], main article[id]').forEach(t => {
    if (links.some(a => a.hash === '#' + t.id)) section = '#' + t.id;
    owner.set(t, section); spy.observe(t);
  });
})();
