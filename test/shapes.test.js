// Symuluje ludzkie, krzywe rysowanie i mierzy skuteczność rozpoznawania.
import { SHAPES, recognize, resample } from '../src/shapes.js';
let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const G = () => R() + R() + R() - 1.5;
function human(name) {
  let p = SHAPES[name].map((q) => [q[0] + G() * 0.07, q[1] + G() * 0.07]);
  if (name === 'circle') { const s = Math.floor(R() * 40), c = SHAPES.circle.slice(0, -1); p = [...c.slice(s), ...c.slice(0, s + 1 - Math.round(R() * 3))]; }
  if (name === 'tri') { const T = SHAPES.tri.slice(0, 3).map((q) => [q[0] + G() * 0.09, q[1] + G() * 0.09]), s = Math.floor(R() * 3); p = [T[s], T[(s + 1) % 3], T[(s + 2) % 3], T[s].map((v) => v + G() * 0.12)]; }
  if (name === 'line') { const a = R() * 6.28; p = [[0, 0], [Math.cos(a), Math.sin(a)]]; }
  if (R() < 0.5) p = p.slice().reverse();
  p = resample(p, 36);
  // zaokrąglanie rogów + drżenie ręki
  for (let k = 0; k < 2; k++) p = p.map((q, i) => (i && i < 35 ? [(p[i - 1][0] + q[0] + p[i + 1][0]) / 3, (p[i - 1][1] + q[1] + p[i + 1][1]) / 3] : q));
  const a = G() * 0.22, sx = 140 * (0.7 + R() * 0.8), sy = 140 * (0.7 + R() * 0.8), f = R() * 6;
  return p.map(([x, y], i) => { x = (x - 0.5) * sx + G() * 2.5 + Math.sin(i * 0.3 + f) * 3; y = (y - 0.5) * sy + G() * 2.5 + Math.cos(i * 0.27 + f) * 3; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; });
}
let bad = 0;
for (const k of Object.keys(SHAPES)) {
  const res = {}; let sc = 0; const M = 300;
  for (let i = 0; i < M; i++) { const r = recognize(human(k)); res[r.name] = (res[r.name] || 0) + 1; if (r.name === k) sc += r.score; }
  const acc = (res[k] || 0) / M; if (acc < 0.93) bad++;
  console.log(k.padEnd(7), (acc * 100).toFixed(1) + '%', 'śr. ocena', (sc / (res[k] || 1)).toFixed(2), JSON.stringify(res));
}
process.exit(bad ? 1 : 0);
