import './style.css';
import * as THREE from 'three';
import { Pipeline } from './pipeline.js';
import { buildArena } from './arena.js';
import { FX } from './fx.js';
import { Combat } from './combat.js';
import { Player } from './player.js';
import { Bot, FOES } from './bot.js';
import { UI } from './ui.js';
import { SPELLS } from './spells.js';
import { segCapsule } from './physics.js';
import { initAudio, sfx, setVolume, music, drawHum } from './audio.js';

const $ = (s) => document.querySelector(s), V3 = THREE.Vector3;
const canvas = $('#game');
const NEED = 2; // rundy do wygranej
const FOE_KEYS = Object.keys(FOES);

const store = { sens: 1, vol: 0.7, mus: true, ass: true, foe: 'adept', wins: {} };
try { Object.assign(store, JSON.parse(localStorage.getItem('runobicie') || '{}')); } catch { /* brak dostępu do pamięci – gramy na domyślnych */ }
const save = () => { try { localStorage.setItem('runobicie', JSON.stringify(store)); } catch { /* jw. */ } };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) {
  document.body.innerHTML = '<p style="padding:3em;font-size:1.4em">Ta gra potrzebuje WebGL 2. Włącz akcelerację sprzętową w przeglądarce i odśwież stronę.</p>'; throw e;
}
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const pipe = new Pipeline(renderer), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(82, 1, 0.03, 700);
scene.add(cam);
const arena = buildArena(scene), fx = new FX(scene), ui = new UI();

