// Rozpoznawanie kształtów rysowanych jednym pociągnięciem (y rośnie w dół).
// Oparte na $1/$N: próbkowanie -> normalizacja -> odległość do wzorców, ale z zachowaniem
// orientacji (V i Λ to różne zaklęcia) i z prostymi warunkami geometrycznymi.
const N = 48;

const arc = (cx, cy, rx, ry, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const spiral = (a0, turns, dir) => Array.from({ length: 91 }, (_, i) => { const t = i / 90, a = a0 + dir * t * turns * Math.PI * 2, r = 0.05 + 0.45 * t; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; });
const P = Math.PI;

// kanoniczne kształty (do ikon, podpowiedzi i run bota)
export const SHAPES = {
  line: [[0.02, 0.62], [0.98, 0.38]],
  v: [[0.05, 0.08], [0.5, 0.95], [0.95, 0.08]],
  caret: [[0.05, 0.92], [0.5, 0.05], [0.95, 0.92]],
  tri: [[0.5, 0.05], [0.98, 0.92], [0.02, 0.92], [0.5, 0.05]],
  z: [[0.05, 0.08], [0.95, 0.08], [0.05, 0.92], [0.95, 0.92]],
  circle: arc(0.5, 0.5, 0.47, 0.47, -P / 2, 1.5 * P, 40),
  s: [...arc(0.5, 0.27, 0.4, 0.23, -0.12 * P, -1.5 * P), ...arc(0.5, 0.73, 0.4, 0.23, -0.5 * P, 0.88 * P).slice(1)],
  spiral: spiral(0, 2.4, 1),
};

export const pathLen = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

export function resample(p, n = N) {
  const L = pathLen(p), step = L / (n - 1), out = [p[0].slice()];
  if (L < 1e-6) return Array.from({ length: n }, () => p[0].slice());
  let acc = 0, prev = p[0];
  for (let i = 1; i < p.length; i++) {
    let d = Math.hypot(p[i][0] - prev[0], p[i][1] - prev[1]);
    while (acc + d >= step && out.length < n) {
      const t = (step - acc) / d, q = [prev[0] + (p[i][0] - prev[0]) * t, prev[1] + (p[i][1] - prev[1]) * t];
      out.push(q); prev = q; d = Math.hypot(p[i][0] - prev[0], p[i][1] - prev[1]); acc = 0;
    }
    acc += d; prev = p[i];
  }
  while (out.length < n) out.push(p[p.length - 1].slice());
  return out;
}

const bbox = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c - a, d - b]; };
const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]); };

function normalize(p) {
  const [, , w, h] = bbox(p), m = Math.max(w, h);
  // niezależne skalowanie osi, ale bardzo spłaszczone kreski nie są rozciągane do kwadratu
  const sx = 1 / Math.max(w, m * 0.35), sy = 1 / Math.max(h, m * 0.35);
  let cx = 0, cy = 0;
  for (const q of p) { cx += q[0]; cy += q[1]; }
  cx /= p.length; cy /= p.length;
  return p.map(([x, y]) => [(x - cx) * sx, (y - cy) * sy]);
}

const TEMPL = [];
const reg = (name, pts) => { for (const q of [pts, pts.slice().reverse()]) TEMPL.push({ name, pts: normalize(resample(q)) }); };
for (const k of ['v', 'caret', 'z', 's']) reg(k, SHAPES[k]);
reg('v', [[0.05, 0.05], [0.42, 0.85], [0.5, 0.95], [0.58, 0.85], [0.95, 0.05]]);
reg('caret', [[0.05, 0.95], [0.42, 0.15], [0.5, 0.05], [0.58, 0.15], [0.95, 0.95]]);
{
  const T = [[0.5, 0], [1, 0.95], [0, 0.95]];
  for (let i = 0; i < 3; i++) {
    const a = T[i], b = T[(i + 1) % 3], c = T[(i + 2) % 3];
    reg('tri', [a, b, c, a]);
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    reg('tri', [m, b, c, a, m]);
  }
  for (let i = 0; i < 12; i++) reg('circle', arc(0.5, 0.5, 0.5, 0.5, (i / 12) * 2 * P, (i / 12 + 1) * 2 * P, 40));
}

