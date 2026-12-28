/* The hero wall: glazed tiles drawn in WebGL2, one of them wrong, and a small
   linear autoencoder that finds it. No libraries. */
(() => {
  const hero = document.getElementById('top');
  const canvas = document.getElementById('wall');
  const panel = document.getElementById('intro');
  const game = document.getElementById('game');
  const say = document.getElementById('game-text');
  const runBtn = document.getElementById('game-run');
  const scoreEl = document.getElementById('game-score');
  const bars = document.getElementById('game-bars');
  const site = window.SITE;

  const C = {
    glaze: '#f8faf9', cobalt: '#1f45b8', deep: '#142a78', sky: '#9cc0ee',
    yellow: '#f9ba17', green: '#17845d', red: '#e2452a'
  };
  const S = 256;

  /* ---------- motifs ----------
     Each tile is a quarter of a rosette centred on its bottom-right corner.
     Four neighbours, each turned a quarter, complete the pattern.
     kind 0 = correct, 1 = a piece is missing, 2 = a piece has the wrong colour */
  function leaf(x, cx, cy, ang, r0, r1, w, fill, vein) {
    x.save(); x.translate(cx, cy); x.rotate(ang);
    const m = (r0 + r1) / 2;
    x.beginPath(); x.moveTo(r0, 0);
    x.quadraticCurveTo(m, -w, r1, 0); x.quadraticCurveTo(m, w, r0, 0);
    x.fillStyle = fill; x.fill();
    if (vein) {
      x.beginPath(); x.moveTo(r0 + (r1 - r0) * .22, 0);
      x.quadraticCurveTo(m, -w * .34, r1 - (r1 - r0) * .2, 0);
      x.quadraticCurveTo(m, w * .34, r0 + (r1 - r0) * .22, 0);
      x.fillStyle = vein; x.fill();
    }
    x.restore();
  }
  function disc(x, cx, cy, r, fill) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = fill; x.fill(); }
  function ring(x, cx, cy, r, w, stroke) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.lineWidth = w; x.strokeStyle = stroke; x.stroke(); }
  function star(x, cx, cy, r, fill, inner = .765) {
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, q = i % 2 ? r * inner : r;
      x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    x.closePath(); x.fillStyle = fill; x.fill();
  }

  const D = Math.PI / 180;
  const MOTIFS = [
    (x, k) => {
      for (const a of [180, 270]) leaf(x, S, S, a * D, 52, 196, 62, C.cobalt, C.sky);
      if (k !== 1) leaf(x, S, S, 225 * D, 52, 204, 62, k === 2 ? C.green : C.cobalt, k === 2 ? C.glaze : C.sky);
      for (const a of [202.5, 247.5]) leaf(x, S, S, a * D, 74, 156, 26, C.green);
      ring(x, S, S, 218, 7, C.cobalt);
      for (const a of [191, 202.5, 214, 236, 247.5, 259]) disc(x, S + Math.cos(a * D) * 236, S + Math.sin(a * D) * 236, 6.5, C.yellow);
      disc(x, S, S, 58, C.deep); disc(x, S, S, 48, C.yellow); disc(x, S, S, 20, C.deep);
      disc(x, 0, 0, 92, C.cobalt); disc(x, 0, 0, 72, C.glaze); disc(x, 0, 0, 58, C.yellow); disc(x, 0, 0, 26, C.cobalt);
      leaf(x, 0, 0, 45 * D, 62, 104, 16, C.green);
    },
    (x, k) => {
      x.fillStyle = C.cobalt; x.fillRect(0, 0, S, S);
      star(x, S, S, 214, C.glaze); star(x, S, S, 188, C.green);
      star(x, S, S, 160, C.glaze); star(x, S, S, 138, k === 2 ? C.sky : C.yellow);
      if (k !== 1) star(x, S, S, 86, C.cobalt);
      star(x, S, S, 46, C.glaze);
      star(x, 0, 0, 104, C.glaze); star(x, 0, 0, 82, C.yellow); star(x, 0, 0, 40, C.cobalt);
      for (const [a, b] of [[S, 0], [0, S]]) {
        x.save(); x.translate(a, b); x.rotate(45 * D);
        x.fillStyle = C.sky; x.fillRect(-25, -25, 50, 50);
        x.restore();
      }
    },
    (x, k) => {
      disc(x, S, S, 250, C.cobalt); disc(x, S, S, 212, C.glaze);
      for (let i = 0; i < 5; i++) { const a = (189 + i * 18) * D; disc(x, S + Math.cos(a) * 212, S + Math.sin(a) * 212, 31, C.cobalt); disc(x, S + Math.cos(a) * 212, S + Math.sin(a) * 212, 13, C.yellow); }
      disc(x, S, S, 162, k === 2 ? C.red : C.yellow); disc(x, S, S, 140, C.glaze);
      for (const a of [180, 270]) leaf(x, S, S, a * D, 26, 134, 40, C.green);
      if (k !== 1) leaf(x, S, S, 225 * D, 26, 138, 44, C.cobalt, C.sky);
      disc(x, S, S, 40, C.deep); disc(x, S, S, 24, C.yellow);
      disc(x, 0, 0, 84, C.green); disc(x, 0, 0, 62, C.glaze);
      leaf(x, 0, 0, 45 * D, 6, 70, 22, C.cobalt); disc(x, 0, 0, 22, C.yellow);
    }
  ];
  const layers = [];
  function tile(draw) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'); x.fillStyle = C.glaze; x.fillRect(0, 0, S, S);
    if (draw) draw(x);
    layers.push(c);
  }
  tile(null);
  for (const m of MOTIFS) for (let k = 0; k < 3; k++) tile(x => m(x, k));
  const layerOf = (m, k) => 1 + m * 3 + k;
  const turn = (c, r) => [[0, 1], [3, 2]][r & 1][c & 1];

  /* ---------- wall state ---------- */
  let cols = 0, rows = 0, T = 0, W = 0, H = 0, motif = 0, odd = -1, oddKind = 0;
  let front, back, rotF, rotB, flip, start, shake, heat, dim, dimTo, heatTo, tilt, bright, data;
  let you = 0, model = 0, busy = false, done = false, active = false;

  function covered() {
    const base = hero.getBoundingClientRect(), out = new Set();
    for (const el of [panel, game]) {
      const b = el.getBoundingClientRect();
      const x0 = Math.floor((b.left - base.left) / T + .02), x1 = Math.ceil((b.right - base.left) / T - .02);
      const y0 = Math.floor((b.top - base.top) / T + .02), y1 = Math.ceil((b.bottom - base.top) / T - .02);
      for (let r = y0; r < y1; r++) for (let c = x0; c < x1; c++) out.add(r * cols + c);
    }
    return out;
  }
  function visibleCells() {
    const hid = covered(), list = [];
    const full = Math.floor(H / T + .02);
    for (let r = 0; r < Math.min(rows, full); r++) for (let c = 0; c < cols; c++) if (!hid.has(r * cols + c)) list.push(r * cols + c);
    return list;
  }

  /* panels are always a whole number of tiles tall */
  function snap(el) { el.style.minHeight = ''; el.style.minHeight = Math.ceil((el.offsetHeight - 2) / T) * T + 'px'; }

  function layout() {
    const w = document.documentElement.clientWidth;
    const small = w < 760;
    cols = Math.max(6, Math.round(w / (small ? 64 : w > 1700 ? 116 : 96)));
    T = w / cols;
    const root = document.documentElement.style;
    root.setProperty('--t', T + 'px'); root.setProperty('--cols', cols);
    panel.style.minHeight = game.style.minHeight = '';
    const nav = document.querySelector('.nav').offsetHeight;
    snap(panel); snap(game);
    if (small) hero.style.height = '';
    else hero.style.height = Math.max(Math.round((Math.min(innerHeight, 1500) - nav) / T), Math.ceil(panel.offsetHeight / T) + 2) * T + 'px';
    W = w; H = hero.offsetHeight; rows = Math.ceil(H / T - .02);
    for (const c of [canvas, plain]) if (c) c.style.height = H + 'px';
    const n = cols * rows, F = () => new Float32Array(n);
    front = F(); back = F(); rotF = F(); rotB = F(); flip = F(); start = F().fill(-1); shake = F().fill(-1);
    heat = F(); dim = F(); dimTo = F(); heatTo = F(); tilt = new Float32Array(n * 2); bright = F();
    data = new Float32Array(cols * rows * 3 * 4);
    const rnd = site.random(7);
    for (let i = 0; i < n; i++) { tilt[i * 2] = rnd() - .5; tilt[i * 2 + 1] = rnd() - .5; bright[i] = .94 + rnd() * .1; }
  }

  function place(m) {
    motif = m;
    let pool = visibleCells();
    if (W >= 760) {                              // the game panel grows upwards to show its result: keep that space free
      const b = game.getBoundingClientRect(), y = hero.getBoundingClientRect().top, x = hero.getBoundingClientRect().left;
      const top = Math.round((b.top - y) / T) - 2, l = Math.round((b.left - x) / T), r = Math.round((b.right - x) / T);
      pool = pool.filter(i => { const c = i % cols; return c < l || c >= r || ((i / cols) | 0) < top; });
    }
    odd = pool[Math.floor(Math.random() * pool.length)] ?? 0;
    oddKind = Math.floor(Math.random() * 3);
    for (let i = 0; i < cols * rows; i++) {
      const c = i % cols, r = (i / cols) | 0;
      back[i] = layerOf(m, i === odd && oddKind < 2 ? oddKind + 1 : 0);
      rotB[i] = (turn(c, r) + (i === odd && oddKind === 2 ? 2 : 0)) % 4;
    }
  }
  function settle() { front.set(back); rotF.set(rotB); flip.fill(0); start.fill(-1); }
  function wave(from, speed = 46) {
    if (site.still()) { settle(); return; }
    const now = performance.now(), fc = from % cols, fr = (from / cols) | 0;
    for (let i = 0; i < cols * rows; i++) {
      const d = Math.hypot(i % cols - fc, ((i / cols) | 0) - fr);
      start[i] = now + d * speed + Math.random() * 90;
    }
    active = true;
  }

  /* ---------- the detector ----------
     Learns 96 correct tiles as 16x16 colour images, keeps 6 components
     (a linear autoencoder), then scores every visible tile by how badly
     it can be rebuilt. */
  const P = 16, DIM = P * P * 3, K = 6, TRAIN = 96;
  function sample(list) {
    const per = 32, c = document.createElement('canvas');
    c.width = per * P; c.height = Math.ceil(list.length / per) * P;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    list.forEach((t, i) => {
      x.save();
      x.beginPath(); x.rect((i % per) * P, ((i / per) | 0) * P, P, P); x.clip();
      x.translate((i % per + .5) * P + (Math.random() - .5) * .7, (((i / per) | 0) + .5) * P + (Math.random() - .5) * .7);
      x.rotate(t.turn * Math.PI / 2);
      x.drawImage(layers[t.layer], -P / 2 - .5, -P / 2 - .5, P + 1, P + 1);
      x.restore();
    });
    const px = x.getImageData(0, 0, c.width, c.height).data;
    return list.map((t, i) => {
      const v = new Float32Array(DIM), ox = (i % per) * P, oy = ((i / per) | 0) * P;
      for (let y = 0, k = 0; y < P; y++) for (let q = 0; q < P; q++) {
        const o = ((oy + y) * c.width + ox + q) * 4;
        for (let b = 0; b < 3; b++) v[k++] = px[o + b] / 255 * t.light + (Math.random() - .5) * .03;
      }
      return v;
    });
  }
  function train(X) {
    const mean = new Float32Array(DIM);
    for (const v of X) for (let j = 0; j < DIM; j++) mean[j] += v[j] / X.length;
    const R = X.map(v => v.map((a, j) => a - mean[j])), comps = [];
    for (let k = 0; k < K; k++) {
      let w = Float32Array.from({ length: DIM }, () => Math.random() - .5);
      for (let it = 0; it < 12; it++) {
        const nw = new Float32Array(DIM);
        for (const v of R) { let d = 0; for (let j = 0; j < DIM; j++) d += v[j] * w[j]; for (let j = 0; j < DIM; j++) nw[j] += d * v[j]; }
        let s = 0; for (let j = 0; j < DIM; j++) s += nw[j] * nw[j]; s = Math.sqrt(s) || 1;
        for (let j = 0; j < DIM; j++) w[j] = nw[j] / s;
      }
      for (const v of R) { let d = 0; for (let j = 0; j < DIM; j++) d += v[j] * w[j]; for (let j = 0; j < DIM; j++) v[j] -= d * w[j]; }
      comps.push(w);
    }
    return v => {
      const r = v.map((a, j) => a - mean[j]);
      for (const w of comps) { let d = 0; for (let j = 0; j < DIM; j++) d += r[j] * w[j]; for (let j = 0; j < DIM; j++) r[j] -= d * w[j]; }
      let s = 0; for (let j = 0; j < DIM; j++) s += r[j] * r[j];
      return Math.sqrt(s / DIM);
    };
  }
  function detect() {
    const cells = visibleCells(), t0 = performance.now();
    const good = Array.from({ length: TRAIN }, () => ({ layer: layerOf(motif, 0), turn: 0, light: .94 + Math.random() * .1 }));
    const err = train(sample(good));
    const scores = sample(cells.map(i => ({
      layer: back[i], turn: (rotB[i] - turn(i % cols, (i / cols) | 0) + 4) % 4, light: bright[i]
    }))).map(err);
    const ms = performance.now() - t0;
    let best = 0; scores.forEach((s, i) => { if (s > scores[best]) best = i; });
    const rest = scores.reduce((a, b) => a + b, 0) - scores[best];
    return { cells, scores, best, ms, ratio: scores[best] / (rest / (scores.length - 1)) };
  }

  function score() { scoreEl.textContent = `You ${you}, model ${model}`; }
  function newWall(from) {
    dimTo.fill(0); heatTo.fill(0); active = true; done = false; busy = false;
    runBtn.textContent = 'Let the model look'; bars.hidden = true; snap(game);
    place((motif + 1) % MOTIFS.length); wave(from);
  }
  function look() {
    if (busy) return;
    if (done) { say.textContent = 'New pattern, new mistake. Find the wrong tile, or let the model look.'; newWall(odd); return; }
    busy = true; runBtn.setAttribute('aria-busy', 'true');
    settle();
    const r = detect(), hit = r.cells[r.best], right = hit === odd, slow = site.still() ? 0 : 1;
    r.cells.forEach(i => setTimeout(() => { if (done || busy) { dimTo[i] = i === hit ? 0 : 1; active = true; } }, slow * (i % cols) / cols * 1000));
    setTimeout(() => {
      heatTo[hit] = 1; active = true; busy = false; done = true; runBtn.removeAttribute('aria-busy');
      if (right) model++;
      score();
      const where = `column ${hit % cols + 1}, row ${((hit / cols) | 0) + 1}`;
      say.textContent = right
        ? `Found it: ${where}. The model learned ${TRAIN} good tiles in ${Math.max(1, Math.round(r.ms))} ms, then tried to redraw each one here. This one came out ${r.ratio.toFixed(1)} times worse than average.`
        : `The model picked ${where}, and it is mistaken. The real one is column ${odd % cols + 1}, row ${((odd / cols) | 0) + 1}.`;
      runBtn.textContent = 'Lay a new wall';
      const top = Math.max(...r.scores);
      bars.innerHTML = r.scores.map((s, i) => `<i style="height:${Math.max(4, s / top * 100).toFixed(1)}%"${i === r.best ? ' class="hit"' : ''}></i>`).join('');
      bars.hidden = false; snap(game);
    }, slow * 1150);
  }
  runBtn.addEventListener('click', look);

  canvas.addEventListener('click', e => {
    if (busy) return;
    const b = canvas.getBoundingClientRect();
    const i = ((e.clientY - b.top) / T | 0) * cols + ((e.clientX - b.left) / T | 0);
    if (done) { look(); return; }
    if (i === odd) {
      you++; score();
      say.textContent = ['You found it: a piece was missing. Here is another wall.', 'You found it: one piece had the wrong colour. Here is another wall.', 'You found it: that tile was laid upside down. Here is another wall.'][oddKind];
      newWall(i);
    } else {
      shake[i] = performance.now(); active = true;
      say.textContent = 'That tile is fine. Keep looking, or let the model try.';
    }
  });

  /* ---------- WebGL ---------- */
  const VERT = `#version 300 es
  void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
  const FRAG = `#version 300 es
  precision highp float; precision highp sampler2DArray;
  uniform vec2 uRes,uLight; uniform float uT; uniform sampler2D uS; uniform sampler2DArray uA;
  out vec4 o;
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  vec2 back(vec2 u,float r){ u-=.5; for(int i=0;i<int(r+.5);i++) u=vec2(u.y,-u.x); return u+.5; }
  void main(){
    vec2 g=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uT;
    vec2 gx=dFdx(g),gy=dFdy(g);
    ivec2 c=ivec2(floor(g)); vec2 f=fract(g); float aa=1.4/uT;
    vec4 a=texelFetch(uS,ivec2(c.x,c.y*3),0),b=texelFetch(uS,ivec2(c.x,c.y*3+1),0),d=texelFetch(uS,ivec2(c.x,c.y*3+2),0);
    float an=b.x*3.14159265,cs=cos(an),sn=sin(an);
    float y=(f.y-.5)/max(abs(cs),.004)+.5;
    vec2 u=vec2((f.x-.5)*(1.+.28*sn*(y-.5)*sign(cs))+.5,y);
    vec2 id=vec2(c);
    vec2 q=abs(u-.5)+(vec2(n(g*5.3+id.yx),n(g*5.3+9.+id))-.5)*.007;
    vec2 e=max(q-(.484-.022),0.); float m=length(e)-.022;
    float mask=1.-smoothstep(-aa,aa,m);
    bool fr=b.x<.5;
    vec3 col=textureGrad(uA,vec3(back((u-.5)/.968+.5,fr?a.z:a.w),fr?a.x:a.y),gx,gy).rgb;
    col=pow(col,vec3(1.08));
    col*=d.z*(.965+.07*n(g*7.));
    float edge=max(q.x,q.y); col*=1.-.16*smoothstep(.41,.485,edge);
    vec3 N=vec3(d.xy*.17+(vec2(n(g*2.7+3.),n(g*2.7+41.))-.5)*.16,1.);
    N.xy+=sign(u-.5)*smoothstep(.425,.484,q)*.75; N.y+=sn*1.1; N=normalize(N);
    vec3 L=vec3(uLight-g,2.6); float dist=length(L); L/=dist;
    vec3 H=normalize(L+vec3(0,0,1));
    float s=max(dot(N,H),0.),at=1./(1.+.035*dist*dist);
    vec3 K=normalize(vec3(-.5,-.75,1.)); float k=max(dot(N,normalize(K+vec3(0,0,1))),0.);
    col=col*(.80+.24*max(dot(N,L),0.)*at+.14*max(dot(N,K),0.));
    col+=(pow(s,130.)*.85+pow(s,18.)*.16)*at+pow(k,60.)*.10;
    col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*.16+.80,b.z);
    float rim=smoothstep(.385,.40,edge);
    col=mix(col,vec3(.886,.27,.165),b.y*rim);
    vec3 gr=vec3(.80,.82,.83)*(.90+.14*n(g*46.));
    gr*=mix(1.,.62,sn*step(.5,abs(y-.5)));
    o=vec4(mix(gr,col,mask),1.);
  }`;

  let plain = null;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  let U = null, stateTex;
  function setup() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    U = {}; for (const k of ['uRes', 'uLight', 'uT', 'uS', 'uA']) U[k] = gl.getUniformLocation(p, k);
    const A = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, A);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, S, S, layers.length);
    layers.forEach((c, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, c));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    stateTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, stateTex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U.uS, 0); gl.uniform1i(U.uA, 1);
  }
  let glOK = false, flat = null;
  if (gl) { try { setup(); glOK = true; } catch (err) { console.warn('Tile shader unavailable:', err.message); } }
  if (!glOK) {                                   // no WebGL2: the same wall in plain 2D, drawn on top
    plain = document.createElement('canvas'); plain.className = 'wall'; plain.style.pointerEvents = 'none';
    plain.setAttribute('aria-hidden', 'true'); canvas.after(plain); flat = plain.getContext('2d');
  }

  function size() {
    const r = Math.min(devicePixelRatio || 1, 1.5);
    for (const c of [canvas, plain]) if (c) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
  }

  const light = { x: 4, y: 2, tx: 4, ty: 2, mouse: 0 };
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const b = canvas.getBoundingClientRect();
    light.tx = (e.clientX - b.left) / T; light.ty = (e.clientY - b.top) / T; light.mouse = performance.now();
  }, { passive: true });

  function step(now) {
    active = false;
    for (let i = 0; i < cols * rows; i++) {
      if (start[i] >= 0) {
        const t = (now - start[i]) / 620;
        if (t >= 1) { front[i] = back[i]; rotF[i] = rotB[i]; flip[i] = 0; start[i] = -1; }
        else { active = true; flip[i] = t <= 0 ? 0 : t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); }
      } else if (shake[i] >= 0) {
        const t = (now - shake[i]) / 420;
        if (t >= 1) { shake[i] = -1; flip[i] = 0; } else { active = true; flip[i] = Math.abs(Math.sin(t * 9.42)) * .13 * (1 - t); }
      }
      for (const [v, to] of [[dim, dimTo], [heat, heatTo]]) if (v[i] !== to[i]) {
        v[i] += (to[i] - v[i]) * .16; if (Math.abs(to[i] - v[i]) < .01) v[i] = to[i]; else active = true;
      }
    }
  }
  function draw(now) {
    const still = site.still();
    if (!still && now - light.mouse > 2500) {
      light.tx = cols * (.62 + .34 * Math.sin(now / 5200)); light.ty = rows * (.42 + .36 * Math.sin(now / 3700 + 1));
    }
    const ease = still ? 1 : .07;
    light.x += (light.tx - light.x) * ease; light.y += (light.ty - light.y) * ease;
    if (!glOK) { drawFlat(); return; }
    const row = cols * 4;
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      let o = r * 3 * row + c * 4;
      data[o] = front[i]; data[o + 1] = back[i]; data[o + 2] = rotF[i]; data[o + 3] = rotB[i];
      o += row; data[o] = flip[i]; data[o + 1] = heat[i]; data[o + 2] = dim[i];
      o += row; data[o] = tilt[i * 2]; data[o + 1] = tilt[i * 2 + 1]; data[o + 2] = bright[i];
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, rows * 3, 0, gl.RGBA, gl.FLOAT, data);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uT, canvas.width / cols); gl.uniform2f(U.uLight, light.x, light.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function drawFlat() {
    const t = canvas.width / cols; flat.fillStyle = '#cdd2d4'; flat.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < cols * rows; i++) {
      flat.save(); flat.translate((i % cols + .5) * t, ((i / cols | 0) + .5) * t);
      flat.scale(1, Math.max(.03, Math.abs(Math.cos(flip[i] * Math.PI)))); flat.globalAlpha = 1 - dim[i] * .8;
      const f = flip[i] < .5; flat.rotate((f ? rotF[i] : rotB[i]) * Math.PI / 2);
      flat.drawImage(layers[f ? front[i] : back[i]], -t * .484, -t * .484, t * .968, t * .968); flat.restore();
    }
  }

  site.loop(hero, now => { step(now); draw(now); }, () => { settle(); dim.set(dimTo); heat.set(heatTo); draw(performance.now()); });

  function build(first) {
    layout(); size();
    place(first ? 0 : motif); done = busy = false; bars.hidden = true; runBtn.textContent = 'Let the model look';
    if (first && !site.still()) { front.fill(0); wave(cols * rows - cols, 58); } else settle();
    draw(performance.now());
  }
  const ready = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]) : Promise.resolve();
  build(true);
  ready.then(() => { const h = H; layout(); if (H !== h || !front.some(v => v)) build(true); });
  let lastW = document.documentElement.clientWidth, timer;
  addEventListener('resize', () => {
    const w = document.documentElement.clientWidth;
    if (w === lastW && w < 760) return;           // mobile address bar
    clearTimeout(timer); timer = setTimeout(() => { lastW = w; build(false); }, 150);
  });
  score();

  site.tiles = { layers, layerOf, detect, state: () => ({ odd, oddKind, cols, rows, you, model, glOK }) };
})();
