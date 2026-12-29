// Zasady walki: statystyki, pociski, statusy, obszary, beczki.
import * as THREE from 'three';
import { SPELLS } from './spells.js';
import { T } from './i18n.js';
import { segCapsule } from './physics.js';
import { SH } from './fx.js';
import { L_FX } from './pipeline.js';

const V3 = THREE.Vector3;
const rnd = (a, b) => a + Math.random() * (b - a);
export const MANA_REGEN = 12.5;

export class Duelist {
  constructor(name, isPlayer) {
    this.name = name; this.isPlayer = isPlayer;
    this.pos = new V3(); this.vel = new V3(); this.r = 0.42; this.h = 1.85; this.onGround = true;
    this.maxHp = 100; this.dmgMul = 1; this.speed = 6.4; this.passive = false;
    this.reset(0, 0);
  }
  reset(x, z) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.hp = this.maxHp; this.mana = 100; this.cds = {};
    this.slowT = this.disarmT = this.burnT = this.healT = this.shieldT = this.shieldAge = this.dashT = this.sinceHit = 0; this.dashes = 2; this.dashCd = 0; this.burnTick = 0; this.dead = false;
  }
  center(v = new V3()) { return v.set(this.pos.x, this.pos.y + 1.15, this.pos.z); }
  why(id) { const s = SPELLS[id]; if (this.disarmT > 0) return T.disarmed; if ((this.cds[id] || 0) > 0) return T.notReady; if (this.mana < s.mana) return T.noMana; return null; }
  can(id) { return !this.dead && !this.why(id); }
  // przyspieszanie w stronę zadanej prędkości; odrzuty wygasają naturalnie
  steer(wx, wz, dt) {
    const k = this.slowT > 0 ? 0.5 : 1, sp = this.speed * k; wx *= sp; wz *= sp;
    const a = (this.onGround ? 62 : 17) * dt, dx = wx - this.vel.x, dz = wz - this.vel.z, d = Math.hypot(dx, dz);
    if (d <= a) { this.vel.x = wx; this.vel.z = wz; } else { this.vel.x += (dx / d) * a; this.vel.z += (dz / d) * a; }
  }
  dash(dx, dz) {
    if (this.dashes < 1 || this.dashT > 0 || this.slowT > 1.8) return false;
    const l = Math.hypot(dx, dz) || 1; this.dashes--; this.dashT = 0.17; this.dd = [dx / l, dz / l]; this.vel.y = Math.max(this.vel.y, 1.5); return true;
  }
  tick(dt) {
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    for (const k of ['slowT', 'disarmT', 'burnT', 'healT', 'shieldT']) this[k] = Math.max(0, this[k] - dt);
    this.shieldAge += dt; this.sinceHit += dt;
    this.mana = Math.min(100, this.mana + MANA_REGEN * dt);
    if (this.dashes < 2) { this.dashCd += dt; if (this.dashCd > 2.2) { this.dashes++; this.dashCd = 0; } } else this.dashCd = 0;
    if (this.healT > 0) this.hp = Math.min(this.maxHp, this.hp + (SPELLS.heal.amount / SPELLS.heal.dur) * dt * (this.healK || 1));
    if (this.dashT > 0) { this.dashT -= dt; this.vel.x = this.dd[0] * 21; this.vel.z = this.dd[1] * 21; if (this.dashT <= 0) { this.vel.x *= 0.35; this.vel.z *= 0.35; } }
  }
}