// suma skrętu (w obrotach) wygładzonej ścieżki
function winding(p) {
  let s = 0, abs = 0;
  for (let i = 2; i < p.length; i++) {
    const ax = p[i - 1][0] - p[i - 2][0], ay = p[i - 1][1] - p[i - 2][1], bx = p[i][0] - p[i - 1][0], by = p[i][1] - p[i - 1][1];
    const a = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    s += a; abs += Math.abs(a);
  }
  return [Math.abs(s) / (2 * P), abs / (2 * P)];
}

// jak bardzo skręt skupia się w 3 najostrzejszych miejscach (trójkąt ~1, koło ~0.4)
function cornerness(p) {
  const n = p.length, t = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 3 + n) % n], b = p[i], c = p[(i + 3) % n];
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    t.push(Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)));
  }
  let sum = 0;
  const used = t.slice();
  for (let k = 0; k < 3; k++) {
    let bi = 0; for (let i = 0; i < n; i++) if (used[i] > used[bi]) bi = i;
    sum += used[bi];
    for (let d = -5; d <= 5; d++) used[(bi + d + n) % n] = 0;
  }
  return sum / (2 * P);
}

/** @returns {{name:string|null, score:number}} score 0..1 */
export function recognize(raw) {
  if (raw.length < 3) return { name: null, score: 0 };
  const L = pathLen(raw), [, , w, h] = bbox(raw), diag = Math.hypot(w, h);
  if (L < 45) return { name: null, score: 0 };
  let p = resample(raw);
  p = p.map((q, i) => (i && i < N - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q));
  const ends = Math.hypot(p[0][0] - p[N - 1][0], p[0][1] - p[N - 1][1]);
  // linia: największe odchylenie od cięciwy (odporne na drżenie ręki)
  if (ends > diag * 0.85) {
    const ux = (p[N - 1][0] - p[0][0]) / ends, uy = (p[N - 1][1] - p[0][1]) / ends;
    const dev = Math.max(...p.map((q) => Math.abs((q[0] - p[0][0]) * uy - (q[1] - p[0][1]) * ux))) / ends;
    if (dev < 0.17) return { name: 'line', score: Math.min(1, 1.04 - dev * 2.6) };
  }

  const [wind] = winding(resample(raw, 80));
  if (wind > 1.45) {
    // spirala: promień musi monotonicznie rosnąć lub maleć
    const c = p.reduce((a, q) => [a[0] + q[0] / N, a[1] + q[1] / N], [0, 0]);
    const inner = Math.hypot(p[0][0] - c[0], p[0][1] - c[1]) < Math.hypot(p[N - 1][0] - c[0], p[N - 1][1] - c[1]) ? p : p.slice().reverse();
    const R = inner.map((q) => Math.hypot(q[0] - inner[0][0], q[1] - inner[0][1]));
    const f = (a, b) => R.slice(a, b).reduce((x, y) => Math.max(x, y), 0);
    const grow = f(0, 14) < f(16, 32) * 0.95 && f(16, 32) < f(32, 48) * 1.02;
    return { name: 'spiral', score: Math.min(1, (grow ? 0.72 : 0.5) + Math.min(0.28, (wind - 1.45) * 0.4)) };
  }

  const gap = ends / diag, best = {};
  const cands = [0, -0.1, 0.1, -0.2, 0.2, -0.32, 0.32].map((a) => [normalize(a ? rot(p, a) : p), Math.abs(a)]);
  for (const t of TEMPL) {
    const closed = t.name === 'circle' || t.name === 'tri';
    if (closed ? gap > 0.5 : gap < 0.32) continue;
    for (const [c, a] of cands) {
      let d = 0;
      for (let i = 0; i < N; i++) d += Math.hypot(c[i][0] - t.pts[i][0], c[i][1] - t.pts[i][1]);
      const s = 1 - d / N / 0.42 - a * 0.12 - (closed ? Math.max(0, gap - 0.15) * 0.4 : 0);
      if (s > (best[t.name] ?? -1)) best[t.name] = s;
    }
  }
  if (best.tri != null && best.circle != null) {
    const k = cornerness(p);
    best.tri += (k - 0.62) * 0.7; best.circle -= (k - 0.62) * 0.7;
  }
  let name = null, score = 0;
  for (const k in best) if (best[k] > score) { score = best[k]; name = k; }
  if (score < 0.5) return { name: null, score: Math.max(0, score), guess: name };
  return { name, score: Math.min(1, score) };
}
