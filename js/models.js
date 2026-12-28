/* The calculations behind the demos, kept free of any page code so they can be tested in Node. */
(root => {
  /* ---------- option pricing ---------- */
  function normals(rand = Math.random) {
    let spare = null;
    return () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let u, v, s;
      do { u = 2 * rand() - 1; v = 2 * rand() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      s = Math.sqrt(-2 * Math.log(s) / s); spare = v * s; return u * s;
    };
  }
  function cdf(x) {                       // standard normal, Hart/West double precision
    const a = Math.abs(x); let c;
    if (a > 37) c = 0; else {
      const e = Math.exp(-a * a / 2);
      if (a < 7.07106781186547) {
        let b = 3.52624965998911e-2 * a + .700383064443688; b = b * a + 6.37396220353165; b = b * a + 33.912866078383; b = b * a + 112.079291497871; b = b * a + 221.213596169931; b = b * a + 220.206867912376;
        c = e * b; b = 8.83883476483184e-2 * a + 1.75566716318264; b = b * a + 16.064177579207; b = b * a + 86.7807322029461; b = b * a + 296.564248779674; b = b * a + 637.333633378831; b = b * a + 793.826512519948; b = b * a + 440.413735824752; c /= b;
      } else { const b = a + 1 / (a + 2 / (a + 3 / (a + 4 / (a + .65)))); c = e / b / 2.506628274631; }
    }
    return x > 0 ? 1 - c : c;
  }
  function blackScholes(S, K, v, r, T) {
    const s = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + v * v / 2) * T) / s;
    return S * cdf(d1) - K * Math.exp(-r * T) * cdf(d1 - s);
  }
  function mertonCall(S, K, v, r, T, l, mj, sj) {   // closed-form series, used as the check for the jump model
    const k = Math.exp(mj + sj * sj / 2) - 1, lp = l * (1 + k); let sum = 0, w = Math.exp(-lp * T);
    for (let n = 0; n < 60; n++) {
      if (n) w *= lp * T / n;
      sum += w * blackScholes(S, K, Math.sqrt(v * v + n * sj * sj / T), r - l * k + n * Math.log(1 + k) / T, T);
    }
    return sum;
  }
  const JUMP = { l: 1.2, m: -.10, s: .12 };
  const HESTON = { kappa: 2.5, xi: .55, rho: -.7 };
  const STEPS = 60;
  /* One path under the pricing measure. out[] receives STEPS+1 prices. */
  function path(model, S, v, r, T, z, rand, out) {
    const dt = T / STEPS, sq = Math.sqrt(dt); let x = Math.log(S); out[0] = S;
    if (model === 'heston') {
      const { kappa: k, xi, rho } = HESTON, th = v * v, ek = Math.exp(-k * dt); let V = th;
      const k1 = .5 * dt * (k * rho / xi - .5) - rho / xi, k2 = .5 * dt * (k * rho / xi - .5) + rho / xi, k3 = .5 * dt * (1 - rho * rho), k0 = -rho * k * th * dt / xi;
      for (let i = 1; i <= STEPS; i++) {            // Andersen quadratic-exponential step
        const m = th + (V - th) * ek, s2 = V * xi * xi * ek / k * (1 - ek) + th * xi * xi / (2 * k) * (1 - ek) ** 2, psi = s2 / (m * m); let N;
        if (psi <= 1.5) { const q = 2 / psi, b2 = q - 1 + Math.sqrt(q * (q - 1)), a = m / (1 + b2); N = a * (Math.sqrt(b2) + z()) ** 2; }
        else { const p = (psi - 1) / (psi + 1), b = (1 - p) / m, u = rand(); N = u <= p ? 0 : Math.log((1 - p) / (1 - u)) / b; }
        x += r * dt + k0 + k1 * V + k2 * N + Math.sqrt(k3 * (V + N)) * z(); V = N; out[i] = Math.exp(x);
      }
      return;
    }
    const jump = model === 'merton', comp = jump ? JUMP.l * (Math.exp(JUMP.m + JUMP.s ** 2 / 2) - 1) : 0, L = Math.exp(-JUMP.l * dt);
    for (let i = 1; i <= STEPS; i++) {
      x += (r - v * v / 2 - comp) * dt + v * sq * z();
      if (jump) { let p = rand(); while (p > L) { x += JUMP.m + JUMP.s * z(); p *= rand(); } }
      out[i] = Math.exp(x);
    }
  }

  /* ---------- teller stream: tiers and rules from src/decision/decision.py ---------- */
  const TIERS = ['INFO', 'REVIEW', 'ALERT', 'BLOCK'];
  // amount mean and spread per operation, from config/archetype.yaml
  const CLIENTS = {
    'Salaried client': { Withdrawal: [300, 150, .5], Deposit: [200, 100, .05], Transfer: [450, 200, .4], Cheque: [500, 200, .05] },
    'Large company': { Withdrawal: [2000, 1000, .02], Deposit: [5000, 3000, .15], Transfer: [15000, 10000, .78], Cheque: [20000, 10000, .05] }
  };
  function reference(z, n = 6000) { return Float64Array.from({ length: n }, () => Math.abs(z())).sort(); }
  function percentile(ref, v) { let a = 0, b = ref.length; while (a < b) { const m = (a + b) >> 1; ref[m] <= v ? a = m + 1 : b = m; } return a / ref.length; }
  function decide(e, ref) {
    const [mean, sd] = CLIENTS[e.client][e.op], zv = (e.amount - mean) / sd, score = percentile(ref, Math.abs(zv));
    const dt = n => Math.round(n).toLocaleString('en-US') + ' DT', why = []; let tier = score >= .999 ? 3 : score >= .99 ? 2 : score >= .95 ? 1 : 0;
    if (tier) why.push(`Score ${score.toFixed(3)}: ${zv > 0 ? 'above' : 'below'} this client's usual ${dt(mean)}`);
    const rule = (t, s) => { why.push(s); tier = Math.max(tier, t); };
    if (e.amount >= 10000 && zv >= 2) rule(2, `Rule: over the 10,000 DT reporting threshold`);
    if (e.amount >= 8000 && e.amount <= 9999 && (e.near || 0) >= 2) rule(2, `Rule: third deposit this week just under 10,000 DT`);
    if (e.op === 'Cheque' && e.amount >= 25000 && e.amount < 30000) rule(1, `Rule: cheque close to the 30,000 DT legal ceiling`);
    if (e.duplicate) rule(1, `Rule: same transfer repeated within minutes`);
    return { tier, score, why };
  }

  /* ---------- Q-learning snake: same state, rewards and rates as the repository ---------- */
  class Snake {
    constructor(rand = Math.random, n = 10) { this.n = n; this.rand = rand; this.q = new Map(); this.eps = 1; this.episode = 0; this.best = 0; this.recent = []; this.reset(); }
    reset() { const c = this.n >> 1; this.body = [[c, c], [c - 1, c], [c - 2, c]]; this.dir = 0; this.score = 0; this.frames = 0; this.food = this.place(); }
    place() { let f; do f = [this.rand() * this.n | 0, this.rand() * this.n | 0]; while (this.body.some(b => b[0] === f[0] && b[1] === f[1])); return f; }
    hit(x, y) { return x < 0 || y < 0 || x >= this.n || y >= this.n || this.body.some(b => b[0] === x && b[1] === y); }
    state() {
      const D = Snake.D, [x, y] = this.body[0], d = this.dir, f = this.food; let s = 0;
      for (const t of [d, (d + 3) % 4, (d + 1) % 4]) s = s * 2 + +this.hit(x + D[t][0], y + D[t][1]);
      for (const b of [f[0] < x, f[0] > x, f[1] < y, f[1] > y]) s = s * 2 + +b;
      return s * 4 + d;
    }
    act(s, greedy) {
      if (!greedy && this.rand() < this.eps) return this.rand() * 3 | 0;
      const q = this.q.get(s) || [0, 0, 0]; let b = 0; for (let i = 1; i < 3; i++) if (q[i] > q[b]) b = i; return b;
    }
    step(a) {
      this.frames++; this.dir = (this.dir + a + 3) % 4;
      const D = Snake.D[this.dir], h = [this.body[0][0] + D[0], this.body[0][1] + D[1]];
      if (this.hit(h[0], h[1]) || this.frames > 100 * this.body.length) return [-10, true];
      this.body.unshift(h);
      if (h[0] === this.food[0] && h[1] === this.food[1]) { this.score++; if (this.body.length < this.n * this.n) this.food = this.place(); return [10, false]; }
      this.body.pop(); return [-.1, false];
    }
    learn() {                                       // one full training episode
      this.reset(); let s = this.state(), over = false;
      while (!over) {
        const a = this.act(s), [r, end] = this.step(a), t = this.state(), q = this.q.get(s) || [0, 0, 0], nx = this.q.get(t) || [0, 0, 0];
        q[a] += .1 * (r + .9 * Math.max(nx[0], nx[1], nx[2]) - q[a]); this.q.set(s, q); s = t; over = end;
      }
      this.episode++; this.eps = Math.max(this.eps * .995, .01); this.best = Math.max(this.best, this.score);
      this.recent.push(this.score); if (this.recent.length > 100) this.recent.shift();
    }
  }
  Snake.D = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  const api = { normals, cdf, blackScholes, mertonCall, path, STEPS, JUMP, HESTON, TIERS, CLIENTS, reference, percentile, decide, Snake };
  if (typeof module !== 'undefined') module.exports = api; else root.MODELS = api;
})(this);
