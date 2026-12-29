// Bot: rusza się, unika, rysuje runy w powietrzu i dobiera zaklęcia do sytuacji.
import * as THREE from 'three';
import { Duelist } from './combat.js';
import { SPELLS, ORDER } from './spells.js';
import { makeRune, SH } from './fx.js';
import { createMage } from './mage.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a);

export const FOES = {
  dummy: {
    name: 'MANEKIN', title: 'zawodowy worek treningowy', diff: 'TRENING', color: '#9ad14b',
    look: { robe: 0xb98a52, robe2: 0x8a5a34, hat: 0xa8743c, skin: 0xd9b27a, glow: 0x9aff4a, head: 'hat' }, passive: true, hp: 100,
    lines: { intro: 'Możesz mnie bić. Mam to w umowie.', hit: ['Jeszcze raz.', 'Notuję.', 'Premii i tak nie będzie.'], win: ['Jak?!'], cast: [], low: ['Słoma mi wychodzi.'] },
  },
  adept: {
    name: 'KUBA OGIENEK', title: 'prymus z poprawki', diff: 'ŁATWY', color: '#ffc22e',
    look: { robe: 0xc84a28, robe2: 0xf0b030, hat: 0x9c3020, skin: 0xf0b08a, glow: 0xffd23a, head: 'hat', goggles: true }, hp: 90,
    react: 0.32, dodge: 0.3, block: 0.22, gap: [1.4, 2.4], draw: 1.3, err: 0.075, speed: 4.7, dmg: 0.7, spells: ['spark', 'disarm', 'ice', 'fire', 'shield'],
    lines: { intro: 'Mój tata zna dyrektora!', hit: ['Ała! To było nie fair!', 'Powiem mamie!', 'To nie było na egzaminie!'], win: ['Zdałem! ZDAŁEM!'], cast: ['Patrz na to!', 'Chyba tak to szło...'], low: ['Sędzia! Przerwa!'] },
  },
  mag: {
    name: 'MORWENA CIERŃ', title: 'doktor nauk nieczystych', diff: 'ŚREDNI', color: '#4fe0c8',
    look: { robe: 0x2a7a78, robe2: 0xc83a78, hat: 0x1d4f5c, skin: 0xd8e0b8, glow: 0x5affc8, head: 'hood', metal: 0xe8e0d0 }, hp: 100,
    react: 0.22, dodge: 0.45, block: 0.36, gap: [0.85, 1.7], draw: 1.0, err: 0.045, speed: 5.4, dmg: 0.82, spells: ORDER,
    lines: { intro: 'Potrzebuję ochotnika do sekcji.', hit: ['Zanotowane.', 'Ciekawa próbka bólu.', 'Zapłacisz za tę szatę.'], win: ['Wynik zgodny z hipotezą.'], cast: ['Nie ruszaj się.', 'To zaboli. Naukowo.'], low: ['Grupa kontrolna się buntuje!'] },
  },
  lord: {
    name: 'LORD WĄTPIMORT', title: 'ten, którego imię zawsze ktoś przekręca', diff: 'KOSZMAR', color: '#ff4a66',
    look: { robe: 0x3a2a4c, robe2: 0xa01c34, hat: 0x2a2030, skin: 0xd4d8d0, glow: 0xff3050, head: 'crown', wand: 0xe8dcc8, metal: 0xb8b0c8 }, hp: 120,
    react: 0.13, dodge: 0.75, block: 0.65, gap: [0.35, 0.85], draw: 0.68, err: 0.018, speed: 6.2, dmg: 1.0, spells: ORDER,
    lines: { intro: 'W-Ą-T-P-I-M-O-R-T. To nie jest trudne.', hit: ['Tylko draśnięcie.', 'Śmiesz?!', 'Mam jeszcze sześć zapasowych dusz.'], win: ['Przeliteruj to na nagrobku.'], cast: ['Giń!', 'Na kolana!', 'Klękaj, mugo... młokosie!'], low: ['Niemożliwe! Miałem to w horoskopie!'] },
  },
};

