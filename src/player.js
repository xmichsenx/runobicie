// Gracz: kamera FPP, ruch, ręka z różdżką, rysowanie.
import * as THREE from 'three';
import { Duelist } from './combat.js';
import { inkMat } from './ink.js';
import { makeWand } from './mage.js';
import { recognize } from './shapes.js';
import { BY_SHAPE, SPELLS } from './spells.js';

const V3 = THREE.Vector3;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const VM = 0.28; // ręka jest mała i tuż przy kamerze, więc nie wchodzi w ściany

export class Player extends Duelist {
  constructor(camera, ui, on) {
    super('TY', true);
    this.cam = camera; this.ui = ui; this.on = on; this.keys = {}; this.yaw = 0; this.pitch = 0; this.sens = 1; this.assist = true;
    this.eye = 1.68; this.bob = 0; this.trauma = 0; this.kick = 0; this.recoil = 0; this.drawing = false; this.pts = []; this.cx = 0; this.cy = 0; this.speed = 6.6; this.roll = 0; this.land = 0; this.fov = 66;
    this.buildArm();
  }
  buildArm() {
    const o = { local: true, hatchFreq: 60, rim: 0.5, side: THREE.DoubleSide };
    const M = { robe: inkMat({ tex: 'cloth', color: 0x2f6f9e, scale: 1.7, ...o }), trim: inkMat({ tex: 'metal', color: 0xf0b83a, scale: 2.5, ...o }), glove: inkMat({ tex: 'wood', color: 0xb8743e, scale: 2.2, ...o }), dark: inkMat({ tex: 'cloth', color: 0x3a2c40, scale: 3, ...o }), wood: inkMat({ tex: 'wood', color: 0xa86a38, scale: 4, ...o }), skin: inkMat({ tex: 'skin', color: 0xe8a57c, scale: 3, ...o }) };
    const g = new THREE.Group(), hand = new THREE.Group(); g.add(hand);
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.scale.set(sx, sy, sz); q.receiveShadow = false; hand.add(q); return q; };
    const L = (p, n = 16) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), n);
    // różdżka wzdłuż -Z, dłoń w okolicy zera
    const glow = new THREE.Color(2.4, 1.8, 0.7); this.wand = makeWand(M, glow); this.wand.rotation.y = Math.PI; this.wand.scale.setScalar(1.08); hand.add(this.wand);
    add(new THREE.SphereGeometry(0.082, 12, 9), M.glove, 0.035, -0.035, 0.075, 0.2, 0, 0.2, 0.92, 0.8, 1.15);
    for (let i = 0; i < 4; i++) { const z = 0.005 + i * 0.042, r = 0.026 - i * 0.0015; add(new THREE.CapsuleGeometry(r, 0.055, 3, 8), M.glove, 0.01, 0.036, z, 0, 0, 1.35); add(new THREE.CapsuleGeometry(r * 0.95, 0.045, 3, 8), i < 2 ? M.skin : M.glove, -0.042, 0.004, z, 0.1, 0, 0.12); }
    add(new THREE.CapsuleGeometry(0.029, 0.075, 3, 8), M.glove, 0.018, 0.045, -0.035, 1.35, 0.25, 0);
    add(L([[0.062, 0], [0.066, 0.06], [0.078, 0.14]]), M.dark, 0.045, -0.055, 0.13, Math.PI / 2 + 0.18);
    add(new THREE.TorusGeometry(0.07, 0.017, 6, 16), M.trim, 0.046, -0.06, 0.165, 0.18);
    add(L([[0.09, 0.0], [0.165, -0.02], [0.16, 0.03], [0.135, 0.2], [0.14, 0.45], [0.17, 0.9]], 20), M.robe, 0.055, -0.075, 0.2, Math.PI / 2 + 0.22, 0, 0, 1, 1, 1.1);
    add(new THREE.TorusGeometry(0.162, 0.021, 6, 22), M.trim, 0.055, -0.075, 0.2, 0.22, 0, 0, 1, 1.1, 1);
    add(new THREE.TorusGeometry(0.152, 0.012, 6, 22), M.trim, 0.055, -0.092, 0.27, 0.22, 0, 0, 1, 1.1, 1);
    g.scale.setScalar(VM); this.arm = g; this.hand = hand; this.tipZ = -0.575 * 1.08; this.tip = new V3(0.3, -0.18, -0.9);
    this.cam.add(g);
  }
  reset(x, z) { super.reset(x, z); if (!this.cam) return; this.yaw = Math.atan2(x, z); this.pitch = 0; this.drawing = false; this.pts = []; this.eyeY = 1.68; this.roll = 0; }

  look(dx, dy) {
    if (this.drawing) {
      const W = innerWidth, H = innerHeight;
      this.cx = Math.max(-W * 0.48, Math.min(W * 0.48, this.cx + dx * 1.15)); this.cy = Math.max(-H * 0.46, Math.min(H * 0.46, this.cy + dy * 1.15));
      const l = this.pts[this.pts.length - 1]; const d = Math.hypot(this.cx - l[0], this.cy - l[1]); this.dv = (this.dv || 0) * 0.7 + d * 0.03;
      if (d > 3) { this.pts.push([this.cx, this.cy]); this.dirty = true; }
      return;
    }
    const k = 0.0021 * this.sens; this.yaw -= dx * k; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * k));
  }
  startDraw() { if (this.dead || this.drawing) return; this.drawing = true; this.cx = this.cy = 0; this.pts = [[0, 0]]; this.guess = null; this.dirty = false; this.dv = 0; }
  cancelDraw() { this.drawing = false; this.pts = []; }
  endDraw() {
    if (!this.drawing) return; this.drawing = false;
    const r = recognize(this.pts); const id = r.name && BY_SHAPE[r.name];
    this.on.cast(id || null, r.score, this.pts); this.pts = [];
  }
  aimDir(v = new V3()) { return v.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  eyePos(v = new V3()) { return v.set(this.pos.x, this.pos.y + this.eye, this.pos.z); }
  tipWorld(v = new V3()) { return v.copy(this.tip).multiplyScalar(0.55).applyMatrix4(this.cam.matrixWorld); }

  update(dt, rdt, world, foe, active) {
    const K = this.keys;
    let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), s = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
    if (!active || this.dead) f = s = 0;
    const l = Math.hypot(f, s) || 1, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), wx = (-sy * f + cy * s) / l, wz = (-cy * f - sy * s) / l;
    this.tick(dt);
    if (this.dashT <= 0) this.steer(wx * (this.drawing ? 0.82 : 1), wz * (this.drawing ? 0.82 : 1), dt);
    if (active && !this.dead) {
      if (K.Space && this.onGround) { this.vel.y = 7.6; this.onGround = false; this.on.sfx('jump'); }
      if (this.wantDash) { if (this.dash(f || s ? wx : -sy, f || s ? wz : -cy)) { this.on.sfx('dash', 1); this.kick = 1; } }
    }
    this.wantDash = false;
    world.move(this, dt);
    if (this.landed > 3) { this.land = Math.min(0.35, this.landed * 0.028); this.on.sfx('land', Math.min(1, this.landed / 11)); }

    // podczas rysowania mysz prowadzi różdżkę, a celownik stoi w miejscu
    if (this.drawing) {
      if (this.dirty) { this.dirty = false; const r = recognize(this.pts); this.guess = r.name ? BY_SHAPE[r.name] : null; }
      this.dv *= Math.exp(-9 * rdt);
    }
    this.updateCam(dt, rdt);
  }

  updateCam(dt, rdt) {
    const sp = Math.hypot(this.vel.x, this.vel.z), c = this.cam, t = performance.now() / 1000;
    if (this.onGround && sp > 1 && this.dashT <= 0) { const o = this.bob; this.bob += dt * sp * 1.42; if (Math.floor(o / Math.PI) !== Math.floor(this.bob / Math.PI)) this.on.sfx('step', 1, Math.floor(this.bob / Math.PI) % 2 ? 0.15 : -0.15); }
    this.eyeY = this.eyeY == null ? this.pos.y + this.eye : this.onGround ? damp(this.eyeY, this.pos.y + this.eye, 18, dt) : this.pos.y + this.eye + (this.eyeY - this.pos.y - this.eye) * Math.exp(-18 * dt);
    this.land = damp(this.land, 0, 9, dt); this.kick = damp(this.kick, 0, 7, dt); this.recoil = damp(this.recoil, 0, 9, dt); this.trauma = Math.max(0, this.trauma - rdt * 1.7);
    if (this.dead) { this.eye = damp(this.eye, 0.35, 4, dt); this.roll = damp(this.roll, 1.1, 4, dt); } else { this.eye = 1.68; const right = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw); this.roll = damp(this.roll, -right * 0.0035, 8, dt); }
    const q = this.trauma ** 2, sh = (a) => Math.sin(t * a) * Math.sin(t * a * 1.7 + 1), wb = Math.min(1, sp / 6);
    c.position.set(this.pos.x, this.eyeY + Math.abs(Math.sin(this.bob)) * 0.05 * wb - this.land, this.pos.z);
    c.rotation.set(this.pitch + sh(41) * q * 0.07 + this.recoil * 0.025, this.yaw + sh(37) * q * 0.07, this.roll + sh(31) * q * 0.06, 'YXZ');
    const F = this.fov + this.kick * 13 + (this.drawing ? -4 : 0); this.fovNow = damp(this.fovNow ?? F, F, 14, rdt); if (Math.abs(c.fov - this.fovNow) > 0.01) { c.fov = this.fovNow; c.updateProjectionMatrix(); }

    // --- ręka: czubek różdżki leży dokładnie pod kursorem rysowania ---
    const th = Math.tan((c.fov * Math.PI) / 360), d = 1.25, T = new V3();
    if (this.drawing) T.set((this.cx / (innerHeight / 2)) * th * d, (-this.cy / (innerHeight / 2)) * th * d, -d);
    else T.set(0.33 * Math.min(1.25, c.aspect / 1.6) + Math.sin(this.bob) * 0.014 * wb, -0.2 + Math.abs(Math.cos(this.bob)) * 0.016 * wb + Math.sin(t * 1.7) * 0.004 - this.land * 0.35, -1.46);
    T.z -= this.recoil * 0.16; T.y += this.recoil * 0.1; if (this.dead) T.y -= 1.2;
    const k = this.drawing ? 38 : 13; this.tip.set(damp(this.tip.x, T.x, k, rdt), damp(this.tip.y, T.y, k, rdt), damp(this.tip.z, T.z, k, rdt));
    const h = this.hand, anchor = new V3(0.62 + this.tip.x * 0.25, -0.86 + this.tip.y * 0.2, 0.35), dir = this.tip.clone().sub(anchor).normalize();
    h.quaternion.setFromUnitVectors(new V3(0, 0, -1), dir); h.rotateZ(-0.25 + this.tip.x * 0.3); h.position.copy(this.tip).addScaledVector(dir, this.tipZ);
    c.updateMatrixWorld(true);
    const id = this.drawing ? this.guess : null, col = this._c || (this._c = new THREE.Color()); if (this.disarmT > 0) col.setRGB(0.1, 0.1, 0.12); else if (id) col.set(SPELLS[id].col).multiplyScalar(3); else col.setRGB(2.4, 1.8, 0.7); this.wand.userData.tip.material.color.lerp(col, 0.3); this.wand.userData.tip.scale.setScalar(this.drawing ? 1.9 : 1.2);
  }
}