const G = { state: 'menu', t: 0, me: 0, foe: 0, paused: false, slow: 1, stop: 0, stats: null, menuT: 0 };
const on = {
  sfx, pan: (p) => { const d = p.clone().sub(cam.position); const r = d.x * Math.cos(player.yaw) - d.z * Math.sin(player.yaw); return (r / (d.length() + 2)) * 0.8; },
  shake: (p, k) => { player.trauma = Math.min(1, player.trauma + (k * 7) / (6 + p.distanceTo(player.pos))); },
  say: (t) => ui.say(t),
  hit(d, amt, { el, crit, pos, dot }) {
    const css = { fire: '#ff8a2a', ice: '#7fe9ff', bolt: '#c9a8ff', shock: '#c9a8ff', void: '#f07aff', disarm: '#ff5a72' }[el] || '#fff';
    if (d === bot) {
      const n = Math.max(1, Math.round(amt)); ui.number(pos.clone().setY(pos.y + 0.6), String(n), css, dot ? 0.55 : crit ? 1.45 : 0.8 + Math.min(0.5, amt / 60)); G.stats.dmg += amt;
      if (!dot) { bot.m.hurt(); ui.hitmark(); sfx('hit', 0.9, on.pan(pos)); G.stats.hits++; if (crit) { ui.number(pos.clone().setY(pos.y + 1.1), 'KRYTYK!', '#ffc21a', 0.85); sfx('crit'); } if (amt > 12) G.stop = 0.055; bot.say(bot.hp < bot.maxHp * 0.3 ? 'low' : 'hit', 0.3); }
      if (el === 'disarm' && bot.interrupt()) ui.number(pos.clone().setY(pos.y + 1.4), 'PRZERWANO!', '#ff5a72', 0.7);
    } else {
      player.hurt = Math.min(1, (player.hurt || 0) + (dot ? 0.12 : 0.35 + amt / 45)); if (!dot) { sfx('hurt'); player.trauma = Math.min(1, player.trauma + 0.28 + amt / 70); }
      if (el === 'disarm') { player.cancelDraw(); ui.pop('ROZBROJONY!', '#ff5a72'); }
    }
  },
  block(d, p) { if (d === bot) ui.number(p, 'BLOK', '#7fc4ff', 0.8); else player.trauma = Math.min(1, player.trauma + 0.2); },
  reflect(d, p) { if (d === player) { ui.pop('ODBICIE!', '#7fc4ff'); G.stats.reflect++; } else ui.number(p, 'ODBITE!', '#7fc4ff', 0.9); },
  death(d) {
    if (G.state !== 'fight') return; const won = d === bot; won ? G.me++ : G.foe++; ui.pips(G.me, G.foe, NEED); ui.hint(''); player.cancelDraw(); bot.interrupt(); G.state = 'over'; G.t = 0; G.slow = 0.22; G.won = won;
    if (won) { fx.explosion(bot.center(), 2.2, 0xffc21a, 0xffffff); fx.debris(bot.center(), 12, new THREE.Color(bot.F.look.robe).getHex(), 7, 0.1); if (bot.m.hat) bot.hatV = new V3((Math.random() - 0.5) * 2, 6, -2); ui.banner('NOKAUT!'); } else { ui.banner('LEŻYSZ!', '#f0364a'); bot.say('win'); }
    sfx('boom', 1); 
  },
  cast(id, q, pts) {
    if (G.state !== 'fight') return;
    if (!id) { if (pts.length > 4) { ui.ghost(pts, false); ui.pop('CO TO MA BYĆ?', '#b8aebf', 'runa nierozpoznana'); sfx('fizzle'); G.stats.miss++; } return; }
    const why = player.why(id), s = SPELLS[id]; if (why) { ui.ghost(pts, false); ui.pop(why, '#ff5a72', s.name); sfx('deny'); return; }
    ui.ghost(pts, true, s.css); const perfect = q >= 0.93; ui.pop(s.name, s.css, `${perfect ? 'PERFEKCYJNIE ' : ''}${Math.round(q * 100)}%`); G.stats.casts++; G.stats.q += q; G.stats.best = Math.max(G.stats.best, q); player.recoil = 1;
    cam.updateMatrixWorld(true); const eye = cam.position.clone(), dir = player.aimDir(), org = player.tipWorld(); let aim;
    const c = bot.center(), toF = c.clone().sub(eye), dist = toF.length();
    if (player.assist && !bot.dead && toF.normalize().dot(dir) > 0.985 && arena.world.los(eye, c)) { aim = c; if (s.speed) { const t = dist / s.speed; aim.x += bot.vel.x * t * 0.7; aim.z += bot.vel.z * t * 0.7; } if (s.kind === 'hitscan') dir.copy(aim).sub(eye).normalize(); }
    else { const h = arena.world.ray(eye, dir, 60); let t = h ? h.t : 60; const sc = segCapsule(eye, eye.clone().addScaledVector(dir, t), bot.pos.x, bot.pos.z, bot.pos.y + 0.3, bot.pos.y + 1.7); if (sc.d < 0.8) t *= sc.t; aim = eye.clone().addScaledVector(dir, Math.max(2, t)); }
    combat.cast(player, id, org, s.kind === 'hitscan' ? dir : aim.sub(org).normalize(), q, eye);
  },
};
const player = new Player(cam, ui, on), bot = new Bot(scene, fx, on), combat = new Combat(scene, arena, fx, on);
combat.setup(player, bot);

