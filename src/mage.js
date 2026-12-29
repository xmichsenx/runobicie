// Model maga z prostych brył + animacja proceduralna. Przód modelu: +Z.
import * as THREE from 'three';
import { inkMat } from './ink.js';

const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export function makeWand(M, glow) {
  const g = new THREE.Group();
  const pts = [[0.0, -0.13], [0.026, -0.13], [0.03, -0.1], [0.02, -0.07], [0.024, 0.02], [0.03, 0.05], [0.017, 0.08], [0.015, 0.2], [0.021, 0.23], [0.013, 0.27], [0.007, 0.56], [0, 0.57]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), M.wood); m.rotation.x = Math.PI / 2; g.add(m);
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), new THREE.MeshBasicMaterial({ color: glow })); tip.position.z = 0.575; g.add(tip);
  g.userData.tip = tip;
  return g;
}

export function createMage(P) {
  const st = P.stone;
  const mk = (tex, color, scale = 1.4) => (st ? inkMat({ tex: 'stone', color: 0xdcb596, local: true, scale: 0.8, hatchFreq: 34, rim: 0.2 }) : inkMat({ tex, color, local: true, scale, hatchFreq: 34, side: THREE.DoubleSide, rim: 0.55 }));
  const M = {
    robe: mk('cloth', P.robe, 1.1), robe2: mk('cloth', P.robe2, 1.3), hat: mk('cloth', P.hat, 1.2), skin: mk('skin', P.skin, 2), leather: mk('wood', P.leather ?? 0x7a4a2c, 1.8),
    metal: mk('metal', P.metal ?? 0xd9a53a, 2), hair: mk('cloth', P.beard ?? 0xeeeeee, 3), wood: mk('wood', P.wand ?? 0x8a5a34, 5), dark: mk('leather' in P ? 'wood' : 'cloth', 0x3a2c3a, 2),
  };
  const glow = st ? new THREE.Color(1.6, 1.0, 0.4) : new THREE.Color(P.glow).multiplyScalar(2.4);
  const eyeM = new THREE.MeshBasicMaterial({ color: glow });
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const add = (geo, mat, par, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; par.add(m); return m;
  };
  const G = (par, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); par.add(g); return g; };
  const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

  // nogi
  const legs = [-1, 1].map((s) => {
    const hip = G(body, s * 0.13, 0.92, 0);
    add(new THREE.CylinderGeometry(0.1, 0.085, 0.5, 8), M.dark, hip, 0, -0.22, 0);
    const knee = G(hip, 0, -0.45, 0);
    add(new THREE.CylinderGeometry(0.095, 0.075, 0.4, 8), M.leather, knee, 0, -0.18, 0);
    add(new THREE.TorusGeometry(0.1, 0.028, 5, 10), M.metal, knee, 0, 0, 0, Math.PI / 2);
    add(new THREE.SphereGeometry(0.11, 9, 6), M.leather, knee, 0, -0.4, 0.06, 0, 0, 0, 0.95, 0.62, 1.65);
    return { hip, knee };
  });

  // tułów
  const torso = G(body, 0, 0.95, 0);
  add(lathe([[0.2, -0.06], [0.235, 0.06], [0.23, 0.2], [0.27, 0.38], [0.24, 0.5], [0.1, 0.58], [0, 0.58]]), M.robe, torso, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.8);
  add(lathe([[0.03, 0.0], [0.09, 0.02], [0.115, 0.46], [0.05, 0.5]], 6), M.robe2, torso, 0, 0.02, 0.135, 0.02, 0, 0, 1, 1, 0.6);
  add(new THREE.TorusGeometry(0.245, 0.045, 6, 18), M.leather, torso, 0, 0.02, 0, Math.PI / 2, 0, 0, 1.12, 0.84, 1.3);
  add(new THREE.BoxGeometry(0.15, 0.13, 0.05), M.metal, torso, 0, 0.02, 0.23);
  add(new THREE.BoxGeometry(0.08, 0.065, 0.06), eyeM, torso, 0, 0.02, 0.236);
  // bandolier z miksturami
  const band = add(new THREE.TorusGeometry(0.29, 0.032, 5, 20), M.leather, torso, 0, 0.27, 0.0, 0, 0, 0, 1, 1.05, 1); band.rotation.set(0.05, Math.PI / 2 - 0.9, 0.0); band.scale.set(0.9, 1.0, 1.4);
  [0xff4a3a, 0x3adfff, 0x9aff4a].forEach((c, i) => {
    const px = -0.12 + i * 0.1, py = 0.12 + i * 0.1;
    add(new THREE.SphereGeometry(0.042, 8, 6), st ? M.robe : new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.1) }), torso, px, py, 0.235);
    add(new THREE.CylinderGeometry(0.016, 0.02, 0.05, 6), M.leather, torso, px, py + 0.05, 0.235);
  });
  // szal
  add(new THREE.TorusGeometry(0.155, 0.075, 7, 14), M.robe2, torso, 0, 0.55, 0.01, Math.PI / 2 + 0.12, 0, 0, 1.1, 1.05, 1);

  // spódnica szaty - siatka animowana na CPU
  const RN = 7, SN = 30, sg = new THREE.BufferGeometry();
  const sp = new Float32Array(RN * SN * 3), idx = [];
  for (let j = 0; j < RN - 1; j++) for (let i = 0; i < SN; i++) { const a = j * SN + i, b = j * SN + ((i + 1) % SN), c = a + SN, d = b + SN; idx.push(a, c, b, b, c, d); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setIndex(idx);
  const skirt = add(sg, st ? M.robe : M.robe, body); skirt.frustumCulled = false;

  // peleryna
  const CX = 7, CY = 8, cg = new THREE.PlaneGeometry(1, 1, CX - 1, CY - 1), cp = cg.attributes.position;
  const cape = add(cg, M.robe2, body); cape.frustumCulled = false;

  // naramienniki
  for (const s of [-1, 1]) {
    const p = G(torso, s * 0.31, 0.47, 0); p.rotation.z = -s * 0.35;
    add(new THREE.SphereGeometry(0.155, 11, 7, 0, 6.3, 0, 1.7), M.metal, p, 0, 0, 0, 0, 0, 0, 1.05, 0.85, 1.1);
    add(new THREE.TorusGeometry(0.155, 0.022, 5, 14), M.leather, p, 0, -0.01, 0, Math.PI / 2, 0, 0, 1.05, 1.1, 1);
    if (s < 0) for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry(0.035, 0.17, 6), M.dark, p, -0.05 + i * 0.045, 0.14 - i * 0.012, (i - 1) * 0.08, (i - 1) * 0.4, 0, 0.5 - i * 0.2);
  }

  // głowa
  const head = G(torso, 0, 0.72, 0.015);
  if (P.head === 'hood') {
    add(new THREE.SphereGeometry(0.155, 12, 9), M.dark, head, 0, 0.02, 0.0, 0, 0, 0, 0.95, 1.1, 0.95);
    // maska
    add(lathe([[0.0, 0.0], [0.06, 0.01], [0.125, 0.09], [0.14, 0.2], [0.11, 0.3], [0, 0.33]], 10), M.metal, head, 0, -0.15, 0.06, 0, 0, 0, 0.9, 1, 0.85);
    add(new THREE.ConeGeometry(0.03, 0.12, 5), M.metal, head, 0, -0.01, 0.19, 1.9);
    const h = add(new THREE.SphereGeometry(0.235, 14, 10, 2.51, 4.4, 0, 2.3), M.hat, head, 0, 0.03, -0.02, 0, 0, 0, 0.95, 1.12, 1.05); h.rotation.y = 0;
    add(new THREE.ConeGeometry(0.13, 0.34, 9), M.hat, head, 0, 0.17, -0.2, -2.0);
  } else {
    add(new THREE.SphereGeometry(0.15, 14, 10), M.skin, head, 0, 0.02, 0, 0, 0, 0, 0.94, 1.14, 1);
    add(new THREE.SphereGeometry(0.1, 10, 7), M.skin, head, 0, -0.09, 0.055, 0, 0, 0, 0.95, 0.75, 0.95);
    add(new THREE.ConeGeometry(0.036, 0.14, 6), M.skin, head, 0, -0.005, 0.165, 1.95);
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.035, 0.12, 5), M.skin, head, s * 0.155, 0.01, 0, 0, 0, -s * 1.25);
      add(new THREE.BoxGeometry(0.088, 0.03, 0.045), M.hair, head, s * 0.06, 0.078, 0.14, 0, 0, s * 0.38);
    }
    if (P.goggles) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.052, 0.055, 0.05, 10), M.metal, head, s * 0.06, 0.03, 0.135, Math.PI / 2);
    if (P.beard != null || st) {
      add(new THREE.ConeGeometry(0.115, 0.42, 8, 3), M.hair, head, 0, -0.29, 0.085, Math.PI - 0.12, 0, 0, 1, 1, 0.65);
      for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.035, 0.19, 6), M.hair, head, s * 0.075, -0.09, 0.15, 0.1, 0, s * 1.9);
    }
  }
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.03, 8, 6), eyeM, head, s * 0.06, 0.03, P.head === 'hood' ? 0.165 : P.goggles ? 0.155 : 0.128, 0, 0, s * 0.3, 1.15, 0.62, 0.6);

  let hat = null;
  if (P.head === 'hat' || !P.head) {
    hat = G(head, 0, 0.115, -0.01); hat.rotation.set(-0.12, 0, 0.06);
    const brim = lathe([[0.13, 0.03], [0.2, 0.012], [0.3, 0.0], [0.385, 0.03], [0.39, 0.045], [0.3, 0.022], [0.14, 0.05]], 20);
    const p = brim.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z); p.setY(i, p.getY(i) + Math.sin(Math.atan2(z, x) * 3 + 0.6) * q * q * 0.3 - x * x * 0.5); }
    brim.computeVertexNormals(); add(brim, M.hat, hat);
    const cone = lathe([[0.175, 0.02], [0.165, 0.12], [0.135, 0.22], [0.11, 0.32], [0.085, 0.4], [0.065, 0.48], [0.03, 0.57], [0, 0.62]], 12), q = cone.attributes.position;
    for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = Math.max(0, y - 0.12); q.setXYZ(i, q.getX(i) + k * k * 0.75, y - k * k * 0.35, q.getZ(i) - k * k * 1.0 + Math.sin(y * 24) * 0.012); }
    cone.computeVertexNormals(); add(cone, M.hat, hat);
    add(new THREE.TorusGeometry(0.17, 0.027, 5, 16), M.robe2, hat, 0, 0.065, 0, Math.PI / 2, 0, 0, 1, 1, 1.4);
    add(new THREE.BoxGeometry(0.09, 0.08, 0.03), M.metal, hat, 0, 0.068, 0.178);
  } else if (P.head === 'crown') {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; add(new THREE.ConeGeometry(0.028, i === 0 ? 0.24 : 0.16, 4), M.metal, head, Math.sin(a) * 0.135, i === 0 ? 0.22 : 0.18, Math.cos(a) * 0.135, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25); }
    add(new THREE.TorusGeometry(0.14, 0.024, 5, 18), M.metal, head, 0, 0.11, 0, Math.PI / 2);
  }

  // ręce
  const arms = [-1, 1].map((s) => {
    const sh = G(torso, s * 0.3, 0.42, 0);
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 8), M.robe, sh, 0, -0.14, 0);
    const el = G(sh, 0, -0.29, 0);
    add(lathe([[0.075, 0.03], [0.08, -0.05], [0.11, -0.17], [0.15, -0.27], [0.13, -0.265], [0.06, -0.12]], 12), M.robe, el);
    add(new THREE.TorusGeometry(0.143, 0.018, 5, 14), M.metal, el, 0, -0.262, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.045, 0.04, 0.3, 7), M.leather, el, 0, -0.17, 0);
    const hand = G(el, 0, -0.35, 0);
    add(new THREE.SphereGeometry(0.058, 9, 7), M.skin, hand, 0, 0, 0, 0, 0, 0, 0.85, 1.1, 1);
    for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.015, 0.05, 2, 5), M.skin, hand, s * 0.012, -0.045, -0.035 + i * 0.024, 0.25, 0, 0);
    return { sh, el, hand };
  });
  const left = arms[1], right = arms[0]; // przód = +Z, więc prawa ręka to -X
  const wand = makeWand(M, glow); wand.position.set(0, -0.03, 0.03); wand.rotation.x = 0.55; right.hand.add(wand);
  wand.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  if (st) group.traverse((o) => { if (o.isMesh && o.material !== eyeM) o.material = M.robe; });

  const S = { ph: 0, cast: 0, swing: 0, hit: 0, lean: 0, side: 0, dead: 0, t: Math.random() * 9, air: 0, shield: 0 };
  const api = {
    group, body, head, hat, wand, M, S, glow, eyeM,
    fire() { S.swing = 1; },
    hurt() { S.hit = 1; },
    reset() { Object.assign(S, { cast: 0, swing: 0, hit: 0, dead: 0, air: 0 }); body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); if (hat) { hat.position.set(0, 0.115, -0.01); hat.rotation.set(-0.12, 0, 0.06); hat.visible = true; } },
    tipWorld(v) { return wand.userData.tip.getWorldPosition(v); },
    // a: speed, fwd, side (ruch lokalny -1..1), cast 0..1, grounded, pitch, dead, casting
    update(dt, a) {
      S.t += dt;
      const t = S.t, sp0 = a.speed || 0;
      S.ph += dt * (2.2 + sp0 * 1.55) * (sp0 > 0.3 ? 1 : 0);
      S.cast = damp(S.cast, a.cast ?? 0, 12, dt); S.swing = Math.max(0, S.swing - dt * 3.4); S.hit = Math.max(0, S.hit - dt * 3.2);
      S.lean = damp(S.lean, (a.fwd || 0) * 0.2, 8, dt); S.side = damp(S.side, (a.side || 0) * 0.17, 8, dt); S.air = damp(S.air, a.grounded ? 0 : 1, 12, dt); S.shield = damp(S.shield, a.shield ? 1 : 0, 14, dt);
      const w = Math.min(1, sp0 / 5), sn = Math.sin(S.ph), dir = (a.fwd || 0) < -0.2 ? -1 : 1;
      legs.forEach((l, i) => {
        const k = i ? sn : -sn, c = Math.cos(S.ph) * (i ? 1 : -1);
        l.hip.rotation.x = -k * 0.72 * w * dir - S.air * (i ? 0.7 : 0.15); l.hip.rotation.z = (a.side || 0) * k * 0.3 * w;
        l.knee.rotation.x = Math.max(0, c * dir) * 1.1 * w + S.air * 0.8 + 0.06;
      });
      if (!a.dead) {
        body.position.y = Math.abs(Math.cos(S.ph)) * 0.055 * w + Math.sin(t * 1.9) * 0.008;
        body.rotation.set(S.lean * (1 - S.hit) - S.hit * 0.45, 0, -S.side);
      } else {
        S.dead = Math.min(1, S.dead + dt * 1.5);
        const e = S.dead < 0.72 ? (S.dead / 0.72) ** 2 : 1 - Math.sin(((S.dead - 0.72) / 0.28) * Math.PI) * 0.06;
        body.rotation.set(-e * 1.5, e * 0.3, 0); body.position.y = e * 0.16;
      }
      torso.rotation.set(Math.sin(t * 1.9) * 0.015, S.swing * 0.55 - S.cast * 0.3 + sn * 0.08 * w, 0);
      head.rotation.set((a.pitch || 0) * -0.6 + S.hit * 0.3, -torso.rotation.y * 0.8, Math.sin(t * 0.9) * 0.03);
      const p = a.pitch || 0, circ = a.casting ? t * 9 : 0, D = S.dead;
      // prawa: trzyma różdżkę, przy czarowaniu rysuje w powietrzu
      const c = Math.max(S.cast, S.swing);
      right.sh.rotation.set(lerp(-0.35 + sn * 0.4 * w, -1.45 - p + Math.sin(circ) * 0.18 * S.cast - S.swing * 0.35, c) - D * 1.4, lerp(0, 0.15 + Math.cos(circ) * 0.22 * S.cast, c), lerp(-0.18, -0.12, c) - D * 0.9, 'YXZ');
      right.el.rotation.x = lerp(-0.85, -0.22 - S.cast * 0.35 + S.swing * 0.3, c);
      wand.rotation.x = lerp(0.35, 1.25, c);
      left.sh.rotation.set(lerp(-0.12 - sn * 0.45 * w, 0.35, S.cast * 0.6) - S.shield * 1.5 - D * 1.2, 0, 0.2 + S.cast * 0.3 + D * 0.9 + S.air * 0.5);
      left.el.rotation.x = -0.4 - S.cast * 0.5 + S.shield * 0.1;

      // szata
      const vx = -(a.side || 0) * w, vz = -(a.fwd || 0) * w;
      for (let j = 0; j < RN; j++) {
        const q = j / (RN - 1), y = 0.98 - q * 0.72, r0 = 0.235 + q * 0.2 + q * q * 0.06;
        for (let i = 0; i < SN; i++) {
          const an = (i / SN) * 6.28318, cx = Math.sin(an), cz = Math.cos(an);
          const fold = 1 + Math.sin(an * 8 + t * 1.2) * 0.075 * q + Math.sin(an * 3 + t * 2.3 + q * 2) * 0.05 * q * (0.5 + w);
          const stride = Math.max(0, cz * (cx > 0 ? sn : -sn)) * 0.17 * w * q;
          const slit = Math.pow(Math.max(0, cz), 14) * q * 0.1; // rozcięcie z przodu
          const o = (j * SN + i) * 3, rr = (r0 + stride) * fold - slit;
          sp[o] = cx * rr * 1.06 + vx * q * q * 0.2; sp[o + 1] = y + Math.sin(an * 8 + t * 1.2) * 0.012 * q + S.air * q * 0.14 + (i % 5 === 0 && j === RN - 1 ? 0.035 : 0); sp[o + 2] = cz * rr * 0.92 + vz * q * q * 0.24;
        }
      }
      sg.attributes.position.needsUpdate = true; sg.computeVertexNormals();
      for (let j = 0; j < CY; j++) for (let i = 0; i < CX; i++) {
        const q = j / (CY - 1), u = i / (CX - 1) - 0.5, o = j * CX + i;
        const wave = Math.sin(t * 4.2 - q * 5 + u * 4) * 0.055 * q * (0.6 + w);
        cp.setXYZ(o, u * (0.5 + q * 0.42) + vx * q * 0.2, 1.47 - q * 1.08 + q * q * (w * 0.3 + S.air * 0.35), -0.19 - q * (0.13 + w * 0.42 * Math.max(0, a.fwd || 0)) + wave - Math.cos(u * 3) * 0.05 + Math.sin(u * 22) * 0.025 * q);
      }
      cp.needsUpdate = true; cg.computeVertexNormals();
    },
  };
  api.update(0.016, { grounded: true });
  return api;
}