export class Bot extends Duelist {
  constructor(scene, fx, on) {
    super('', false); this.scene = scene; this.fx = fx; this.on = on; this.yaw = 0; this.runes = {};
    for (const id of ORDER) { const r = makeRune(SPELLS[id].shape, SPELLS[id].col); scene.add(r); this.runes[id] = r; }
    this.models = {};
  }
  setFoe(key) {
    const F = FOES[key]; this.key = key; this.F = F; this.name = F.name; this.maxHp = F.hp; this.hp = F.hp; this.speed = F.speed || 5; this.dmgMul = F.dmg || 1; this.passive = !!F.passive;
    for (const k in this.models) this.models[k].group.visible = false;
    if (!this.models[key]) { this.models[key] = createMage(F.look); this.scene.add(this.models[key].group); }
    this.m = this.models[key]; this.m.group.visible = true;
  }
  reset(x, z) {
    super.reset(x, z); this.yaw = Math.atan2(-x, -z); this.cast = null; this.gapT = 1; this.wp = null; this.wpT = 0; this.strafe = 1; this.seen = new Set(); this.pitch = 0; this.reactQ = []; this.sayT = 0; this.stuck = 0;
    if (this.m) { this.m.reset(); this.hideRunes(); }
  }
  hideRunes() { for (const k in this.runes) this.runes[k].visible = false; }
  interrupt() { if (this.cast) { this.cast = null; this.hideRunes(); this.gapT = 0.5; this.fx.emit({ pos: this.center(), n: 10, color: [0x888090, 0x554c60], spread: 2.5, size: 0.25, life: 0.5, shape: SH.PUFF }); return true; } return false; }
  say(kind, chance = 1) { if (this.sayT > 0 || Math.random() > chance) return; const l = this.F.lines[kind]; if (!l?.length) return; this.sayT = 4.5; this.on.say(Array.isArray(l) ? l[(Math.random() * l.length) | 0] : l); }

