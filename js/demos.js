/* The project demos. Maths lives in models.js, published results in data.js. */
(() => {
  const { loop, fit, still, random, format } = window.SITE, M = window.MODELS, DATA = window.DATA;
  const $ = id => document.getElementById(id);
  const css = getComputedStyle(document.documentElement);
  const col = n => css.getPropertyValue('--' + n).trim();
  const INK = col('ink'), WHITE = '#fff', COBALT = col('cobalt'), YELLOW = col('yellow'), RED = col('red'), SKY = col('sky'), GREEN = col('green');
  const FONT = '"Hanken Grotesk", system-ui, sans-serif';
  const z = M.normals();
  function group(el, fn) {               // a row of toggle buttons
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); fn(b.dataset.v); });
  }

  /* ---------- 1. teller stream ---------- */
  (() => {
    const cv = $('stream'); if (!cv) return;
    const log = $('stream-log'), ref = M.reference(z);
    const TONE = ['#a9c4ff', YELLOW, '#ff9a55', '#ff7a60'], queue = [], bins = [[], [], [], []], seen = [0, 0, 0, 0];
    let items = [], next = 0, box;
    const OPS = Object.keys(M.CLIENTS['Salaried client']);
    function normal() {
      const client = Math.random() < .7 ? 'Salaried client' : 'Large company', p = M.CLIENTS[client]; let u = Math.random(), op = OPS[0];
      for (const o of OPS) { if ((u -= p[o][2]) < 0) { op = o; break; } }
      return { client, op, amount: Math.max(20, p[op][0] + p[op][1] * z()) };
    }
    const MAKE = {
      spike: () => [{ client: 'Salaried client', op: 'Withdrawal', amount: 4300 + Math.random() * 900 }],
      smurf: () => [0, 1, 2].map(near => ({ client: 'Large company', op: 'Deposit', amount: 9100 + Math.random() * 800, near })),
      repeat: () => { const amount = 380 + Math.random() * 200; return [{ client: 'Salaried client', op: 'Transfer', amount }, { client: 'Salaried client', op: 'Transfer', amount, duplicate: true }]; },
      cheque: () => [{ client: 'Large company', op: 'Cheque', amount: 27200 + Math.random() * 2500 }]
    };
    function add(e, planted) { const d = M.decide(e, ref); items.push({ ...e, ...d, planted, t: 0, j: Math.random() - .5 }); }
    function report(i) {
      const li = document.createElement('li'); li.dataset.tier = M.TIERS[i.tier];
      const head = document.createElement('p'), b = document.createElement('b'); b.textContent = M.TIERS[i.tier]; head.append(b, ` ${i.op}, ${format(Math.round(i.amount))} DT`);
      const who = document.createElement('p'); who.textContent = i.client; li.append(head, who);
      for (const w of i.why) { const p = document.createElement('p'); p.textContent = w; li.append(p); }
      if (!i.why.length) { const p = document.createElement('p'); p.textContent = 'Looks normal on its own'; li.append(p); }
      log.prepend(li); while (log.children.length > 3) log.lastChild.remove();
    }
    const X = [.06, .30, .53, .74], laneY = (t, h) => 78 + (h - 104) * (3 - t) / 3;
    const mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
    function draw() {
      const { x, w, h } = box, small = w < 560, mid = 78 + (h - 104) / 2, s = small ? 11 : 15;
      x.clearRect(0, 0, w, h); x.font = `600 ${small ? 13 : 15}px ${FONT}`; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.92)';
      (small ? ['raw', 'enriched', 'scored', ''] : ['raw-events', 'enriched-events', 'scored-events', 'decisions']).forEach((n, i) => { x.textAlign = i ? 'center' : 'left'; x.fillText(n, i ? X[i] * w : 8, 18); });
      x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1.5;
      for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(X[i] * w, 36); x.lineTo(X[i] * w, h - 12); x.stroke(); }
      for (let t = 0; t < 4; t++) {
        const y = laneY(t, h); x.beginPath(); x.moveTo(X[2] * w + 6, mid); x.bezierCurveTo(X[2] * w + w * .1, mid, X[3] * w - w * .1, y, X[3] * w, y); x.lineTo(w, y); x.strokeStyle = 'rgba(255,255,255,.2)'; x.stroke();
        x.textAlign = 'left'; x.fillStyle = WHITE; x.font = `700 ${small ? 13 : 15}px ${FONT}`; x.fillText(M.TIERS[t], X[3] * w + 2, y - (small ? 17 : 20));
        x.fillStyle = TONE[t]; bins[t].forEach((b, k) => { x.globalAlpha = Math.max(.15, 1 - k * .13); x.fillRect(X[3] * w + 4 + k * (s + 5), y - s / 2, s, s); }); x.globalAlpha = 1;
      }
      for (const i of items) {
        const p = i.t; let px, py = mid + i.j * (h - 130) * (p < 2 ? 1 : 0), c = 'rgba(255,255,255,.9)';
        if (p < 1) px = mix(X[0], X[1], p); else if (p < 2) { px = mix(X[1], X[2], p - 1); py = mid + i.j * (h - 130) * (1 - ease(p - 1)); }
        else { px = mix(X[2], X[3], p - 2); py = mix(mid, laneY(i.tier, h), ease(p - 2)); c = TONE[i.tier]; }
        px *= w; x.fillStyle = c; x.fillRect(px - s / 2, py - s / 2, s, s);
        if (p >= 1) { x.strokeStyle = c; x.lineWidth = 1.5; x.strokeRect(px - s / 2 - 3.5, py - s / 2 - 3.5, s + 7, s + 7); }
        if (i.planted) { x.fillStyle = WHITE; x.textAlign = 'center'; x.font = `600 13px ${FONT}`; x.fillText(format(Math.round(i.amount)), px, py - s - 9); }
      }
    }
    function finish(i) { seen[i.tier]++; bins[i.tier].unshift(1); const cap = Math.max(3, Math.floor((box.w * (1 - X[3]) - 8) / (box.w < 560 ? 16 : 20))); if (bins[i.tier].length > cap) bins[i.tier].pop(); if (i.tier || i.planted) report(i); }
    function frame(now, dt) {
      next -= dt; if (next <= 0) { if (queue.length) { add(queue.shift(), true); next = 520; } else { add(normal()); next = 560 + Math.random() * 380; } }
      for (const i of items) i.t += dt / 1250; items = items.filter(i => i.t < 3 || (finish(i), false)); draw();
    }
    box = fit(cv, () => box && draw());
    $('stream-buttons').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const made = MAKE[b.dataset.v]();
      if (still()) { for (const m of made) finish({ ...m, ...M.decide(m, ref), planted: true }); draw(); } else { queue.push(...made); next = Math.min(next, 60); }
    });
    for (let k = 0; k < 7; k++) { const e = normal(), d = M.decide(e, ref); bins[d.tier].push(1); }
    MAKE.smurf().forEach(m => report({ ...m, ...M.decide(m, ref) }));
    loop(cv, frame, draw);
  })();

  /* ---------- 2. RAG: 91 real key facts ---------- */
  (() => {
    const host = $('facts'); if (!host) return;
    const NOTE = [
      'Baseline: hybrid search, reranking, one answer.',
      'Better retrieval: a new article ranking, shorter chunks and plain-language descriptions of each article. This is the largest gain in the project.',
      'Router: decides first whether to answer, ask or decline. Its answers are the same, so the facts are too.',
      'Agent: may search twice more. It gains six facts net, but p = 0.42, so I can’t call that an improvement. Better retrieval stays the default.'
    ];
    host.innerHTML = DATA.rag.map(r => `<span>${'<i></i>'.repeat(r[0])}</span>`).join('');
    const dots = [...host.querySelectorAll('i')], flat = [1, 2, 3, 4].map(s => DATA.rag.map(r => r[s]).join(''));
    let now = 0, shown = 0;
    function show(s) {
      const prev = flat[now]; let n = 0;
      dots.forEach((d, i) => { const on = flat[s][i] === '1', was = prev[i] === '1'; n += on; d.className = on ? (was || s === now ? 'on' : 'on new') : (was && s !== now ? 'lost' : ''); });
      const from = shown, t0 = performance.now(); shown = n; now = s; $('facts-note').textContent = NOTE[s];
      host.setAttribute('aria-label', `${n} of 91 key facts present`);
      const out = $('facts-n'); if (still()) { out.textContent = n; return; }
      (function up(t) { const p = Math.min(1, (t - t0) / 500); out.textContent = Math.round(from + (n - from) * p); if (p < 1) requestAnimationFrame(up); })(t0);
    }
    group($('facts-buttons'), v => show(+v)); show(0);
    const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (now === 0) $('facts-buttons').querySelector('[data-v="1"]').click(); }, still() ? 0 : 900); } }, { threshold: .6 }); io.observe(host);
  })();

  /* ---------- 3. speech: 100 spoken words, wrong ones in red ---------- */
  (() => {
    const cv = $('wave'); if (!cv) return;
    const SYS = {
      zero: [119, 'Whisper-small as downloaded makes 119 errors per 100 words: it gets nearly everything wrong and adds words nobody said.'],
      whisper: [36, 'Whisper-small after fine-tuning: 36 errors per 100 words.'],
      bert: [26, 'w2v-BERT 2.0 after fine-tuning: 26 errors per 100 words. Its gain over Whisper is on the Tunisian words; on French words the two are level.']
    };
    const r = random(11), amp = Array.from({ length: 119 }, (_, i) => .25 + .75 * Math.abs(Math.sin(i * .37) * Math.sin(i * .11 + .6)) * (.55 + .45 * r()));
    const order = Array.from({ length: 100 }, (_, i) => i).map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]), rank = []; order.forEach((w, k) => rank[w] = k);
    let wer = 119, mix = 119, box;
    function draw(now = 0) {
      const { x, w, h } = box; x.clearRect(0, 0, w, h);
      const extra = Math.max(0, mix - 100), n = 100 + extra, gap = w / n, bw = Math.max(1.6, gap * (w < 560 ? .7 : .56));
      for (let i = 0; i < Math.ceil(n); i++) {
        const bad = i >= 100 || rank[i] < mix, live = still() ? 1 : .8 + .2 * Math.sin(now / 260 + i * .5), v = amp[i] * live * (h * .44);
        x.fillStyle = bad ? RED : INK; const off = bad ? Math.sin(i * 2.4) * h * .05 : 0;
        x.beginPath(); x.roundRect(i * gap + (gap - bw) / 2, h / 2 - v + off, bw, v * 2, bw / 2); x.fill();
      }
    }
    box = fit(cv, () => box && draw());
    function set(v) { wer = SYS[v][0]; $('wave-n').textContent = wer; $('wave-note').textContent = SYS[v][1]; cv.setAttribute('aria-label', SYS[v][1]); if (still()) { mix = wer; draw(); } }
    group($('wave-buttons'), set); loop(cv, (now, dt) => { mix += (wer - mix) * Math.min(1, dt / 220); if (Math.abs(wer - mix) < .3) mix = wer; draw(now); }, () => { mix = wer; draw(); });
  })();

  /* ---------- 4. Monte Carlo ---------- */
  (() => {
    const cv = $('paths'); if (!cv) return;
    const S0 = 100, R = .03, T = 1, MAX = 40000, SHOW = 140, NB = 46, LO = 30, HI = 190;
    let model = 'gbm', K = 105, vol = .25, n, sum, sum2, keep, bins, prog, box; const buf = new Float64Array(M.STEPS + 1);
    function reset() { n = sum = sum2 = prog = 0; keep = []; bins = new Float64Array(NB); label(); if (still()) rest(); }
    function run(count) {
      const disc = Math.exp(-R * T);
      for (let i = 0; i < count && n < MAX; i++, n++) {
        M.path(model, S0, vol, R, T, z, Math.random, buf); const e = buf[M.STEPS], p = disc * Math.max(e - K, 0); sum += p; sum2 += p * p;
        const b = Math.floor((e - LO) / (HI - LO) * NB); if (b >= 0 && b < NB) bins[b]++;
        if (keep.length < SHOW) keep.push(Float32Array.from(buf));
      }
    }
    function label() {
      const m = n ? sum / n : 0, se = n > 1 ? Math.sqrt(Math.max(0, sum2 / n - m * m) / n) : 0;
      $('mc-price').textContent = n ? m.toFixed(2) : '…'; $('mc-ci').textContent = n ? `${(m - 1.96 * se).toFixed(2)} to ${(m + 1.96 * se).toFixed(2)}` : '…'; $('mc-n').textContent = format(n);
      const bs = M.blackScholes(S0, K, vol, R, T);
      $('mc-ref').textContent = model === 'merton' ? M.mertonCall(S0, K, vol, R, T, M.JUMP.l, M.JUMP.m, M.JUMP.s).toFixed(2) : bs.toFixed(2);
      $('mc-ref-name').textContent = model === 'heston' ? 'Black-Scholes, for comparison' : 'Exact formula';
      $('mc-k-out').textContent = K; $('mc-v-out').textContent = Math.round(vol * 100) + '%';
    }
    function draw() {
      const { x, w, h } = box, hw = Math.min(150, w * .22), pw = w - hw - 10, Y = p => h - 8 - (p - LO) / (HI - LO) * (h - 16);
      x.clearRect(0, 0, w, h); const end = Math.min(1, prog) * M.STEPS, full = Math.floor(end);
      x.lineWidth = 1.1; x.lineJoin = 'round';
      keep.forEach((p, i) => {
        x.strokeStyle = i % 9 === 0 ? 'rgba(249,186,23,.9)' : 'rgba(255,255,255,.34)'; x.beginPath(); x.moveTo(0, Y(p[0]));
        for (let s = 1; s <= full; s++) x.lineTo(s / M.STEPS * pw, Y(p[s]));
        if (full < M.STEPS) x.lineTo(end / M.STEPS * pw, Y(p[full] + (p[full + 1] - p[full]) * (end - full))); x.stroke();
      });
      const top = Math.max(1, ...bins), bh = (h - 16) / NB, grow = Math.max(0, Math.min(1, (prog - .75) * 4));
      for (let b = 0; b < NB; b++) { const mid = LO + (b + .5) / NB * (HI - LO); x.fillStyle = mid > K ? YELLOW : 'rgba(255,255,255,.55)'; x.fillRect(pw + 10, h - 8 - (b + 1) * bh + 1, bins[b] / top * hw * grow, bh - 1.5); }
      x.setLineDash([5, 5]); x.strokeStyle = WHITE; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, Y(K)); x.lineTo(w, Y(K)); x.stroke(); x.setLineDash([]);
      x.font = `600 14px ${FONT}`; x.textBaseline = 'bottom'; x.textAlign = 'left'; const text = `Strike ${K}`, tw = x.measureText(text).width; x.fillStyle = COBALT; x.fillRect(0, Y(K) - 24, tw + 12, 21); x.fillStyle = WHITE; x.fillText(text, 4, Y(K) - 5);
    }
    const rest = () => { run(MAX - n); prog = 1; label(); draw(); };
    box = fit(cv, () => box && draw());
    group($('mc-model'), v => { model = v; reset(); });
    $('mc-k').addEventListener('input', e => { K = +e.target.value; reset(); prog = still() ? 1 : .55; });
    $('mc-v').addEventListener('input', e => { vol = e.target.value / 100; reset(); prog = still() ? 1 : .35; });
    let tick = 0; reset(); loop(cv, (now, dt) => { if (prog >= 1 && n >= MAX) return; prog = Math.min(1, prog + dt / 1700); run(450); draw(); if (++tick % 4 === 0 || n >= MAX) label(); }, rest);
  })();

  /* ---------- 5. mortgages over sixty months ---------- */
  (() => {
    const host = $('book'); if (!host) return;
    const rows = [['learned', 'Learned model'], ['real', 'What happened'], ['baseline', 'Markov baseline']], range = $('month');
    const fold = v => [v[0], v[1] + v[2] + v[3], v[4], v[5]], NAMES = ['paying on time', 'behind on payments', 'paid off', 'defaulted'];
    host.innerHTML = rows.map(([k, n]) => `<div class="book-row" data-k="${k}"><p><b>${n}</b><span></span></p><div class="bar" role="img">${'<i></i>'.repeat(4)}</div></div>`).join('');
    const els = rows.map(([k]) => host.querySelector(`[data-k="${k}"]`));
    function show(h) {
      const real = DATA.credit.real[h];
      rows.forEach(([k, n], r) => {
        const raw = DATA.credit[k][h], v = fold(raw), bar = els[r].querySelector('.bar');
        [...bar.children].forEach((i, s) => { i.style.flexGrow = v[s]; i.textContent = v[s] > 9 ? Math.round(v[s]) + '%' : ''; });
        bar.setAttribute('aria-label', `${n} at month ${h}: ` + v.map((x, s) => `${x.toFixed(1)}% ${NAMES[s]}`).join(', '));
        els[r].querySelector('span').textContent = k === 'real' ? '' : h ? `off by ${raw.reduce((a, x, s) => a + Math.abs(x - real[s]), 0).toFixed(1)} points in total` : 'same starting point';
      });
      $('month-out').textContent = h ? `${h} ${h === 1 ? 'month' : 'months'} after December 2008` : 'December 2008';
      $('default-out').innerHTML = `<b>${DATA.credit.learned[h][5].toFixed(2)}%</b> learned, <b>${DATA.credit.baseline[h][5].toFixed(2)}%</b> baseline, <b>${real[5].toFixed(2)}%</b> real`;
    }
    let auto = 0; range.addEventListener('input', () => { auto = -1; show(+range.value); });
    show(60); range.value = 60;
    const l = loop(host, (now, dt) => { if (auto < 0 || auto > 60) return; auto += dt / 85; const h = Math.min(60, Math.floor(auto)); if (+range.value !== h) { range.value = h; show(h); } }, () => { auto = 99; range.value = 60; show(60); });
    void l;
  })();

  /* ---------- 6. leakage ---------- */
  (() => {
    const svg = $('leak'); if (!svg) return;
    const BUY = [[14, 60], [38, 95], [71, 40], [96, 150], [143, 70], [171, 120], [214, 55], [239, 180], [268, 90], [301, 130], [334, 210], [352, 75]], END = 365, range = $('cut');
    function draw() {
      const w = svg.clientWidth, h = 150, X = d => 14 + d / END * (w - 28), c = Math.max(50, Math.min(350, +range.value)); range.value = c; svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const small = w < 520, r = a => (small ? 4 : 6) + Math.sqrt(a) * (small ? .55 : .9);
      svg.innerHTML = `<rect x="${X(c)}" y="30" width="${w - X(c)}" height="${h - 60}" fill="${RED}" opacity=".12"/><line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" stroke="${INK}" stroke-width="2"/>`
        + BUY.map(([d, a]) => `<circle cx="${X(d)}" cy="${h / 2}" r="${r(a).toFixed(1)}" fill="${d < c ? COBALT : WHITE}" stroke="${d < c ? COBALT : RED}" stroke-width="2.5"/>`).join('')
        + `<line x1="${X(c)}" x2="${X(c)}" y1="22" y2="${h - 22}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><text x="${Math.min(w - 118, Math.max(0, X(c) - 58))}" y="14">Prediction date</text><text x="0" y="${h - 4}">January</text><text x="${w}" y="${h - 4}" text-anchor="end">Today</text>`;
      const past = BUY.filter(b => b[0] < c), sum = l => l.reduce((a, b) => a + b[1], 0), set = (id, v) => { $(id).textContent = v; };
      set('ok-orders', past.length); set('bad-orders', BUY.length); set('ok-spend', '£' + format(sum(past))); set('bad-spend', '£' + format(sum(BUY))); set('ok-last', c - past[past.length - 1][0]); set('bad-last', END - BUY[BUY.length - 1][0]);
      const f = BUY.length - past.length; $('leak-note').textContent = `The leaky table counts ${f} ${f === 1 ? 'order' : 'orders'} that had not happened yet on the prediction date.`;
    }
    range.addEventListener('input', draw); new ResizeObserver(draw).observe(svg); draw();
  })();

  /* ---------- 7. olive oil ---------- */
  (() => {
    const svg = $('olive'); if (!svg) return;
    const IT = [4.09, 4.99, 4.59, 4.98, 4.79, 5.68, 5.57, 4.88, 4.32, 5.14, 5.36, 7.77], TN = [2.45, 3.34, 3.06, 3.29, 3.73, 4.27, 3.67, 2.85, 2.19, 3.27, 3.85, 5.95], GAP = [40.1, 33.1, 33.3, 33.9, 22.2, 24.8, 34.1, 41.5, 49.5, 36.4, 28.2, 23.4];
    let sel = 8, w, X, drawn = false; const h = 340, Y = v => h - 34 - v / 8.4 * (h - 60);
    function draw() {
      w = svg.clientWidth; X = i => 34 + i * (w - 62) / 11; svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const line = a => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), small = w < 520;
      const area = line(IT) + [...TN].reverse().map((v, i) => `L${X(11 - i).toFixed(1)} ${Y(v).toFixed(1)}`).join('') + 'Z';
      svg.innerHTML = [0, 2, 4, 6, 8].map(v => `<line x1="34" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="#fff" opacity="${v ? .18 : .5}"/><text x="0" y="${Y(v) + 5}">$${v}</text>`).join('')
        + IT.map((_, i) => small && i % 2 ? '' : `<text x="${X(i)}" y="${h - 8}" text-anchor="middle">${small ? "'" + (12 + i) : 2012 + i}</text>`).join('')
        + `<path d="${area}" fill="#fff" opacity=".14"/><g class="lines${drawn ? ' in' : ''}"><path d="${line(IT)}" pathLength="1" stroke="#fff"/><path d="${line(TN)}" pathLength="1" stroke="${YELLOW}"/></g>`
        + `<line x1="${X(sel)}" x2="${X(sel)}" y1="${Y(IT[sel])}" y2="${Y(TN[sel])}" stroke="#fff" stroke-width="2"/><circle cx="${X(sel)}" cy="${Y(IT[sel])}" r="7" fill="#fff"/><circle cx="${X(sel)}" cy="${Y(TN[sel])}" r="7" fill="${YELLOW}"/>`
        + `<text class="big" x="${X(2)}" y="${Y(IT[2]) - 26}" text-anchor="middle">Italy</text><text class="big" x="${X(2)}" y="${Y(TN[2]) + 38}" text-anchor="middle" style="fill:${YELLOW}">Tunisia</text>`;
      $('olive-out').innerHTML = `<b>${2012 + sel}</b> Italy $${IT[sel].toFixed(2)} a kilo, Tunisia $${TN[sel].toFixed(2)}: <b>${GAP[sel].toFixed(0)}% less</b>${sel === 11 ? ' (Tunisia’s 2023 price is estimated from what buyers reported)' : ''}`;
      $('year').value = sel;
    }
    const at = e => { const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(11, Math.round((e.clientX - b.left - 34) / ((w - 62) / 11)))); if (i !== sel) { sel = i; draw(); } };
    svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at); $('year').addEventListener('input', e => { sel = +e.target.value; draw(); });
    new ResizeObserver(() => { if (svg.clientWidth !== w) draw(); }).observe(svg); draw();
    const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); drawn = true; svg.querySelector('.lines').classList.add('go'); setTimeout(() => svg.querySelector('.lines')?.classList.replace('go', 'in'), 1900); } }, { threshold: .4 }); io.observe(svg);
  })();

  /* ---------- small tile panels that change pattern ---------- */
  document.querySelectorAll('canvas[data-tiles]').forEach((cv, which) => {
    const { layers, layerOf } = window.SITE.tiles, cols = +cv.dataset.tiles; let cells = [], rows = 0, box, wait = 2600;
    const turn = (c, r) => [[0, 1], [3, 2]][r & 1][c & 1], first = which + 1;
    function lay() {
      const t = box.w / cols, n = Math.max(1, Math.ceil(box.h / t - .02)) * cols; rows = n / cols;
      if (cells.length !== n) cells = Array.from({ length: n }, () => ({ m: first % 3, to: first % 3, at: 0 }));
    }
    function draw(now = 0) {
      const { x, w, h } = box, t = w / cols, y0 = (h - rows * t) / 2; x.fillStyle = '#cdd2d4'; x.fillRect(0, 0, w, h);
      cells.forEach((k, i) => {
        const c = i % cols, r = i / cols | 0; let p = 0;
        if (k.at) { p = (now - k.at) / 560; if (p >= 1) { k.m = k.to; k.at = 0; p = 0; } p = Math.max(0, p); }
        x.save(); x.translate((c + .5) * t, y0 + (r + .5) * t); x.scale(1, Math.max(.03, Math.abs(Math.cos(p * Math.PI)))); x.rotate(turn(c, r) * Math.PI / 2);
        x.drawImage(layers[layerOf(p < .5 ? k.m : k.to, 0)], -t * .487, -t * .487, t * .974, t * .974); x.restore();
      });
    }
    box = fit(cv, () => { if (box) { lay(); draw(); } }); lay(); draw();
    cv.addEventListener('pointermove', e => {
      if (still()) return; const b = cv.getBoundingClientRect(), t = b.width / cols, y0 = (b.height - rows * t) / 2, k = cells[((e.clientY - b.top - y0) / t | 0) * cols + ((e.clientX - b.left) / t | 0)];
      if (k && !k.at) { k.to = (k.m + 1) % 3; k.at = performance.now(); wait = 3200; }
    });
    loop(cv, (now, dt) => {
      wait -= dt; if (wait <= 0) { wait = 5200; const to = (cells[0].m + 1) % 3, right = Math.random() < .5; cells.forEach((k, i) => { const c = i % cols, r = i / cols | 0; k.to = to; k.at = now + ((right ? cols - 1 - c : c) + r) * 70; }); }
      draw(now);
    }, () => { cells.forEach(k => { k.m = k.to = cells[0].to; k.at = 0; }); draw(); });
  });

  /* ---------- the snake that teaches itself ---------- */
  (() => {
    const cv = $('snake'); if (!cv) return;
    const brain = new M.Snake(), game = new M.Snake(); game.q = brain.q; let clock = 0, over = 0, box;
    function draw() {
      const { x, w, h } = box, c = Math.min(w, h) / game.n, ox = (w - c * game.n) / 2, oy = (h - c * game.n) / 2;
      x.clearRect(0, 0, w, h);
      for (let i = 0; i < 100; i++) { x.fillStyle = (i + (i / 10 | 0)) % 2 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.17)'; x.fillRect(ox + i % 10 * c, oy + (i / 10 | 0) * c, c, c); }
      x.fillStyle = YELLOW; x.beginPath(); x.arc(ox + (game.food[0] + .5) * c, oy + (game.food[1] + .5) * c, c * .34, 0, 7); x.fill();
      game.body.forEach((b, i) => { x.fillStyle = i ? '#dfe9ff' : WHITE; const p = i ? c * .09 : c * .03; x.beginPath(); x.roundRect(ox + b[0] * c + p, oy + b[1] * c + p, c - 2 * p, c - 2 * p, c * .24); x.fill(); });
    }
    function label() { const m = brain.recent.length ? brain.recent.reduce((a, b) => a + b, 0) / brain.recent.length : 0; $('snake-out').textContent = `Practice game ${format(brain.episode)} of 3,000. Average score lately: ${m.toFixed(1)}.`; }
    box = fit(cv, () => box && draw());
    let since = 0; label();
    loop(cv, (now, dt) => {
      since += dt; if (brain.episode < 3000 && since > 40) { since = 0; const n = brain.episode < 300 ? 2 : 6; for (let i = 0; i < n && brain.episode < 3000; i++) brain.learn(); label(); }
      clock += dt; if (clock < 85) return; clock = 0;
      if (over > 0) { if (--over === 0) game.reset(); draw(); return; }
      const [, end] = game.step(game.act(game.state(), true)); if (end) over = 6; draw();
    }, () => { while (brain.episode < 3000) brain.learn(); game.reset(); for (let i = 0; i < 260; i++) { const [, e] = game.step(game.act(game.state(), true)); if (e) { game.reset(); break; } } label(); draw(); });
    window.SITE.snake = brain;
  })();
})();