// ---------- przebieg gry ----------
function lock() { if (document.pointerLockElement === canvas) return; try { canvas.requestPointerLock({ unadjustedMovement: true })?.catch?.(() => canvas.requestPointerLock()?.catch?.(() => {})); } catch { /* piaskownica bez pointer lock – sterowanie działa dalej na movementX */ } }
function pickFoe(k) { store.foe = k; save(); bot.setFoe(k); bot.reset(0, -3); document.querySelectorAll('.fo').forEach((e) => e.classList.toggle('on', e.dataset.k === k)); }
function toMenu() { G.state = 'menu'; G.paused = false; G.slow = 1; G.menuT = 0; for (const s of ['hud', 'pause', 'end']) ui.show(s, false); ui.show('menu', true); ui.banner(''); ui.card(null); ui.clear(); combat.clear(); fx.clear(); arena.reset(); player.arm.visible = false; player.reset(0, 15); pickFoe(store.foe); music(false); if (document.pointerLockElement) document.exitPointerLock(); }
function startMatch() {
  initAudio(); setVolume(store.vol); sfx('start'); lock(); G.me = G.foe = 0; G.stats = { dmg: 0, hits: 0, casts: 0, q: 0, best: 0, miss: 0, reflect: 0, t: 0 };
  ui.show('menu', false); ui.show('end', false); ui.pips(0, 0, NEED); setupRound(); G.state = 'intro'; ui.show('hud', false); player.arm.visible = false; G.carded = false; music(store.mus);
}
function setupRound() { combat.clear(); fx.clear(); arena.reset(); ui.clear(); ui.banner(''); ui.foe(bot.F); player.reset(0, 15); bot.reset(0, -15); player.hurt = 0; G.t = 0; G.slow = 1; G.last = -1; bot.hatV = null; player.arm.visible = true; player.updateCam(0.016, 0.016); }
function endMatch() {
  G.state = 'end'; const w = G.me >= NEED, s = G.stats; if (w) store.wins[bot.key] = (store.wins[bot.key] || 0) + 1; save(); sfx(w ? 'win' : 'lose'); ui.banner(''); ui.show('hud', false); ui.show('end', true); $('#endT').textContent = w ? 'WYGRANA!' : 'PORAŻKA'; $('#endT').style.color = w ? '' : 'var(--red)'; $('#endQ').textContent = w ? `${bot.F.name} zbiera zęby z posadzki.` : `„${bot.F.lines.win[0]}”`;
  const row = (a, b) => `<span>${a}</span><b>${b}</b>`; $('#stats').innerHTML = row('Wynik rund', `${G.me} : ${G.foe}`) + row('Zadane obrażenia', Math.round(s.dmg)) + row('Rzucone czary', s.casts) + row('Średnia dokładność run', s.casts ? Math.round((s.q / s.casts) * 100) + '%' : '–') + row('Najlepsza runa', Math.round(s.best * 100) + '%') + row('Odbite pociski', s.reflect);
  $('#next').classList.toggle('hide', FOE_KEYS.indexOf(bot.key) >= FOE_KEYS.length - 1); if (document.pointerLockElement) document.exitPointerLock();
}
function pause(v) { if (v && !['fight', 'count', 'intro', 'over'].includes(G.state)) return; G.paused = v; ui.show('pause', v); player.keys = {}; player.cancelDraw(); drawHum(false); if (v) { music(false); if (document.pointerLockElement) document.exitPointerLock(); } else { music(store.mus); lock(); } }

// ---------- wejście ----------
let hadLock = false;
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === canvas; if (!l && hadLock && !G.paused) pause(true); hadLock = l; });
addEventListener('blur', () => { if (!G.paused && G.state === 'fight') pause(true); });
addEventListener('mousemove', (e) => { if (G.paused || !['fight', 'count'].includes(G.state)) return; if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; player.look(e.movementX, e.movementY); });
addEventListener('mousedown', (e) => {
  if (G.paused || e.target.closest?.('.scr')) return; if (G.state === 'intro') { if (G.t > 0.4) G.t = 99; return; }
  if (['fight', 'count'].includes(G.state)) { lock(); if (G.state === 'fight' && e.button === 2) { $('#pop').innerHTML = ''; player.startDraw(); } }
});
addEventListener('mouseup', (e) => { if (e.button === 2 && G.state === 'fight') player.endDraw(); });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && G.state !== 'menu' && G.state !== 'end' && !G.paused) e.preventDefault();
  if (e.code === 'Escape' && !e.repeat) { if (G.paused) pause(false); else if (!hadLock) pause(true); return; }
  if (e.repeat || G.paused) return; player.keys[e.code] = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') player.wantDash = true;
  if (e.code === 'KeyM') { store.mus = !store.mus; $('#oMus').checked = store.mus; save(); if (G.state !== 'menu') music(store.mus); }
});
addEventListener('keyup', (e) => { player.keys[e.code] = false; });