function shieldMesh(r) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 0 }, hit: { value: 0 }, inside: { value: 0 } },
    vertexShader: 'varying vec3 p, n, v; void main(){ p = position; n = normalMatrix*normal; vec4 m = modelViewMatrix*vec4(position,1.); v = -m.xyz; gl_Position = projectionMatrix*m; }',
    fragmentShader: `varying vec3 p, n, v; uniform float t, a, hit, inside;
      float hexd(vec2 q){ q = abs(q); return max(dot(q, vec2(.5,.866)), q.x); }
      void main(){ vec3 d = normalize(p); vec2 uv = vec2(atan(d.x,d.z)*2.6, d.y*3.4)*1.6; vec2 s = vec2(1.,1.732), h = s*.5; vec2 A = mod(uv,s)-h, B = mod(uv-h,s)-h; vec2 g = dot(A,A)<dot(B,B)?A:B;
        float e = step(.43, hexd(g)); float f = 1.-abs(dot(normalize(n), normalize(v))); f = mix(f, .35, inside);
        float band = step(.93, fract(d.y*1.2 - t*.9)); vec3 c = mix(vec3(.12,.42,1.), vec3(.7,1.,1.4), step(.72,f));
        float al = (e*.55 + step(.72,f)*.75 + f*.22 + band*.4 + hit*.5) * mix(1., .5, inside); gl_FragColor = vec4(c*(1.3+hit*2.), clamp(al,0.,.95)*a); }`,
  }));
  m.layers.set(L_FX); m.renderOrder = 4; m.visible = false; return m;
}

export class Combat {
  constructor(scene, arena, fx, on) {
    this.scene = scene; this.arena = arena; this.world = arena.world; this.fx = fx; this.on = on; this.P = []; this.holes = [];
    this.meshes = {};
    this.shields = [shieldMesh(1.35), shieldMesh(1.35)]; this.shields[0].material.uniforms.inside.value = 1; scene.add(...this.shields);
  }
  setup(player, bot) { this.a = player; this.b = bot; }
  foe(d) { return d === this.a ? this.b : this.a; }
  clear() { for (const p of this.P) this.scene.remove(p.m); for (const h of this.holes) this.scene.remove(h.m); this.P = []; this.holes = []; }

