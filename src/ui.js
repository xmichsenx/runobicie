// HUD, menu, liczby obrażeń i rysowanie atramentem na ekranie.
import * as THREE from 'three';
import { SPELLS, ORDER } from './spells.js';
import { SHAPES } from './shapes.js';
import { T } from './i18n.js';

const $ = (s) => document.querySelector(s);
const path = (pts) => 'M' + pts.map((p) => `${(p[0] * 40 + 4).toFixed(1)} ${(p[1] * 40 + 4).toFixed(1)}`).join('L');
export const icon = (id) => { const s = SPELLS[id], p = SHAPES[s.shape], d = path(p); return `<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#0b070f" stroke-width="10"/><path d="${d}" stroke="${s.css}" stroke-width="5"/><circle cx="${p[0][0] * 40 + 4}" cy="${p[0][1] * 40 + 4}" r="4.4" fill="#fff" stroke="#0b070f" stroke-width="2"/></svg>`; };

export class UI {
  constructor() {
    this.cv = $('#ink'); this.cx = this.cv.getContext('2d'); this.nums = []; this.ghosts = []; this.lag = [1, 1]; this.cache = {};
    this.relang();
    this.el = { hpN: $('#hpN'), mpN: $('#mpN'), hp: $('.hp .fill'), hpL: $('.hp .lag'), mp: $('.mp .fill'), fb: $('.big .fill'), fl: $('.big .lag'), cross: $('#cross'), fs: $('#foeStat'), ms: $('#meStat'), dash: [...document.querySelectorAll('#dash i')] };
  }
  // teksty zależne od języka
  relang() {
    this.cache = {}; document.title = T.title;
    document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; });
    $('#book').innerHTML = ORDER.map((k) => `<div class="sp" data-k="${k}" style="--c:${SPELLS[k].css}">${icon(k)}<b>${SPELLS[k].name}</b><small>${SPELLS[k].mana}</small><u></u></div>`).join('');
    this.sp = Object.fromEntries([...document.querySelectorAll('.sp')].map((e) => [e.dataset.k, { e, u: e.querySelector('u') }]));
    $('#runes').innerHTML = ORDER.map((k) => `<div class="rn" style="--c:${SPELLS[k].css}">${icon(k)}<div><b>${SPELLS[k].name}</b><span>${SPELLS[k].desc}</span></div><em>${SPELLS[k].mana} ${T.mana}</em></div>`).join('');
  }
  resize() { const d = Math.min(devicePixelRatio || 1, 2); this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; this.cx.setTransform(d, 0, 0, d, 0, 0); }
  show(id, on) { $('#' + id).classList.toggle('hide', !on); }
  set(k, el, prop, v) { if (this.cache[k] !== v) { this.cache[k] = v; prop === 'text' ? (el.textContent = v) : (el.style[prop] = v); } }

  hud(p, b, dt) {
    const E = this.el, sx = (v) => `scaleX(${Math.max(0, v).toFixed(3)})`, hp = p.hp / p.maxHp, fh = b.hp / b.maxHp;
    this.lag[0] += (hp - this.lag[0]) * Math.min(1, dt * 3.5); this.lag[1] += (fh - this.lag[1]) * Math.min(1, dt * 3.5);
    this.set('hpn', E.hpN, 'text', String(Math.ceil(p.hp))); this.set('mpn', E.mpN, 'text', String(Math.floor(p.mana)));
    this.set('hp', E.hp, 'transform', sx(hp)); this.set('hpl', E.hpL, 'transform', sx(this.lag[0])); this.set('mp', E.mp, 'transform', sx(p.mana / 100)); this.set('fb', E.fb, 'transform', sx(fh)); this.set('fl', E.fl, 'transform', sx(this.lag[1]));
    const st = (d) => [d.disarmT > 0 && T.st.disarm, d.slowT > 0 && T.st.slow, d.burnT > 0 && T.st.burn, d.shieldT > 0 && T.st.shield, d.healT > 0 && T.st.heal].filter(Boolean).join(' · ');
    this.set('fs', E.fs, 'text', st(b)); this.set('ms', E.ms, 'text', st(p)); E.dash.forEach((e, i) => { const on = p.dashes > i; if (e._o !== on) { e._o = on; e.classList.toggle('on', on); } });
    for (const k of ORDER) { const { e, u } = this.sp[k], s = SPELLS[k], cd = p.cds[k] || 0, no = p.mana < s.mana || cd > 0 || p.disarmT > 0, hot = p.drawing && p.guess === k; if (e._n !== no) { e._n = no; e.classList.toggle('no', no); } if (e._h !== hot) { e._h = hot; e.classList.toggle('hot', hot); } this.set('cd' + k, u, 'height', cd > 0 ? `${Math.round((cd / s.cd) * 100)}%` : '0'); }
    if (this._d !== p.drawing) { this._d = p.drawing; E.cross.classList.toggle('off', p.drawing); }
  }
  hitmark() { const c = this.el.cross; c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); clearTimeout(this._hm); this._hm = setTimeout(() => c.classList.remove('hit'), 200); }
  pips(me, foe, need) { $('#pips').innerHTML = Array.from({ length: need }, (_, i) => `<i class="${me > i ? 'me' : ''}"></i>`).join('') + '<s></s>' + Array.from({ length: need }, (_, i) => `<i class="${foe > need - 1 - i ? 'foe' : ''}"></i>`).join(''); }
  foe(F) { $('#foeName').textContent = F.name; $('#foeName').style.color = F.color; this.cache = {}; this.lag = [1, 1]; }
  pop(t, css, sub = '') { $('#pop').innerHTML = `<div style="color:${css}">${t}<small>${sub}</small></div>`; }
  say(t) { const e = $('#say'); e.textContent = t; e.classList.add('on'); clearTimeout(this._s); this._s = setTimeout(() => e.classList.remove('on'), 2300); }
  banner(t, col) { $('#banner').innerHTML = t ? `<div style="${col ? 'color:' + col : ''}">${t}</div>` : ''; }
  card(F) { const c = $('#card'); if (!F) { c.classList.remove('on'); return; } c.style.setProperty('--col', F.color); c.querySelector('h2').textContent = F.name; c.querySelector('p').textContent = F.title; c.querySelector('q').textContent = F.lines.intro; c.classList.add('on'); }
  hint(t) { if (this._ht !== t) { this._ht = t; $('#hint').textContent = t || ''; } }

  number(pos, text, css, size = 1) {
    const e = document.createElement('span'); e.textContent = text; e.style.color = css; const u = parseFloat(getComputedStyle(document.body).fontSize) / 1.25; e.style.fontSize = `${u * 3.1 * size}px`; $('#nums').appendChild(e);
    this.nums.push({ e, p: pos.clone(), t: 0, vx: (Math.random() - 0.5) * 130, vy: -170 - Math.random() * 60, x: 0, y: 0 }); if (this.nums.length > 24) this.nums.shift().e.remove();
  }
  clear() { for (const n of this.nums) n.e.remove(); this.nums = []; this.ghosts = []; this.cx.clearRect(0, 0, innerWidth, innerHeight); this._dirty = false; $('#pop').innerHTML = ''; this.hint(''); }

  frame(dt, cam, player) {
    const v = new THREE.Vector3();
    this.nums = this.nums.filter((n) => {
      n.t += dt; if (n.t > 0.95) { n.e.remove(); return false; } n.vy += 420 * dt; n.x += n.vx * dt; n.y += n.vy * dt; v.copy(n.p).project(cam); if (v.z > 1) { n.e.style.opacity = 0; return true; }
      const s = n.t < 0.1 ? 1.9 - n.t * 9 : 1; n.e.style.opacity = n.t > 0.7 ? (0.95 - n.t) * 4 : 1; n.e.style.transform = `translate(${((v.x + 1) / 2) * innerWidth + n.x}px, ${((1 - v.y) / 2) * innerHeight + n.y}px) translate(-50%,-50%) scale(${s})`; return true;
    });
    // --- tusz ---
    const c = this.cx, W = innerWidth, H = innerHeight; if (!player.drawing && !this.ghosts.length) { if (this._dirty) { c.clearRect(0, 0, W, H); this._dirty = false; } return; }
    this._dirty = true; c.clearRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.lineCap = c.lineJoin = 'round';
    this.ghosts = this.ghosts.filter((g) => { g.t += dt; const k = g.t / g.dur; if (k >= 1) return false; c.save(); c.globalAlpha = 1 - k * k; const s = g.ok ? 1 + k * 0.35 : 1; c.translate(g.cx, g.cy + (g.ok ? 0 : k * 40)); c.scale(s, s); c.translate(-g.cx, -g.cy); this.stroke(g.pts, g.css, g.ok ? 1 + (1 - k) * 0.9 : 0.8); c.restore(); return true; });
    if (player.drawing && player.pts.length) this.stroke([...player.pts, [player.cx, player.cy]], player.guess ? SPELLS[player.guess].css : '#ffe9b0', 1, true);
    c.restore();
  }
  stroke(pts, css, k = 1, live = false) {
    const c = this.cx, u = Math.max(0.7, innerHeight / 900); if (pts.length < 2) return;
    const P = () => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const l = pts[pts.length - 1]; c.lineTo(l[0], l[1]); };
    c.strokeStyle = '#120d17'; c.lineWidth = 19 * u * k; P(); c.stroke(); c.shadowColor = css; c.shadowBlur = 22; c.strokeStyle = css; c.lineWidth = 11 * u * k; P(); c.stroke(); c.shadowBlur = 0; c.strokeStyle = '#fff'; c.lineWidth = 3.6 * u * k; P(); c.stroke();
    if (live) { const l = pts[pts.length - 1], t = performance.now() / 60; c.fillStyle = '#fff'; c.strokeStyle = '#120d17'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.628 + t * 0.3, r = (i % 2 ? 5 : 15) * u; c.lineTo(l[0] + Math.cos(a) * r, l[1] + Math.sin(a) * r); } c.closePath(); c.stroke(); c.fill(); }
  }
  ghost(pts, ok, css) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } this.ghosts.push({ pts: pts.slice(), ok, css: ok ? css : '#8a8094', t: 0, dur: ok ? 0.32 : 0.45, cx: (a + c) / 2, cy: (b + d) / 2 }); }
}