$('#foes').innerHTML = FOE_KEYS.map((k) => { const F = FOES[k]; return `<button class="fo" data-k="${k}" style="--c:${F.color}"><span><span class="fn">${F.name}</span><small>${F.title}</small></span><em>${F.diff}</em></button>`; }).join('');
document.querySelectorAll('.fo').forEach((e) => e.addEventListener('click', () => { initAudio(); sfx('ui'); pickFoe(e.dataset.k); }));
$('#play').onclick = startMatch; $('#again').onclick = startMatch; $('#resume').onclick = () => pause(false); $('#quit').onclick = $('#back').onclick = toMenu;
$('#next').onclick = () => { pickFoe(FOE_KEYS[FOE_KEYS.indexOf(bot.key) + 1]); startMatch(); };
const bind = (id, k, fn) => { const e = $(id); const ck = e.type === 'checkbox'; ck ? (e.checked = store[k]) : (e.value = store[k]); fn(store[k]); e.addEventListener('input', () => { store[k] = ck ? e.checked : +e.value; fn(store[k]); save(); }); };
bind('#oSens', 'sens', (v) => (player.sens = v)); bind('#oVol', 'vol', setVolume); bind('#oMus', 'mus', () => {}); bind('#oAss', 'ass', (v) => (player.assist = v));

function resize() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); pipe.resize(innerWidth, innerHeight); ui.resize(); }
addEventListener('resize', resize);

// ---------- pętla ----------
const look = new V3();
function introCam(t) {
  const k = Math.min(1, t / 0.9), e = 1 - (1 - k) ** 3, tt = 0.02 * Math.min(t, 3), p = bot.pos;
  const wide = cam.aspect; cam.position.set(p.x + 3.4 - e * 1.9 + tt, 1.0 + e * 0.35, p.z + 8 - e * 4.9); look.set(p.x - 0.62 * Math.min(1.4, wide / 1.4) * -1 * -1, 1.28, p.z); cam.lookAt(look); cam.rotateZ(0.06); cam.fov = 48; cam.updateProjectionMatrix();
}
function step(dt, rdt) {
  const active = G.state === 'fight';
  G.t += G.state === 'over' ? rdt : dt;
  if (G.state === 'menu') {
    G.menuT += rdt; const a = Math.sin(G.menuT * 0.25) * 0.45; cam.fov = 44; cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * 6.2 + bot.pos.x, 1.55, bot.pos.z + Math.cos(a) * 6.2); look.set(bot.pos.x, 1.3, bot.pos.z); cam.lookAt(look);
    bot.vel.x = bot.vel.z = 0; bot.yaw = a * 0.7; bot.pos.set(0, 0.36, -3); bot.m.group.position.copy(bot.pos); bot.m.group.rotation.y = bot.yaw; const c = (Math.sin(G.menuT * 0.9) + 1) / 2 > 0.62; bot.m.update(rdt, { speed: 0, grounded: true, cast: c ? 1 : 0, casting: c }); player.hurt = 0;
    if (c && Math.random() < 0.5) fx.emit({ pos: bot.m.tipWorld(new V3()), color: bot.F.look.glow, spread: 0.7, size: 0.1, life: 0.5, shape: 2, bright: 2 });
    return;
  }
  if (G.state === 'end') { bot.update(dt, combat, player, false); player.update(dt, rdt, arena.world, bot, false); return; }
  if (G.state === 'intro') {
    introCam(G.t); const t = G.t, fr = t > 0.9; bot.m.group.position.copy(bot.pos); bot.m.group.rotation.y = bot.yaw + 0.3; bot.m.update(fr ? 0.0001 : rdt, { speed: 0, grounded: true, cast: 1, casting: !fr });
    if (fr && !G.carded) { G.carded = true; ui.card(bot.F); sfx('boom', 0.8); } if (t > 3.4) { ui.card(null); G.state = 'count'; G.t = 0; G.last = -1; player.arm.visible = true; ui.show('hud', true); } return;
  }
  if (G.state === 'count') { const n = Math.floor(G.t / 0.62); if (n !== G.last) { G.last = n; if (n === 0) ui.banner(`RUNDA ${G.me + G.foe + 1}`); else if (n === 2) { ui.banner('GOTÓW?'); sfx('beep'); } else if (n === 4) { ui.banner('BIJ!', '#f0364a'); sfx('go'); G.state = 'fight'; G.t = 0; } } }
  if (G.state === 'fight') {
    if (G.t > 0.7 && G.last !== 'c') { G.last = 'c'; ui.banner(''); } G.stats.t += dt;
    ui.hint(!G.stats.casts && G.t > 1.2 ? 'Wyceluj, przytrzymaj PPM i narysuj runę z prawego dolnego rogu, potem puść' : '');
  }
  if (G.state === 'over') { if (G.t > 1.1) G.slow = Math.min(1, G.slow + rdt * 2); if (G.t > 3.1) { if (G.me >= NEED || G.foe >= NEED) endMatch(); else { setupRound(); G.state = 'count'; } return; } }
  player.update(dt, rdt, arena.world, bot, active || G.state === 'count' ? active : false); bot.update(dt, combat, player, active); combat.update(dt);
  // czapka odlatuje przy nokaucie
  if (bot.hatV && bot.m.hat) { const h = bot.m.hat; bot.hatV.y -= 9 * dt; h.position.addScaledVector(bot.hatV, dt); h.rotation.x += dt * 5; h.rotation.z += dt * 3; if (h.position.y < -1.5 && G.t > 0.5) bot.hatV = null; }
  if (player.drawing) drawHum(true, player.dv, -player.cy / innerHeight); else drawHum(false);
  if (bot.passive && !bot.dead && bot.sinceHit > 4) bot.hp = Math.min(bot.maxHp, bot.hp + 20 * dt);
}

