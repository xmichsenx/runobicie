// Pomocnik do testów w przeglądarce (tylko tryb dev): steruje grą krok po kroku prawdziwymi zdarzeniami myszy.
import { SHAPES, resample } from '../src/shapes.js';
const g = window.__g, cv = document.querySelector('#game');
export const T = {
  run(sec, each) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { g.advance(1 / 60, performance.now()); if (each && each(i) === true) return i; } return n; },
  show() { g.pipe.render(g.scene, g.cam); },
  fight(foe) { g.G.manual = true; document.querySelector(`.fo[data-k=${foe}]`).click(); document.querySelector('#play').click(); g.G.t = 99; T.run(6, () => g.G.state === 'fight'); },
  draw(shape, { part = 1, up = true, sz = 260, fps = 26 } = {}) {
    const p = resample(SHAPES[shape], fps + 1); cv.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true })); let q = p[0];
    for (let i = 1; i < p.length * part; i++) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round((p[i][0] - q[0]) * sz), movementY: Math.round((p[i][1] - q[1]) * sz) })); q = p[i]; T.run(1 / 60); }
    if (up) T.up();
  },
  up() { window.dispatchEvent(new MouseEvent('mouseup', { button: 2 })); },
  key(c, d) { window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c })); },
  st() { const f = (v) => +v.toFixed(1); return { s: g.G.state, paused: g.G.paused, hp: f(g.player.hp), mana: f(g.player.mana), bhp: f(g.bot.hp), rounds: [g.G.me, g.G.foe], ppos: g.player.pos.toArray().map(f), bpos: g.bot.pos.toArray().map(f) }; },
};
window.T = T;