  pickPoint(world, foe, barrels) {
    // próbkuje punkty i wybiera najlepszy: zasięg, widoczność, z dala od beczek
    const hurt = this.hp < this.maxHp * 0.3 && (this.cds.heal || 0) <= 0 && this.F.spells.includes('heal'), want = hurt ? 18 : 12.5;
    let best = null, bs = -1e9; const eye = foe.center(), c = new V3();
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.28, d = rnd(2.5, 7.5), x = this.pos.x + Math.cos(a) * d, z = this.pos.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > 22) continue;
      if (!world.walkable(this.pos, x, z, this.r)) continue;
      const df = Math.hypot(x - foe.pos.x, z - foe.pos.z); let s = -Math.abs(df - want) * 0.55 - Math.max(0, 6 - df) * 1.5 + rnd(0, 2.2);
      const y = world.ground(x, z, this.pos.y + 1.9); c.set(x, y + 1.4, z); const los = world.los(c, eye); s += hurt ? (los ? -4 : 5) : los ? 3.5 : -3; if (y > 1) s += 0.8;
      for (const b of barrels) if (!b.dead && Math.hypot(b.x - x, b.z - z) < 4) s -= 3 * (this.F.dodge || 0.3);
      // ruch w bok względem gracza jest trudniejszy do trafienia
      const tx = (foe.pos.x - this.pos.x), tz = (foe.pos.z - this.pos.z), tl = Math.hypot(tx, tz) || 1; s += Math.abs((Math.cos(a) * -tz + Math.sin(a) * tx) / tl) * 1.6;
      if (s > bs) { bs = s; best = [x, z]; }
    }
    this.wp = best; this.wpT = rnd(0.7, 1.7);
  }

  choose(foe, los, dist) {
    const F = this.F, w = {}, can = (id) => F.spells.includes(id) && this.can(id);
    if (can('heal') && this.hp < this.maxHp * 0.55) w.heal = (1 - this.hp / this.maxHp) * (los ? 3 : 9);
    if (los) {
      if (can('spark')) w.spark = 2.2; if (can('fire')) w.fire = dist < 5 ? 0.4 : 2.6; if (can('ice')) w.ice = foe.slowT > 0 ? 0.5 : 2.2;
      if (can('bolt')) w.bolt = 2.4 + (foe.slowT > 0 ? 1 : 0); if (can('disarm')) w.disarm = foe.drawing ? 3.4 : 1.3; if (can('void')) w.void = foe.slowT > 0 ? 4 : 1.8;
      if (foe.shieldT > 0.5) { delete w.fire; delete w.ice; delete w.bolt; delete w.void; delete w.disarm; }
      if (this.mana < 45) { delete w.spark; if (Math.random() < 0.5) return null; }
    }
    let sum = 0; for (const k in w) sum += w[k]; let r = Math.random() * sum; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return null;
  }

  begin(id, k = 1) { const base = { spark: 0.55, disarm: 0.8, ice: 0.85, fire: 1.1, bolt: 1.1, shield: 0.42, heal: 1.1, void: 1.6 }[id]; this.cast = { id, t: 0, dur: Math.max(0.18, base * this.F.draw * k) }; }

  update(dt, combat, foe, active) {
    const world = combat.world, F = this.F; this.tick(dt); this.sayT -= dt;
    let wx = 0, wz = 0; const eye = this.pos.clone(); eye.y += 1.45;
    const to = foe.center().sub(eye), dist = to.length();
    if (active && !this.dead && !this.passive) {
      const los = world.los(eye, foe.center());
      // --- unikanie: na każdy nadlatujący pocisk jedna reakcja z opóźnieniem ---
      for (const p of combat.P) {
        if (p.owner === this || this.seen.has(p)) continue; const d = this.center().sub(p.p), l = d.length(); if (l / p.v.length() > 0.75 + F.react) continue; this.seen.add(p);
        if (p.v.clone().normalize().dot(d.normalize()) > 0.9) this.reactQ.push({ t: F.react * rnd(0.7, 1.3), p });
      }
      if (foe.drawing && foe.guess === 'bolt' && !this._bw) { this._bw = true; if (Math.random() < F.block * 0.6) this.reactQ.push({ t: F.react, p: null }); } if (!foe.drawing) this._bw = false;
      for (const r of this.reactQ) {
        r.t -= dt; if (r.t > 0) continue; r.done = true; const roll = Math.random();
        if (roll < F.block && this.can('shield') && !(this.cast?.id === 'shield')) { this.interrupt(); this.begin('shield', 0.6); }
        else if (roll < F.block + F.dodge * (1 - F.block)) { const v = r.p ? r.p.v : to, s = Math.random() < 0.5 ? 1 : -1; let dx = -v.z * s, dz = v.x * s; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (!world.walkable(this.pos, this.pos.x + dx * 3, this.pos.z + dz * 3, this.r)) { dx = -dx; dz = -dz; } if (Math.random() < 0.75 && this.dash(dx, dz)) { this.on.sfx('dash', 0.5); this.fx.emit({ pos: this.center(), n: 8, color: 0xd9b48c, spread: 1.5, size: 0.35, life: 0.45, shape: SH.PUFF, jit: 0.3 }); } else if (this.onGround) { this.vel.y = 7.4; this.onGround = false; } }
      }
      this.reactQ = this.reactQ.filter((r) => !r.done);
      if (this.seen.size > 40) this.seen.clear();

      // --- ruch ---
      this.wpT -= dt; if (!this.wp || this.wpT <= 0 || Math.hypot(this.wp[0] - this.pos.x, this.wp[1] - this.pos.z) < 0.6) this.pickPoint(world, foe, combat.arena.barrels);
      if (this.wp) { const dx = this.wp[0] - this.pos.x, dz = this.wp[1] - this.pos.z, l = Math.hypot(dx, dz) || 1, k = this.cast ? 0.6 : 1; wx = (dx / l) * k; wz = (dz / l) * k; }
      if (this.blocked) { this.stuck += dt; if (this.stuck > 0.35) { this.wp = null; this.stuck = 0; } } else this.stuck = 0;
      // --- czarowanie ---
      this.gapT -= dt;
      if (!this.cast && this.gapT <= 0 && this.disarmT <= 0) {
        const id = this.choose(foe, los, dist); if (id) { this.begin(id); if (id === 'void' || id === 'fire') this.say('cast', 0.35); } else this.gapT = 0.3;
      }
    }
    if (this.dashT <= 0) this.steer(this.dead ? 0 : wx, this.dead ? 0 : wz, dt);
    world.move(this, dt);

    // --- obrót w stronę gracza ---
    if (!this.dead) { const ty = Math.atan2(to.x, to.z); let d = ty - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 9); this.pitch = Math.atan2(to.y, Math.hypot(to.x, to.z)); }

    // --- runa w powietrzu ---
    let castK = 0;
    if (this.cast && !this.dead) {
      const c = this.cast; c.t += dt; castK = 1; const k = Math.min(1, c.t / c.dur), R = this.runes[c.id]; if (!R.visible) { this.hideRunes(); R.visible = true; }
      const f = new V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); R.position.set(this.pos.x + f.x * 0.85, this.pos.y + 1.55, this.pos.z + f.z * 0.85); R.rotation.y = this.yaw; const rs = 1.05 * Math.max(1, Math.min(1.9, dist / 9)); R.scale.setScalar(rs + (k > 0.9 ? (k - 0.9) * 2 : 0)); R.position.y += (rs - 1.05) * 0.45; const q = R.userData.draw(k);
      const tp = new V3(q[0] - 0.5, 0.5 - q[1], 0.03).multiplyScalar(rs).applyAxisAngle(new V3(0, 1, 0), this.yaw).add(R.position); this.fx.emit({ pos: tp, color: SPELLS[c.id].col, spread: 0.8, size: 0.17, life: 0.25, shape: SH.STAR, bright: 2 });
      if (k >= 1) { this.release(combat, foe, R.position.clone()); R.visible = false; }
    }

    const sp = Math.hypot(this.vel.x, this.vel.z), m = this.m, sY = Math.sin(this.yaw), cY = Math.cos(this.yaw), n = sp > 0.1 ? 1 / Math.max(sp, 3) : 0;
    m.group.position.copy(this.pos); m.group.rotation.y = this.yaw;
    m.update(dt, { speed: sp, fwd: (this.vel.x * sY + this.vel.z * cY) * n, side: (this.vel.x * cY - this.vel.z * sY) * n, cast: castK, casting: !!castK, grounded: this.onGround, pitch: this.pitch, dead: this.dead, shield: this.shieldT > 0 });
  }

  release(combat, foe, origin) {
    const id = this.cast.id, s = SPELLS[id], F = this.F; this.cast = null; this.gapT = rnd(...F.gap); this.m.fire();
    const aim = foe.center();
    if (s.speed) { const t = aim.distanceTo(origin) / s.speed, lead = 0.25 + 0.75 * (1 - F.err / 0.08); aim.x += foe.vel.x * t * lead; aim.z += foe.vel.z * t * lead; if (id === 'fire' && foe.onGround) aim.y -= 0.7; }
    // strzał w beczkę obok gracza
    if (s.speed && Math.random() < 0.6) for (const b of combat.arena.barrels) if (!b.dead && Math.hypot(b.x - foe.pos.x, b.z - foe.pos.z) < 2.8) { const q = new V3(b.x, b.y + 0.6, b.z), r = combat.world.ray(origin, q.clone().sub(origin).normalize(), 50); if (r?.col?.barrel === b) aim.copy(q); }
    const d = aim.sub(origin).normalize(), e = F.err * (id === 'bolt' ? 1.1 : 1); d.x += rnd(-e, e); d.y += rnd(-e, e) * 0.5; d.z += rnd(-e, e); d.normalize();
    combat.cast(this, id, origin, d, rnd(0.55, 0.9));
  }
}