let last = performance.now();
// Automatyczna rozdzielczość: schodzi w dół tylko wtedy, gdy to realnie przyspiesza grę
// (przy limicie odświeżania, np. 30 Hz na baterii, cofa zmianę i więcej nie próbuje).
const res = { n: 0, sum: 0, before: 0, locked: false, warm: 2 };
function autoRes(raw) {
  if (res.locked || raw > 0.2 || document.hidden) return;
  if (res.warm > 0) { res.warm -= raw; return; }
  res.n++; res.sum += raw; if (res.sum < 1.2) return;
  const avg = res.sum / res.n; res.n = res.sum = 0; const set = (s) => { pipe.scale = s; pipe.resize(innerWidth, innerHeight); res.warm = 0.4; };
  if (res.before && avg > res.before * 0.92) { set(res.prev); res.locked = true; return; }
  if (avg > 0.0205 && pipe.scale > 0.5) { res.before = avg; res.prev = pipe.scale; set(Math.max(0.5, pipe.scale * 0.8)); } else res.before = 0;
}
function advance(rdt, now) {
  let dt = rdt * G.slow; if (G.stop > 0) { G.stop -= rdt; dt *= 0.08; }
  step(dt, rdt); arena.update(dt); fx.update(dt, cam, pipe.color.height); if (!['menu', 'intro', 'end'].includes(G.state)) { ui.hud(player, bot, rdt); ui.frame(rdt, cam, player); }
  player.hurt = Math.max(0, (player.hurt || 0) - rdt * 1.5); const u = pipe.grade.uniforms, fight = !['menu', 'intro'].includes(G.state); u.hurt.value = fight ? Math.max(player.hurt, player.hp < 28 && !player.dead ? 0.32 + Math.sin(now / 170) * 0.1 : 0) : 0; u.frost.value = fight ? Math.min(1, player.slowT) : 0; u.low.value = fight && player.dead ? 0.75 : 0; u.aberr.value = player.trauma * 0.6 + player.kick * 0.35;
}
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const raw = (now - last) / 1000; last = now; const rdt = Math.min(0.05, Math.max(0.0001, raw));
  autoRes(raw);
  if (!G.paused) advance(rdt, now);
  pipe.render(scene, cam);
}
resize(); toMenu(); requestAnimationFrame(frame);
if (import.meta.env.DEV) window.__g = { G, player, bot, combat, fx, arena, pipe, ui, on, cam, scene, renderer, advance };
