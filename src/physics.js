// Prosta fizyka: pudełka (obrócone w Y), cylindry, okrągła arena.
export const STEP = 0.45;
const GRAV = 21;

export class World {
  constructor(R) { this.R = R; this.cols = []; }

  box(x, y0, z, w, h, d, yaw = 0, extra = {}) {
    const c = { box: true, x, z, hx: w / 2, hz: d / 2, y0, y1: y0 + h, c: Math.cos(yaw), s: Math.sin(yaw), ...extra };
    this.cols.push(c);
    return c;
  }
  cyl(x, y0, z, r, h, extra = {}) {
    const c = { box: false, x, z, r, y0, y1: y0 + h, ...extra };
    this.cols.push(c);
    return c;
  }

  ground(x, z, maxY, r = 0.2) {
    let g = 0;
    for (const c of this.cols) {
      if (c.dead || c.y1 > maxY || c.y1 <= g) continue;
      const dx = x - c.x, dz = z - c.z;
      if (c.box) {
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) g = c.y1;
      } else if (dx * dx + dz * dz < (c.r + r) ** 2) g = c.y1;
    }
    return g;
  }

  // wypycha okrąg z przeszkód; zwraca true, jeśli coś dotknął
  push(p, r, feet, head) {
    let hit = false;
    for (const c of this.cols) {
      if (c.dead || c.y1 <= feet + STEP || c.y0 >= head) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.box) {
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ex = lx - qx, ez = lz - qz;
        const d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        let nx, nz, push;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = ex / d; nz = ez / d; push = r - d; }
        else {
          const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
          if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; push = px + r; } else { nx = 0; nz = Math.sign(lz) || 1; push = pz + r; }
        }
        p.x += (nx * c.c + nz * c.s) * push;
        p.z += (-nx * c.s + nz * c.c) * push;
        hit = true;
      } else {
        const d = Math.hypot(dx, dz) || 1e-4, m = c.r + r;
        if (d < m) { p.x += (dx / d) * (m - d); p.z += (dz / d) * (m - d); hit = true; }
      }
    }
    const d = Math.hypot(p.x, p.z), lim = this.R - r;
    if (d > lim) { p.x *= lim / d; p.z *= lim / d; hit = true; }
    return hit;
  }

  move(b, dt) {
    b.vel.y -= GRAV * dt;
    const n = Math.max(1, Math.ceil((Math.hypot(b.vel.x, b.vel.z) * dt) / 0.25));
    b.blocked = false;
    for (let i = 0; i < n; i++) {
      b.pos.x += (b.vel.x * dt) / n;
      b.pos.z += (b.vel.z * dt) / n;
      if (this.push(b.pos, b.r, b.pos.y, b.pos.y + b.h)) b.blocked = true;
    }
    const g = this.ground(b.pos.x, b.pos.z, b.pos.y + STEP);
    b.pos.y += b.vel.y * dt;
    const was = b.onGround;
    if (b.vel.y <= 0 && (b.pos.y <= g || (was && b.pos.y - g < STEP))) {
      b.landed = !was ? -b.vel.y : 0;
      b.pos.y = g; b.vel.y = 0; b.onGround = true;
    } else { b.onGround = false; b.landed = 0; }
  }

  // najbliższe trafienie promienia w geometrię areny
  ray(o, d, max) {
    let best = max, hit = null;
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < best) { best = t; hit = { nx: 0, ny: 1, nz: 0 }; } }
    // zewnętrzny mur
    const R = this.R + 0.4;
    const a = d.x * d.x + d.z * d.z;
    if (a > 1e-9) {
      const b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - R * R, D = b * b - a * c;
      if (D > 0) {
        const t = (-b + Math.sqrt(D)) / a;
        if (t > 0 && t < best && o.y + d.y * t < 4.2) { best = t; hit = { nx: -(o.x + d.x * t) / R, ny: 0, nz: -(o.z + d.z * t) / R }; }
      }
    }
    for (const c of this.cols) {
      if (c.dead) continue;
      const ox = o.x - c.x, oz = o.z - c.z;
      if (c.box) {
        const lx = ox * c.c - oz * c.s, lz = ox * c.s + oz * c.c, dx = d.x * c.c - d.z * c.s, dz = d.x * c.s + d.z * c.c;
        let t0 = 0, t1 = best, ax = -1, sg = 0, ok = true;
        const S = [[lx, dx, -c.hx, c.hx], [o.y, d.y, c.y0, c.y1], [lz, dz, -c.hz, c.hz]];
        for (let i = 0; i < 3; i++) {
          const [p, v, lo, hi] = S[i];
          if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; }
          let A = (lo - p) / v, B = (hi - p) / v, s = -1;
          if (A > B) { [A, B] = [B, A]; s = 1; }
          if (A > t0) { t0 = A; ax = i; sg = s; }
          if (B < t1) t1 = B;
          if (t0 > t1) { ok = false; break; }
        }
        if (ok && ax >= 0 && t0 < best) {
          best = t0;
          hit = ax === 1 ? { nx: 0, ny: sg, nz: 0, col: c } : ax === 0 ? { nx: sg * c.c, ny: 0, nz: -sg * c.s, col: c } : { nx: sg * c.s, ny: 0, nz: sg * c.c, col: c };
        }
      } else {
        if (a < 1e-9) continue;
        const b = ox * d.x + oz * d.z, cc = ox * ox + oz * oz - c.r * c.r, D = b * b - a * cc;
        if (D > 0) {
          const t = (-b - Math.sqrt(D)) / a, y = o.y + d.y * t;
          if (t > 0 && t < best && y > c.y0 && y < c.y1) { best = t; hit = { nx: (ox + d.x * t) / c.r, ny: 0, nz: (oz + d.z * t) / c.r, col: c }; }
        }
        if (d.y < -1e-6) {
          const t = (c.y1 - o.y) / d.y;
          if (t > 0 && t < best && (ox + d.x * t) ** 2 + (oz + d.z * t) ** 2 < c.r * c.r) { best = t; hit = { nx: 0, ny: 1, nz: 0, col: c }; }
        }
      }
    }
    if (hit) hit.t = best;
    return hit;
  }

  los(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1e-4;
    return !this.ray(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.05);
  }

  // czy da się przejść po prostej (z wchodzeniem po schodach)
  walkable(a, bx, bz, r) {
    const l = Math.hypot(bx - a.x, bz - a.z), n = Math.ceil(l / 0.45);
    let y = a.y;
    const p = { x: 0, z: 0 };
    for (let i = 1; i <= n; i++) {
      p.x = a.x + ((bx - a.x) * i) / n; p.z = a.z + ((bz - a.z) * i) / n;
      const px = p.x, pz = p.z;
      this.push(p, r, y, y + 1.8);
      if (Math.hypot(p.x - px, p.z - pz) > 0.2) return false;
      y = this.ground(p.x, p.z, y + STEP);
    }
    return true;
  }
}

// najmniejsza odległość między odcinkiem p0->p1 a pionowym odcinkiem (x,z,y0..y1); zwraca {d,t}
export function segCapsule(p0, p1, x, z, y0, y1) {
  let bd = 1e9, bt = 0;
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  const f = (t) => {
    const px = p0.x + dx * t, py = p0.y + dy * t, pz = p0.z + dz * t;
    const cy = Math.max(y0, Math.min(y1, py));
    return Math.hypot(px - x, py - cy, pz - z);
  };
  const a = dx * dx + dz * dz;
  const cand = [0, 1];
  if (a > 1e-9) cand.push(Math.max(0, Math.min(1, ((x - p0.x) * dx + (z - p0.z) * dz) / a)));
  for (let i = 1; i < 6; i++) cand.push(i / 6);
  for (const t of cand) { const d = f(t); if (d < bd) { bd = d; bt = t; } }
  return { d: bd, t: bt };
}