  projMesh(id) {
    const s = SPELLS[id], c = new THREE.Color(s.col), g = new THREE.Group(), hot = (k) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(k), fog: false });
    const add = (geo, mat, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); g.add(m); return m; };
    if (id === 'spark') add(new THREE.OctahedronGeometry(0.1), hot(2.4), 1, 1, 3.4);
    else if (id === 'disarm') { add(new THREE.OctahedronGeometry(0.13), hot(2.2), 1, 1, 3); add(new THREE.TorusGeometry(0.2, 0.035, 5, 14), hot(1.6)); }
    else if (id === 'ice') { add(new THREE.OctahedronGeometry(0.17), hot(1.5), 0.8, 0.8, 3.2); for (let i = 0; i < 3; i++) { const m = add(new THREE.OctahedronGeometry(0.1), hot(1.1), 0.6, 0.6, 2.4); const a = i * 2.09; m.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, -0.16); } }
    else if (id === 'fire') { add(new THREE.IcosahedronGeometry(0.33, 1), hot(1.5)); }
    else { add(new THREE.IcosahedronGeometry(0.34, 2), new THREE.MeshBasicMaterial({ color: 0x07010c, fog: false })); add(new THREE.TorusGeometry(0.52, 0.045, 6, 22), hot(2)).rotation.x = 1.2; }
    return g;
  }

  // origin: czubek różdżki; dir: znormalizowany kierunek celowania; q: jakość rysunku 0..1
  cast(owner, id, origin, dir, q = 0.8, aimFrom = null) {
    const s = SPELLS[id], crit = q >= 0.93, foe = this.foe(owner), pan = this.pan(origin), vol = owner.isPlayer ? 1 : 0.75;
    owner.mana -= s.mana; if (s.cd) owner.cds[id] = s.cd;
    this.on.sfx(id, vol, pan);
    const dmg = (s.dmg || 0) * (0.85 + q * 0.2) * (crit ? 1.35 : 1) * owner.dmgMul;
    if (id === 'shield') { owner.shieldT = s.dur; owner.shieldAge = 0; this.fx.ring(owner.center(), 2, s.col, 0.35); return; }
    if (id === 'heal') { owner.healT = s.dur; owner.healK = crit ? 1.3 : 1; owner.burnT = 0; this.fx.ring(owner.pos.clone().setY(owner.pos.y + 0.1), 2.2, s.col, 0.5, new V3(0, 1, 0)); return; }
    this.fx.emit({ pos: origin, n: 9, color: s.col, spread: 3, vel: dir.clone().multiplyScalar(2), size: owner.isPlayer ? 0.06 : 0.16, life: 0.25, shape: SH.STAR, bright: 2, drag: 3 });
    if (s.kind === 'hitscan') {
      const from = aimFrom || origin, far = 60, hit = this.world.ray(from, dir, far), t = hit ? hit.t : far, end = from.clone().addScaledVector(dir, t);
      const c = segCapsule(from, end, foe.pos.x, foe.pos.z, foe.pos.y + 0.3, foe.pos.y + 1.6);
      const p = from.clone().lerp(end, c.t);
      if (c.d < 0.95 && !foe.dead) {
        const at = foe.center(); at.y = Math.max(foe.pos.y + 0.4, Math.min(foe.pos.y + 1.6, p.y)); this.fx.lightning(origin, at);
        this.damage(foe, dmg, { el: id, crit, pos: at, dir, knock: s.knock, from: owner });
        this.fx.emit({ pos: at, n: 16, color: [s.col, 0xffffff], spread: 7, size: 0.22, life: 0.35, shape: SH.STAR, bright: 2, drag: 3 }); this.fx.light(at, s.col, 32, 0.25);
      } else {
        this.fx.lightning(origin, end); this.fx.emit({ pos: end, n: 14, color: [s.col, 0xffffff], spread: 5, size: 0.2, life: 0.35, shape: SH.STAR, bright: 2, grav: 6 });
        if (hit) { this.fx.mark(end, new V3(hit.nx, hit.ny, hit.nz), 1.3); if (hit.col?.barrel) this.explodeBarrel(hit.col.barrel); }
      }
      return;
    }
    const m = this.projMesh(id); m.position.copy(origin); this.scene.add(m);
    this.P.push({ id, s, owner, m, p: origin.clone(), v: dir.clone().multiplyScalar(s.speed), life: 3, dmg, crit, t: 0, reflected: false, tr: 0 });
  }

  pan(p) { return this.on.pan ? this.on.pan(p) : 0; }

  damage(d, amount, { el, crit, pos, dir, knock = 0, dot = false } = {}) {
    if (d.dead) return false;
    const at = pos || d.center();
    if (d.shieldT > 0 && !dot) { this.on.block(d, at); this.shields[d === this.a ? 0 : 1].material.uniforms.hit.value = 1; this.on.sfx('block', 1, this.pan(at)); d.shieldT = Math.max(0.01, d.shieldT - amount * 0.03); return false; }
    d.hp -= amount; d.sinceHit = 0;
    if (!dot) {
      if (dir && knock) { d.vel.x += dir.x * knock; d.vel.z += dir.z * knock; if (knock > 5) { d.vel.y = Math.max(d.vel.y, knock * 0.45); d.onGround = false; } }
      if (el === 'ice') { d.slowT = 3; this.fx.emit({ pos: at, n: 14, color: [0xbff6ff, 0x5fe3ff], spread: 5, size: 0.24, life: 0.6, shape: SH.SHARD, grav: 9, bright: 1.3 }); }
      if (el === 'disarm') { d.disarmT = 1.8; }
      if (el === 'fire') { d.burnT = 3; d.burnTick = 0; }
    }
    this.on.hit(d, amount, { el, crit, pos: at, dot });
    if (d.hp <= 0) { d.hp = 0; d.dead = true; d.shieldT = d.healT = 0; if (dir) d.vel.set(dir.x * 5, 4, dir.z * 5); this.on.death(d, el); }
    return true;
  }

  aoe(pos, r, dmg, el, opt = {}) {
    for (const d of [this.a, this.b]) {
      if (d === opt.skip || d.dead) continue;
      const c = d.center(), v = c.clone().sub(pos), l = v.length();
      if (l < r + 0.4) { const k = l < 1.2 ? 1 : 1 - 0.65 * ((l - 1.2) / (r - 0.8)); v.y = 0; v.normalize(); this.damage(d, dmg * k * (d === opt.owner ? 0.4 : 1), { el, crit: opt.crit, pos: c, dir: v, knock: (opt.knock ?? 8) * k }); }
    }
    for (const b of this.arena.barrels) if (!b.dead && Math.hypot(b.x - pos.x, b.y + 0.5 - pos.y, b.z - pos.z) < r) b.fuse ??= 0.13;
  }

  explodeBarrel(b) {
    if (b.dead) return; b.dead = b.col.dead = true; b.fuse = null; b.timer = 16; b.g.visible = false;
    const p = new V3(b.x, b.y + 0.7, b.z), el = { fire: 'fire', ice: 'ice', shock: 'shock' }[b.type], c = { fire: [0xff6a1a, 0xffd23a], ice: [0x5fe3ff, 0xffffff], shock: [0x9a6cff, 0xe6d8ff] }[b.type];
    this.fx.explosion(p, 3.6, c[0], c[1]); this.fx.debris(p, 14, 0x9a6a3c, 8, 0.13); this.fx.mark(new V3(b.x, b.y, b.z), new V3(0, 1, 0), 4.6);
    this.on.sfx('boom', 1.1, this.pan(p)); this.on.shake(p, 1); this.aoe(p, 4, 24, el, { knock: 11 });
  }

  impact(p, normal, target) {
    const { s, id } = p, c = s.col;
    if (id === 'void') { this.hole(p); return; }
    if (s.aoe) {
      this.fx.explosion(p.p, s.aoe, c, 0xffd23a); this.on.sfx('boom', 0.9, this.pan(p.p)); this.on.shake(p.p, 0.8);
      if (normal) { this.fx.mark(p.p, normal, 3); this.fx.debris(p.p, 7, 0xd8b08a, 6, 0.1); }
      this.aoe(p.p, s.aoe, p.dmg, id, { owner: p.owner, crit: p.crit, knock: s.knock });
      return;
    }
    this.fx.emit({ pos: p.p, n: 12, color: [c, 0xffffff], spread: 6, size: 0.24, life: 0.35, shape: SH.STAR, bright: 1.8, drag: 3, grav: 4 });
    this.fx.emit({ pos: p.p, color: c, size: 1.1, size1: 1.4, life: 0.13, shape: SH.BURST, bright: 1.4, spin: 0 });
    this.fx.ring(p.p, id === 'spark' ? 0.6 : 1.1, c, 0.25);
    if (normal) { this.fx.mark(p.p, normal, id === 'spark' ? 0.55 : 0.9); this.fx.debris(p.p, 3, 0xd8b08a, 4, 0.06); }
    if (target) this.damage(target, p.dmg, { el: id, crit: p.crit, pos: p.p.clone(), dir: p.v.clone().normalize(), knock: s.knock });
  }

  hole(p) {
    const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 3), new THREE.MeshBasicMaterial({ color: 0x05000a, fog: false })); g.add(core);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.25 + i * 0.5, 0.05 - i * 0.008, 5, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? 0x8a3cff : 0xff50e0).multiplyScalar(1.8), fog: false })); r.rotation.set(1.2 + i * 0.22, i * 0.5, 0); g.add(r); }
    g.position.copy(p.p); g.position.y = Math.max(1.5, p.p.y); this.scene.add(g);
    this.holes.push({ m: g, t: 0, owner: p.owner, tick: 0, dmg: p.dmg }); this.on.sfx('void', 1.2, this.pan(p.p)); this.on.shake(p.p, 0.8); this.fx.ring(p.p, 5, 0xe03cff, 0.5);
  }

  update(dt) {
    const w = this.world, tmp = new V3(), prev = new V3();
    for (const p of this.P) {
      p.t += dt; p.life -= dt; const foe = this.foe(p.owner), s = p.s;
      // delikatne samonaprowadzanie
      if (!foe.dead) { foe.center(tmp).sub(p.p); const l = tmp.length(); tmp.divideScalar(l); const sp = p.v.length(), d = p.v.clone().divideScalar(sp), dot = d.dot(tmp); if (dot > 0.93 && l > 1) { d.lerp(tmp, Math.min(1, s.homing * dt * 1.5)).normalize(); p.v.copy(d).multiplyScalar(sp); } }
      prev.copy(p.p); p.p.addScaledVector(p.v, dt); const L = p.v.length() * dt, dir = p.v.clone().normalize();
      const hit = L > 0 ? w.ray(prev, dir, L + s.r * 0.4) : null, end = hit ? prev.clone().addScaledVector(dir, hit.t) : p.p;
      let done = false;
      if (!foe.dead) {
        const sh = foe.shieldT > 0, c = segCapsule(prev, end, foe.pos.x, foe.pos.z, foe.pos.y + 0.35, foe.pos.y + 1.6);
        if (c.d < foe.r + s.r + (sh ? 0.75 : 0)) {
          p.p.copy(prev).lerp(end, c.t);
          if (sh && foe.shieldAge < SPELLS.shield.reflect && !p.reflected && p.id !== 'void') {
            // idealny blok: pocisk wraca do nadawcy
            const back = p.owner.center().sub(p.p).normalize(); p.owner = foe; p.v.copy(back).multiplyScalar(s.speed * 1.25); p.p.addScaledVector(back, 0.6); p.reflected = true; p.life = 3; p.dmg *= 1.2;
            this.shields[foe === this.a ? 0 : 1].material.uniforms.hit.value = 1; this.fx.ring(p.p, 1.6, 0x9fe0ff, 0.3); this.on.reflect(foe, p.p); this.on.sfx('reflect', 1, this.pan(p.p)); p.m.position.copy(p.p); continue;
          }
          this.impact(p, null, foe); done = true;
        }
      }
      if (!done && hit) { p.p.copy(end); if (hit.col?.barrel) this.explodeBarrel(hit.col.barrel); this.impact(p, new V3(hit.nx, hit.ny, hit.nz)); done = true; }
      if (!done && (p.life <= 0 || (p.id === 'void' && p.t > 1.5))) { if (p.id === 'void') this.hole(p); done = true; }
      if (done) { p.dead = true; this.scene.remove(p.m); continue; }
      p.m.position.copy(p.p); p.m.lookAt(p.p.x + p.v.x, p.p.y + p.v.y, p.p.z + p.v.z); p.m.rotateZ(p.t * (p.id === 'disarm' ? 16 : 7));
      if (p.id === 'fire') p.m.scale.setScalar(1 + Math.sin(p.t * 40) * 0.12);
      p.tr -= dt;
      if (p.tr <= 0) {
        p.tr = 0.016; const back = dir.clone().multiplyScalar(-1.5);
        if (p.id === 'fire') { this.fx.emit({ pos: p.p, n: 2, color: [0xff5a12, 0xffb52e, 0xffe27a], vel: back, spread: 0.9, size: 0.42, life: 0.38, shape: SH.PUFF, bright: 1.5, jit: 0.1 }); if (Math.random() < 0.35) this.fx.emit({ pos: p.p, color: 0x4a3a44, spread: 0.5, size: 0.3, size1: 0.42, life: 0.7, grav: -1.5, shape: SH.PUFF }); }
        else if (p.id === 'void') this.fx.emit({ pos: p.p, n: 2, color: [0xe03cff, 0x6a2cff], spread: 1.4, size: 0.24, life: 0.5, shape: SH.STAR, bright: 1.8, jit: 0.3 });
        else this.fx.emit({ pos: p.p, n: 2, color: [s.col, s.col, 0xffffff], vel: back, spread: 0.5, size: p.id === 'spark' ? 0.17 : 0.25, life: 0.3, shape: p.id === 'ice' ? SH.SHARD : SH.STAR, bright: 1.8, jit: 0.05 });
      }
    }
    this.P = this.P.filter((p) => !p.dead);

    for (const h of this.holes) {
      h.t += dt; const e = Math.min(1, h.t * 4) * Math.min(1, (3 - h.t) * 4); h.m.scale.setScalar(Math.max(0.01, e * (1 + Math.sin(h.t * 22) * 0.04)));
      h.m.children.forEach((c, i) => { if (i) c.rotation.z += dt * (6 - i); });
      const foe = this.foe(h.owner), v = h.m.position.clone().sub(foe.center()), l = v.length(); v.normalize();
      if (l < 8.5 && !foe.dead && foe.shieldT <= 0) { const k = 34 * (1 - l / 10); foe.vel.addScaledVector(v, k * dt * (foe.onGround ? 2 : 1)); }
      h.tick -= dt; if (h.tick <= 0) { h.tick = 0.3; if (l < 4.6) this.damage(foe, h.dmg * 0.46, { el: 'void', dot: foe.shieldT <= 0, pos: foe.center() }); }
      const a = Math.random() * 6.28, q = 3.2 + Math.random() * 2, o = new V3(Math.cos(a) * q, rnd(-1, 1.6), Math.sin(a) * q);
      this.fx.emit({ pos: h.m.position.clone().add(o), n: 2, color: [0xe03cff, 0x7a3cff, 0xffffff], vel: o.clone().multiplyScalar(-2.4).add(new V3(-o.z, 0, o.x)), size: 0.25, life: 0.4, shape: SH.STAR, bright: 1.8, jit: 0.3 });
      if (h.t >= 3) { h.dead = true; this.scene.remove(h.m); this.fx.explosion(h.m.position, 2.6, 0xe03cff, 0xffffff); this.on.sfx('boom', 0.7, this.pan(h.m.position)); }
    }
    this.holes = this.holes.filter((h) => !h.dead);

    for (const b of this.arena.barrels) if (b.fuse != null) { b.fuse -= dt; if (b.fuse <= 0) this.explodeBarrel(b); }

    [this.a, this.b].forEach((d, i) => {
      const m = this.shields[i], u = m.material.uniforms; const on = d.shieldT > 0; u.a.value += ((on ? 1 : 0) - u.a.value) * Math.min(1, dt * 14); m.visible = u.a.value > 0.02; u.t.value += dt; u.hit.value = Math.max(0, u.hit.value - dt * 4);
      m.position.set(d.pos.x, d.pos.y + (i ? 1.05 : 1.6), d.pos.z); m.scale.setScalar(0.7 + 0.3 * u.a.value);
      if (d.dead) return;
      if (d.burnT > 0) { d.burnTick -= dt; if (d.burnTick <= 0) { d.burnTick = 0.5; this.damage(d, 1.4, { el: 'fire', dot: true, pos: d.center() }); } if (i) this.fx.emit({ pos: d.center(), n: 1, color: [0xff5a12, 0xffc02e], jit: 0.4, vel: { x: 0, y: 1.6, z: 0 }, spread: 0.4, size: 0.3, life: 0.45, shape: SH.PUFF, bright: 1.5 }); }
      if (!i) return;
      if (d.healT > 0 && Math.random() < 0.4) this.fx.emit({ pos: d.center(), color: 0x7dff5a, jit: 0.6, vel: { x: 0, y: 1.4, z: 0 }, size: 0.28, size1: 0.1, life: 0.8, shape: SH.CROSS, bright: 1.3, spin: 0 });
      if (d.slowT > 0 && Math.random() < 0.3) this.fx.emit({ pos: d.center(), color: 0xbff6ff, jit: 0.6, size: 0.15, life: 0.6, grav: 2, shape: SH.SHARD, bright: 1.4 });
      if (d.disarmT > 0 && Math.random() < 0.4) this.fx.emit({ pos: d.center().setY(d.pos.y + 2), color: 0xffe04a, jit: 0.4, size: 0.2, life: 0.35, shape: SH.STAR, bright: 1.6 });
    });
  }
}
